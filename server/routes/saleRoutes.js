const express = require("express");
const Product = require("../models/Product");
const Sale = require("../models/Sale");
const { check, requireOwner } = require("../middleware/auth");
const router = express.Router();

const STATUSES = ["Pending", "Preparing", "Ready", "Delivered", "Cancelled"];
const PAYMENT_METHODS = ["Cash", "EasyPaisa", "JazzCash", "Card (demo)"];
const PAYMENT_STATUSES = ["Unpaid", "Awaiting Verification", "Paid"];
// Wrapping prices are decided here, so customers cannot change them
const WRAPPING_PRICES = { None: 0, "Simple paper": 50, "Premium box": 150, "Luxury hamper basket": 300 };

// Create a sale (owner at the counter) or an online order (customer)
router.post("/", async (req, res) => {
  const who = check(req);
  if (who === "invalid") {
    return res.status(401).json({ message: "Your session ended. Please log in again." });
  }
  const owner = who === "owner";

  const b = req.body || {};
  const items = b.items;
  let discount = Number(b.discount) || 0;
  let wrappingCharge = Number(b.wrappingCharge) || 0;
  const wrappingStyle = String(b.wrappingStyle || "").slice(0, 40);
  const packageName = String(b.packageName || "").trim().slice(0, 60);
  const customerName = String(b.customerName || "").trim().slice(0, 80);
  const customerPhone = String(b.customerPhone || "").trim().slice(0, 20);
  const occasion = String(b.occasion || "").trim().slice(0, 60);
  const message = String(b.message || "").trim().slice(0, 300);
  const requestedDate = b.requestedDate;
  let orderType = b.orderType || "Walk-in";
  const paymentMethod = b.paymentMethod || "Cash";
  const transactionId = String(b.transactionId || "").trim().slice(0, 40);

  // Customers have fewer powers than the owner
  if (!owner) {
    discount = 0; // no self-made discounts
    orderType = "Occasion"; // online orders are always advance orders
    wrappingCharge = WRAPPING_PRICES[wrappingStyle] || 0; // price comes from the server
    if (!customerName) {
      return res.status(400).json({ message: "Please enter your name" });
    }
    if (!/^[0-9+\-\s]{7,20}$/.test(customerPhone)) {
      return res.status(400).json({ message: "Please enter a valid phone number" });
    }
  }

  // 1. Basic validation
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Cart is empty" });
  }
  if (items.length > 30) {
    return res.status(400).json({ message: "Too many items in one order" });
  }
  for (const item of items) {
    if (!item.productId || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
      return res.status(400).json({ message: "Each item needs a productId and a whole quantity from 1 to 100" });
    }
  }
  if (discount < 0 || wrappingCharge < 0) {
    return res.status(400).json({ message: "Discount and wrapping charge cannot be negative" });
  }
  if (!["Walk-in", "Occasion"].includes(orderType)) {
    return res.status(400).json({ message: "Invalid order type" });
  }
  if (orderType === "Occasion") {
    const d = new Date(requestedDate);
    if (!requestedDate || isNaN(d.getTime())) {
      return res.status(400).json({ message: "Delivery date is required for occasion orders" });
    }
  }

  // Payment rules
  if (!PAYMENT_METHODS.includes(paymentMethod)) {
    return res.status(400).json({ message: "Invalid payment method" });
  }
  const isWallet = paymentMethod === "EasyPaisa" || paymentMethod === "JazzCash";
  const ownerWalkIn = owner && orderType === "Walk-in";
  if (isWallet && !ownerWalkIn && transactionId.length < 6) {
    return res.status(400).json({ message: "Please enter the Transaction ID of your payment" });
  }
  let paymentStatus;
  if (ownerWalkIn) paymentStatus = "Paid"; // paid at the counter
  else if (paymentMethod === "Cash") paymentStatus = "Unpaid"; // pay on delivery
  else if (paymentMethod === "Card (demo)") paymentStatus = "Paid"; // simulated, no real money
  else paymentStatus = "Awaiting Verification"; // wallet transfer, owner must verify

  const reduced = []; // remembers what we reduced, in case we must undo

  try {
    // 2. Check every product exists and has enough stock
    // (the same product may appear twice, so we add up quantities per product)
    const wanted = {};
    for (const item of items) {
      wanted[item.productId] = (wanted[item.productId] || 0) + item.quantity;
    }

    const saleItems = [];
    let subtotal = 0;

    for (const productId of Object.keys(wanted)) {
      const product = await Product.findById(productId);
      if (!product) {
        return res.status(404).json({ message: "A product in the cart was not found" });
      }
      if (product.quantity < wanted[productId]) {
        return res.status(400).json({
          message: `Not enough stock for ${product.name}. Available: ${product.quantity}, requested: ${wanted[productId]}`,
        });
      }
      // Price comes from the database, never from the browser
      subtotal += product.price * wanted[productId];
      saleItems.push({
        product: product._id,
        name: product.name,
        price: product.price,
        quantity: wanted[productId],
      });
    }

    if (discount > subtotal) {
      return res.status(400).json({ message: "Discount cannot be more than the subtotal" });
    }
    const total = subtotal - discount + wrappingCharge;

    // 3. Reduce stock safely (only if enough is still available)
    for (const item of saleItems) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.product, quantity: { $gte: item.quantity } },
        { $inc: { quantity: -item.quantity } }
      );
      if (!updated) {
        for (const r of reduced) {
          await Product.findByIdAndUpdate(r.product, { $inc: { quantity: r.quantity } });
        }
        return res.status(400).json({ message: `Stock changed for ${item.name}. Please try again.` });
      }
      reduced.push(item);
    }

    // 4. Save the sale (occasion orders start as Pending, walk-in sales are Delivered)
    const sale = await Sale.create({
      items: saleItems,
      subtotal,
      discount,
      wrappingCharge,
      wrappingStyle,
      packageName,
      total,
      customerName,
      customerPhone,
      occasion,
      requestedDate: orderType === "Occasion" ? new Date(requestedDate) : undefined,
      message,
      orderType,
      status: orderType === "Occasion" ? "Pending" : "Delivered",
      paymentMethod,
      paymentStatus,
      transactionId,
      source: owner ? "Shop" : "Online",
    });

    res.status(201).json(sale);
  } catch (err) {
    for (const r of reduced) {
      await Product.findByIdAndUpdate(r.product, { $inc: { quantity: r.quantity } });
    }
    res.status(500).json({ message: err.message });
  }
});

