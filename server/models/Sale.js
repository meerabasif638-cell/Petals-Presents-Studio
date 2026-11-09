const mongoose = require("mongoose");

const saleSchema = new mongoose.Schema(
  {
    items: [
      {
        product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
        name: { type: String, required: true },
        price: { type: Number, required: true },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    wrappingCharge: { type: Number, default: 0 },
    wrappingStyle: { type: String, default: "" },
    packageName: { type: String, default: "" },
    total: { type: Number, required: true },
    customerName: { type: String, default: "" },
    customerPhone: { type: String, default: "" },
    occasion: { type: String, default: "" },
    requestedDate: { type: Date },
    message: { type: String, default: "" },
    orderType: { type: String, enum: ["Walk-in", "Occasion"], default: "Walk-in" },
    status: {
      type: String,
      enum: ["Pending", "Preparing", "Ready", "Delivered", "Cancelled"],
      default: "Delivered",
    },
    paymentMethod: {
      type: String,
      enum: ["Cash", "EasyPaisa", "JazzCash", "Card (demo)"],
      default: "Cash",
    },
    paymentStatus: {
      type: String,
      enum: ["Unpaid", "Awaiting Verification", "Paid"],
      default: "Paid", // older sales were paid at the counter
    },
    transactionId: { type: String, default: "" },
    source: { type: String, enum: ["Shop", "Online"], default: "Shop" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Sale", saleSchema);