// Get all sales (owner only)
router.get("/", requireOwner, async (req, res) => {
  try {
    const sales = await Sale.find().sort({ createdAt: -1 });
    res.json(sales);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Change the status of an order (owner only; cancelling returns the stock)
router.patch("/:id/status", requireOwner, async (req, res) => {
  try {
    const { status } = req.body;
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    // Only orders that are not Delivered or Cancelled can change.
    // Doing it in one step stops the stock from being returned twice.
    const sale = await Sale.findOneAndUpdate(
      { _id: req.params.id, status: { $nin: ["Delivered", "Cancelled"] } },
      { status },
      { new: true }
    );

    if (!sale) {
      const exists = await Sale.findById(req.params.id);
      if (!exists) return res.status(404).json({ message: "Order not found" });
      return res.status(400).json({ message: "A Delivered or Cancelled order cannot be changed" });
    }

    if (status === "Cancelled") {
      for (const item of sale.items) {
        await Product.findByIdAndUpdate(item.product, { $inc: { quantity: item.quantity } });
      }
    }

    res.json(sale);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Change the payment status of an order (owner only), for example after verifying a wallet payment
router.patch("/:id/payment", requireOwner, async (req, res) => {
  try {
    const { paymentStatus } = req.body;
    if (!PAYMENT_STATUSES.includes(paymentStatus)) {
      return res.status(400).json({ message: "Invalid payment status" });
    }
    const sale = await Sale.findOneAndUpdate(
      { _id: req.params.id, status: { $ne: "Cancelled" } },
      { paymentStatus },
      { new: true }
    );
    if (!sale) {
      return res.status(404).json({ message: "Order not found, or it was cancelled" });
    }
    res.json(sale);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
