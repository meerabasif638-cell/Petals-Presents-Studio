import { useEffect, useState } from "react";
import axios from "axios";
import "./App.css";

const API = import.meta.env.VITE_API_URL||"http://localhost:5000/api";
const SHOP_NAME = "Petals & Presents Studio";
const PRESENTER = "Meerab Asif"; // <-- the name shown on the intro screen

// Change these to the shop's real wallet numbers
const WALLET = {
  EasyPaisa: { number: "03238900456", title: "Petals & Presents Studio" },
  JazzCash: { number: "03238900456", title: "Petals & Presents Studio" },
};

const CATEGORIES = ["Flower", "Bouquet", "Gift Box", "Chocolate", "Card", "Other"];
const LOW_STOCK = 5;
const WRAPPING = [
  { label: "None", price: 0 },
  { label: "Simple paper", price: 50 },
  { label: "Premium box", price: 150 },
  { label: "Luxury hamper basket", price: 300 },
];
const NEXT_STATUS = { Pending: "Preparing", Preparing: "Ready", Ready: "Delivered" };
const CAT_EMOJI = { Flower: "🌹", Bouquet: "💐", "Gift Box": "🎁", Chocolate: "🍫", Card: "💌", Other: "✨" };

const TOKEN_KEY = "ppOwnerToken";
const readToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch (e) {
    return "";
  }
};
const saveToken = (t) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch (e) {
    /* storage not available: ignore */
  }
};

function App() {
  // view: intro -> choose -> customer | login -> owner
  const [view, setView] = useState("intro");
  const [leaving, setLeaving] = useState(false);
  const [token, setToken] = useState(readToken());
  const [password, setPassword] = useState("");

  const [page, setPage] = useState("dashboard");
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [cart, setCart] = useState({});
  const [discount, setDiscount] = useState("");
  const [wrapping, setWrapping] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [occasion, setOccasion] = useState("");
  const [giftMessage, setGiftMessage] = useState("");
  const [orderType, setOrderType] = useState("Walk-in");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [isPackage, setIsPackage] = useState(false);
  const [packageName, setPackageName] = useState("");
  const [wrappingStyle, setWrappingStyle] = useState("None");
  const [payMethod, setPayMethod] = useState("Cash");
  const [transactionId, setTransactionId] = useState("");
  const [demoNum, setDemoNum] = useState("");
  const [demoExp, setDemoExp] = useState("");
  const [demoCvv, setDemoCvv] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [form, setForm] = useState({ name: "", category: "Flower", price: "", quantity: "", shelfLifeDays: "" });

  const isCustomerView = view === "customer";
  const authCfg = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

  // ---------- Loading data ----------
  const loadProducts = async () => {
    try {
      const p = await axios.get(`${API}/products`);
      setProducts(p.data);
    } catch (err) {
      setError("Cannot reach the server. Is it running on port 5000?");
    }
  };

  const logout = (msg) => {
    saveToken("");
    setToken("");
    setSales([]);
    setPage("dashboard");
    setView("choose");
    setError(msg || "");
  };

  const loadSales = async () => {
    try {
      const s = await axios.get(`${API}/sales`, authCfg);
      setSales(s.data);
    } catch (err) {
      if (err.response?.status === 401) logout("Your session ended. Please log in again.");
      else setError("Cannot load sales. Is the server running?");
    }
  };

  const refresh = () => {
    loadProducts();
    if (token && !isCustomerView) loadSales();
  };

  // Owner errors: a 401 means the login ended
  const ownerError = (err, fallback) => {
    if (err.response?.status === 401) logout("Your session ended. Please log in again.");
    else setError(err.response?.data?.message || fallback);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    if (token) loadSales();
  }, [token]);

  // ---------- Intro screen ----------
  const finishIntro = () => setView(token ? "owner" : "choose");

  useEffect(() => {
    if (view !== "intro") return;
    const t1 = setTimeout(() => setLeaving(true), 3200);
    const t2 = setTimeout(() => finishIntro(), 3800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [view]);

  // ---------- Owner login ----------
  const login = async () => {
    setError("");
    if (!password) {
      setError("Please enter the password.");
      return;
    }
    try {
      const res = await axios.post(`${API}/auth/login`, { password });
      saveToken(res.data.token);
      setToken(res.data.token);
      setPassword("");
      setPage("dashboard");
      setView("owner");
    } catch (err) {
      setError(err.response?.data?.message || "Could not log in. Is the server running?");
    }
  };

  // ---------- Cart ----------
  const cartItems = Object.entries(cart)
    .map(([id, qty]) => ({ product: products.find((p) => p._id === id), qty }))
    .filter((x) => x.product);

  const subtotal = cartItems.reduce((sum, x) => sum + x.product.price * x.qty, 0);
  const discountNum = isCustomerView ? 0 : Number(discount) || 0;
  const wrappingNum = isCustomerView
    ? isPackage
      ? WRAPPING.find((w) => w.label === wrappingStyle)?.price || 0
      : 0
    : Number(wrapping) || 0;
  const total = subtotal - discountNum + wrappingNum;

  const stockMsg = (p) =>
    isCustomerView
      ? `Sorry, we do not have more ${p.name} available.`
      : `Only ${p.quantity} ${p.name} in stock.`;

  const addToCart = (p) => {
    setError("");
    const current = cart[p._id] || 0;
    if (current + 1 > p.quantity) {
      setError(stockMsg(p));
      return;
    }
    setCart({ ...cart, [p._id]: current + 1 });
  };

  const changeQty = (p, delta) => {
    setError("");
    const next = (cart[p._id] || 0) + delta;
    if (next > p.quantity) {
      setError(stockMsg(p));
      return;
    }
    const updated = { ...cart };
    if (next <= 0) delete updated[p._id];
    else updated[p._id] = next;
    setCart(updated);
  };

  const chooseWrapping = (label) => {
    setWrappingStyle(label);
    const w = WRAPPING.find((x) => x.label === label);
    setWrapping(w && w.price > 0 ? String(w.price) : "");
  };

  const resetSaleForm = () => {
    setCart({});
    setDiscount("");
    setWrapping("");
    setCustomerName("");
    setCustomerPhone("");
    setOccasion("");
    setGiftMessage("");
    setOrderType("Walk-in");
    setDeliveryDate("");
    setIsPackage(false);
    setPackageName("");
    setWrappingStyle("None");
    setPayMethod("Cash");
    setTransactionId("");
    setDemoNum("");
    setDemoExp("");
    setDemoCvv("");
  };

  const cancelSale = () => {
    if (cartItems.length > 0 && !window.confirm("Cancel this order and clear the cart?")) return;
    setError("");
    resetSaleForm();
  };

  const completeSale = async () => {
    setError("");
    const occasionOrder = isCustomerView || orderType === "Occasion";
    if (cartItems.length === 0) {
      setError("Cart is empty. Add some products first.");
      return;
    }
    if (discountNum < 0 || wrappingNum < 0) {
      setError("Discount and wrapping cannot be negative.");
      return;
    }
    if (discountNum > subtotal) {
      setError("Discount cannot be more than the subtotal.");
      return;
    }
    if (isPackage && !packageName.trim()) {
      setError("Please give your custom bouquet a name.");
      return;
    }
    if (occasionOrder) {
      if (!deliveryDate) {
        setError("Please choose a delivery date.");
        return;
      }
      if (!customerName.trim()) {
        setError("Customer name is required.");
        return;
      }
    }
    if (isCustomerView && customerPhone.trim().length < 7) {
      setError("Please enter your phone number.");
      return;
    }
    const wallet = payMethod === "EasyPaisa" || payMethod === "JazzCash";
    if (wallet && isCustomerView && transactionId.trim().length < 6) {
      setError("Please enter the Transaction ID of your payment.");
      return;
    }
    if (payMethod === "Card (demo)" && (!demoNum.trim() || !demoExp.trim() || !demoCvv.trim())) {
      setError("Please fill the demo card fields (any made-up numbers).");
      return;
    }
    try {
      const res = await axios.post(
        `${API}/sales`,
        {
          items: cartItems.map((x) => ({ productId: x.product._id, quantity: x.qty })),
          discount: discountNum,
          wrappingCharge: wrappingNum,
          wrappingStyle: isPackage ? wrappingStyle : "",
          packageName: isPackage ? packageName.trim() : "",
          customerName,
          customerPhone,
          occasion,
          message: giftMessage,
          orderType: occasionOrder ? "Occasion" : "Walk-in",
          requestedDate: occasionOrder ? deliveryDate : undefined,
          paymentMethod: payMethod,
          transactionId: wallet ? transactionId : "",
          // demo card details are never sent anywhere
        },
        isCustomerView ? {} : authCfg
      );
      setReceipt(res.data);
      resetSaleForm();
      refresh();
    } catch (err) {
      if (isCustomerView) setError(err.response?.data?.message || "Order failed. Please try again.");
      else ownerError(err, "Sale failed. Please try again.");
      refresh();
    }
  };

  // ---------- Orders (owner) ----------
  const updateStatus = async (sale, status) => {
    setError("");
    if (status === "Cancelled" && !window.confirm("Cancel this order? The items will be returned to stock.")) return;
    try {
      await axios.patch(`${API}/sales/${sale._id}/status`, { status }, authCfg);
      refresh();
    } catch (err) {
      ownerError(err, "Could not change the order status.");
      refresh();
    }
  };

  const markPaid = async (sale) => {
    setError("");
    try {
      await axios.patch(`${API}/sales/${sale._id}/payment`, { paymentStatus: "Paid" }, authCfg);
      refresh();
    } catch (err) {
      ownerError(err, "Could not update the payment.");
    }
  };

  // ---------- Products (owner) ----------
  const addProduct = async () => {
    setError("");
    if (!form.name.trim() || form.price === "" || form.quantity === "") {
      setError("Please fill name, price and quantity.");
      return;
    }
    try {
      await axios.post(
        `${API}/products`,
        {
          name: form.name,
          category: form.category,
          price: Number(form.price),
          quantity: Number(form.quantity),
          shelfLifeDays: Number(form.shelfLifeDays) || 0,
          freshSince: new Date().toISOString(),
        },
        authCfg
      );
      setForm({ name: "", category: "Flower", price: "", quantity: "", shelfLifeDays: "" });
      refresh();
    } catch (err) {
      ownerError(err, "Could not add product.");
    }
  };

  const editProduct = async (p) => {
    const price = window.prompt(`New price for ${p.name}:`, p.price);
    if (price === null) return;
    const quantity = window.prompt(`New stock for ${p.name}:`, p.quantity);
    if (quantity === null) return;
    const shelf = window.prompt(`Shelf life in days for ${p.name} (0 = does not expire):`, p.shelfLifeDays || 0);
    if (shelf === null) return;
    const body = {
      price: Number(price),
      quantity: Number(quantity),
      shelfLifeDays: Number(shelf) || 0,
    };
    // If new stock arrived, the freshness clock starts again
    if (Number(quantity) > p.quantity) body.freshSince = new Date().toISOString();
    try {
      await axios.put(`${API}/products/${p._id}`, body, authCfg);
      refresh();
    } catch (err) {
      ownerError(err, "Could not update product.");
    }
  };

  const deleteProduct = async (p) => {
    if (!window.confirm(`Delete ${p.name}?`)) return;
    try {
      await axios.delete(`${API}/products/${p._id}`, authCfg);
      refresh();
    } catch (err) {
      ownerError(err, "Could not delete product.");
    }
  };

  // ---------- Helpers ----------
  const fmtDate = (d) => new Date(d).toLocaleString();
  const fmtDay = (d) => new Date(d).toLocaleDateString();
  const money = (n) => `Rs ${Number(n).toLocaleString()}`;
  const itemsText = (s) =>
    (s.packageName ? `${s.packageName}: ` : "") +
    s.items.map((i) => `${i.name} x${i.quantity}`).join(", ");
  const today = new Date().toISOString().slice(0, 10);
  const icon = (cat) => CAT_EMOJI[cat] || "✨";
  const payClass = (st) => (st === "Paid" ? "payPaid" : st === "Awaiting Verification" ? "payAwait" : "payUnpaid");
  const stockLabel = (p) => (p.quantity === 0 ? "Out of stock" : p.quantity <= LOW_STOCK ? "Only a few left" : "In stock");

  // Days of freshness left (null = product does not expire)
  const daysLeft = (p) => {
    if (!p.shelfLifeDays) return null;
    const start = new Date(p.freshSince || p.createdAt).getTime();
    return Math.ceil((start + p.shelfLifeDays * 86400000 - Date.now()) / 86400000);
  };
  const freshText = (p) => {
    const left = daysLeft(p);
    if (left === null) return "-";
    if (left <= 0) return "Expired";
    return left === 1 ? "1 day left" : `${left} days left`;
  };
  const freshClass = (p) => {
    const left = daysLeft(p);
    if (left === null) return "";
    if (left <= 0) return "fresh-bad";
    if (left <= 2) return "fresh-warn";
    return "";
  };

  const activeSales = sales.filter((s) => s.status !== "Cancelled");
  const totalSales = activeSales.reduce((sum, s) => sum + s.total, 0);
  const toCollect = activeSales.filter((s) => s.paymentStatus && s.paymentStatus !== "Paid");
  const lowStock = products.filter((p) => p.quantity <= LOW_STOCK);
  const freshAlerts = products.filter((p) => {
    const left = daysLeft(p);
    return left !== null && left <= 2 && p.quantity > 0;
  });
  const openOrders = sales
    .filter((s) => s.status !== "Delivered" && s.status !== "Cancelled")
    .sort(
      (a, b) =>
        new Date(a.requestedDate || a.createdAt) - new Date(b.requestedDate || b.createdAt)
    );
  const isOverdue = (s) =>
    s.requestedDate && new Date(s.requestedDate).toISOString().slice(0, 10) < today;

  // Search and category filter
  const filteredProducts = products.filter(
    (p) =>
      (catFilter === "All" || p.category === catFilter) &&
      p.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  // ----- Report data (cancelled orders are left out) -----
  const last7 = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last7.push({
      key: d.toLocaleDateString("en-CA"),
      label: d.toLocaleDateString(undefined, { weekday: "short" }),
      total: 0,
    });
  }
  activeSales.forEach((s) => {
    const day = last7.find((x) => x.key === new Date(s.createdAt).toLocaleDateString("en-CA"));
    if (day) day.total += s.total;
  });
  const maxDay = Math.max(...last7.map((d) => d.total), 1);
  const weekTotal = last7.reduce((sum, d) => sum + d.total, 0);
  const avgOrder = activeSales.length ? Math.round(totalSales / activeSales.length) : 0;

  const soldMap = {};
  const catMap = {};
  activeSales.forEach((s) =>
    s.items.forEach((i) => {
      soldMap[i.name] = (soldMap[i.name] || 0) + i.quantity;
      const prod = products.find((p) => p._id === i.product);
      const cat = prod ? prod.category : "Other";
      catMap[cat] = (catMap[cat] || 0) + i.price * i.quantity;
    })
  );
  const bestSellers = Object.entries(soldMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const byCategory = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
  const maxSold = bestSellers.length ? bestSellers[0][1] : 1;
  const maxCat = byCategory.length ? byCategory[0][1] : 1;

  // ----- Export sales to a CSV file (opens in Excel) -----
  const exportCSV = () => {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = [
      "Date", "Customer", "Phone", "Type", "Source", "Status", "Due date", "Package", "Items",
      "Subtotal", "Discount", "Wrapping", "Total", "Payment method", "Payment status", "Transaction ID",
    ];
    const rows = sales.map((s) => [
      fmtDate(s.createdAt),
      s.customerName || "",
      s.customerPhone || "",
      s.orderType,
      s.source || "Shop",
      s.status,
      s.requestedDate ? fmtDay(s.requestedDate) : "",
      s.packageName || "",
      s.items.map((i) => `${i.name} x${i.quantity}`).join("; "),
      s.subtotal,
      s.discount,
      s.wrappingCharge,
      s.total,
      s.paymentMethod || "Cash",
      s.paymentStatus || "Paid",
      s.transactionId || "",
    ]);
    const csv = "﻿" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `petals-sales-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const go = (name) => {
    setError("");
    setSearch("");
    setCatFilter("All");
    setPage(name);
  };

  // ---------- Intro, choose and login screens ----------
  const renderIntro = () => (
    <div className={`intro ${leaving ? "leave" : ""}`} onClick={finishIntro}>
      <h1>{SHOP_NAME}</h1>
      <div className="intro-line" />
      <p>
        Presented by <strong>{PRESENTER}</strong>
      </p>
    </div>
  );

  const renderChoose = () => (
    <div className="choose">
      <h1 className="choose-title">{SHOP_NAME}</h1>
      <p className="muted">Welcome! How would you like to continue?</p>
      {error && <div className="error">{error}</div>}
      <div className="choose-cards">
        <div
          className="choose-card"
          onClick={() => {
            setError("");
            setView("customer");
          }}
        >
          <div className="choose-icon">🛍️</div>
          <h3>I am a Customer</h3>
          <p>Browse flowers and gifts, place an order and pay online.</p>
        </div>
        <div
          className="choose-card"
          onClick={() => {
            setError("");
            setView("login");
          }}
        >
          <div className="choose-icon">🔑</div>
          <h3>Owner Login</h3>
          <p>Manage products, orders, payments and reports.</p>
        </div>
      </div>
    </div>
  );

  const renderLogin = () => (
    <div className="choose">
      <h1 className="choose-title">{SHOP_NAME}</h1>
      <div className="login-box">
        <h3>Owner Login</h3>
        {error && <div className="error">{error}</div>}
        <input
          type="password"
          placeholder="Owner password"
          value={password}
          autoFocus
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && login()}
        />
        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <button className="primary" onClick={login}>Log in</button>
          <button
            className="cancel"
            onClick={() => {
              setError("");
              setPassword("");
              setView("choose");
            }}
          >
            Back
          </button>
        </div>
      </div>
    </div>
  );

  // ---------- Shared pieces ----------
  const renderFilters = () => (
    <div className="filters">
      <input placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} />
      <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
        <option value="All">All categories</option>
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>{icon(c)} {c}</option>
        ))}
      </select>
    </div>
  );

  const renderPayment = (customerMode) => {
    const methods = customerMode ? ["Cash", "EasyPaisa", "JazzCash", "Card (demo)"] : ["Cash", "EasyPaisa", "JazzCash"];
    return (
      <div className="section-box">
        <label>Payment method</label>
        <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
          {methods.map((m) => (
            <option key={m} value={m}>
              {m === "Cash" ? (customerMode ? "Cash (pay on delivery or at the shop)" : "Cash") : m}
            </option>
          ))}
        </select>

        {payMethod === "Cash" && customerMode && (
          <div className="pay-note">Pay in cash when you collect your order or when it is delivered.</div>
        )}

        {(payMethod === "EasyPaisa" || payMethod === "JazzCash") && (
          <>
            <div className="pay-note">
              Send <strong>{money(total)}</strong> to {payMethod} number <strong>{WALLET[payMethod].number}</strong> (
              {WALLET[payMethod].title}), then type the Transaction ID below.{" "}
              {customerMode ? "We will verify your payment before delivery." : "Leave it empty for a counter sale."}
            </div>
            <input placeholder="Transaction ID" value={transactionId} onChange={(e) => setTransactionId(e.target.value)} />
          </>
        )}

        {payMethod === "Card (demo)" && (
          <>
            <div className="pay-note demo">
              <strong>DEMO ONLY.</strong> Nothing is charged and nothing is saved. Do not type real card details, use any
              made-up numbers.
            </div>
            <input placeholder="Card number (demo)" inputMode="numeric" maxLength={19} value={demoNum} onChange={(e) => setDemoNum(e.target.value)} />
            <div style={{ display: "flex", gap: 8 }}>
              <input placeholder="MM/YY" maxLength={5} value={demoExp} onChange={(e) => setDemoExp(e.target.value)} />
              <input placeholder="CVV" inputMode="numeric" maxLength={4} value={demoCvv} onChange={(e) => setDemoCvv(e.target.value)} />
            </div>
          </>
        )}
      </div>
    );
  };

  const renderReceipt = (customerMode) => (
    <div className="receipt">
      <h3>{SHOP_NAME}</h3>
      <div className="center">
        Receipt #{receipt._id.slice(-6).toUpperCase()}<br />
        {fmtDate(receipt.createdAt)}
      </div>
      <div>Order type: {receipt.orderType} <span className={`badge ${receipt.status}`}>{receipt.status}</span></div>
      {receipt.requestedDate && <div>Delivery date: {fmtDay(receipt.requestedDate)}</div>}
      {receipt.customerName && <div>Customer: {receipt.customerName}</div>}
      {receipt.customerPhone && <div>Phone: {receipt.customerPhone}</div>}
      {receipt.occasion && <div>Occasion: {receipt.occasion}</div>}
      {receipt.packageName && <div>Custom bouquet: <strong>{receipt.packageName}</strong></div>}
      {receipt.wrappingStyle && receipt.wrappingStyle !== "None" && <div>Wrapping: {receipt.wrappingStyle}</div>}
      {receipt.message && <div>Message: "{receipt.message}"</div>}
      <hr />
      {receipt.items.map((i, idx) => (
        <div className="cart-row" key={idx}>
          <span>{i.name} x{i.quantity}</span>
          <span>{money(i.price * i.quantity)}</span>
        </div>
      ))}
      <div className="totals" style={{ marginTop: 10 }}>
        <div><span>Subtotal</span><span>{money(receipt.subtotal)}</span></div>
        {receipt.discount > 0 && <div><span>Discount</span><span>- {money(receipt.discount)}</span></div>}
        <div><span>Wrapping</span><span>{money(receipt.wrappingCharge)}</span></div>
        <div className="grand"><span>Total</span><span>{money(receipt.total)}</span></div>
      </div>
      <div style={{ marginTop: 10 }}>
        Payment: {receipt.paymentMethod === "Card (demo)" ? "Card (demo, simulated)" : receipt.paymentMethod}{" "}
        <span className={`badge ${payClass(receipt.paymentStatus)}`}>{receipt.paymentStatus}</span>
      </div>
      {receipt.transactionId && <div>Transaction ID: {receipt.transactionId}</div>}
      {receipt.paymentStatus === "Awaiting Verification" && (
        <div className="muted">We will verify your payment before delivery.</div>
      )}
      {receipt.paymentMethod === "Cash" && receipt.paymentStatus === "Unpaid" && (
        <div className="muted">Please pay in cash on delivery or at the shop.</div>
      )}
      <p className="center" style={{ marginTop: 14 }}>Thank you for shopping with us!</p>
      {receipt.message && (
        <div className="gift-card">
          <div className="gift-title">💐 With love 💐</div>
          <div className="gift-msg">"{receipt.message}"</div>
          {receipt.customerName && <div className="gift-from">From: {receipt.customerName}</div>}
        </div>
      )}
      <div className="no-print" style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button className="primary" onClick={() => window.print()}>Print</button>
        <button className="primary" onClick={() => setReceipt(null)}>
          {customerMode ? "Place another order" : "New sale"}
        </button>
      </div>
    </div>
  );

  // ---------- The order / sale screen (customer and owner) ----------
  const renderNewSale = (customerMode) => {
    if (receipt) return renderReceipt(customerMode);
    const occasionOrder = customerMode || orderType === "Occasion";
    return (
      <>
        <h2>{customerMode ? "Place Your Order" : "New Sale"}</h2>
        {customerMode && (
          <p className="muted">Pick your flowers and gifts, choose a delivery date, and pay online or on delivery.</p>
        )}
        <div className="grid2">
          <div className="panel">
            <h3>Choose products</h3>
            {renderFilters()}
            {filteredProducts.length === 0 && <p className="muted">No products match your search.</p>}
            <div className="products">
              {filteredProducts.map((p) => (
                <div className="product" key={p._id}>
                  <span className="tag">{p.category}</span>
                  <div className="emoji">{icon(p.category)}</div>
                  <h4>{p.name}</h4>
                  <div>{money(p.price)}</div>
                  {customerMode ? (
                    <div className={p.quantity <= LOW_STOCK ? "stock-low" : "muted"}>{stockLabel(p)}</div>
                  ) : (
                    <>
                      <div className={p.quantity <= LOW_STOCK ? "stock-low" : "muted"}>Stock: {p.quantity}</div>
                      {daysLeft(p) !== null && (
                        <div className={freshClass(p) || "muted"}>Fresh: {freshText(p)}</div>
                      )}
                    </>
                  )}
                  <button
                    className="small"
                    style={{ marginTop: 8 }}
                    disabled={p.quantity === 0}
                    onClick={() => addToCart(p)}
                  >
                    {p.quantity === 0 ? "Out of stock" : "Add to cart"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <h3>Cart</h3>
            {cartItems.length === 0 && <p className="muted">Cart is empty.</p>}
            {cartItems.map(({ product, qty }) => (
              <div className="cart-row" key={product._id}>
                <span>{product.name}</span>
                <span>
                  <button className="qty" onClick={() => changeQty(product, -1)}>-</button>
                  {" "}{qty}{" "}
                  <button className="qty" onClick={() => changeQty(product, 1)}>+</button>
                  {" "}{money(product.price * qty)}
                </span>
              </div>
            ))}

            <div className="section-box" style={{ marginTop: 12 }}>
              {!customerMode && (
                <>
                  <label>Order type</label>
                  <select value={orderType} onChange={(e) => setOrderType(e.target.value)}>
                    <option value="Walk-in">Walk-in sale (paid now)</option>
                    <option value="Occasion">Occasion order (advance order)</option>
                  </select>
                </>
              )}
              {occasionOrder && (
                <>
                  <label>Delivery date</label>
                  <input type="date" min={today} value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
                </>
              )}
            </div>

            <div className="section-box">
              <label>
                <input type="checkbox" checked={isPackage} onChange={(e) => setIsPackage(e.target.checked)} />
                Make this a custom bouquet / gift hamper
              </label>
              {isPackage && (
                <>
                  <input placeholder="Bouquet name, e.g. Rose Love Box" value={packageName} onChange={(e) => setPackageName(e.target.value)} />
                  <select value={wrappingStyle} onChange={(e) => chooseWrapping(e.target.value)}>
                    {WRAPPING.map((w) => (
                      <option key={w.label} value={w.label}>
                        {w.label} {w.price > 0 ? `(Rs ${w.price})` : ""}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>

            <div>
              {!customerMode && (
                <>
                  <input type="number" min="0" placeholder="Discount (Rs)" value={discount} onChange={(e) => setDiscount(e.target.value)} />
                  <input type="number" min="0" placeholder="Wrapping charge (Rs)" value={wrapping} onChange={(e) => setWrapping(e.target.value)} />
                </>
              )}
              <input
                placeholder={customerMode || orderType === "Occasion" ? "Your name (required)" : "Customer name (optional)"}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
              <input
                placeholder={customerMode ? "Phone number (required)" : "Phone number (optional)"}
                inputMode="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
              <input placeholder="Occasion, e.g. Birthday (optional)" value={occasion} onChange={(e) => setOccasion(e.target.value)} />
              <textarea rows="2" placeholder="Personal message (optional)" value={giftMessage} onChange={(e) => setGiftMessage(e.target.value)} />
            </div>

            {renderPayment(customerMode)}

            <div className="totals">
              <div><span>Subtotal</span><span>{money(subtotal)}</span></div>
              {!customerMode && <div><span>Discount</span><span>- {money(discountNum)}</span></div>}
              <div><span>Wrapping</span><span>{money(wrappingNum)}</span></div>
              <div className="grand"><span>Total</span><span>{money(total)}</span></div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button className="primary" onClick={completeSale}>
                {customerMode ? "Place Order" : orderType === "Occasion" ? "Place Occasion Order" : "Complete Sale"}
              </button>
              <button className="cancel" onClick={cancelSale}>
                Cancel Order
              </button>
            </div>
          </div>
        </div>
      </>
    );
  };

  // ---------- Owner pages ----------
  const renderDashboard = () => (
    <>
      <h2>Dashboard</h2>
      <div className="cards">
        <div className="card"><div className="big">{money(totalSales)}</div><div className="label">Total sales</div></div>
        <div className="card"><div className="big">{activeSales.length}</div><div className="label">Orders and sales</div></div>
        <div className="card"><div className="big">{openOrders.length}</div><div className="label">Open orders</div></div>
        <div className="card"><div className="big">{toCollect.length}</div><div className="label">Payments to collect or verify</div></div>
        <div className="card"><div className="big">{products.length}</div><div className="label">Products</div></div>
        <div className="card"><div className="big">{lowStock.length}</div><div className="label">Low-stock items</div></div>
      </div>

      <div className="panel">
        <h3>Upcoming orders</h3>
        {openOrders.length === 0 ? (
          <p className="muted">No open orders.</p>
        ) : (
          <table>
            <thead><tr><th>Due</th><th>Customer</th><th>Occasion</th><th>Items</th><th>Status</th></tr></thead>
            <tbody>
              {openOrders.slice(0, 5).map((s) => (
                <tr key={s._id} className={isOverdue(s) ? "overdue" : ""}>
                  <td>{s.requestedDate ? fmtDay(s.requestedDate) : "-"}{isOverdue(s) && " (overdue)"}</td>
                  <td>{s.customerName || "-"}</td>
                  <td>{s.occasion || "-"}</td>
                  <td>{itemsText(s)}</td>
                  <td><span className={`badge ${s.status}`}>{s.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="grid2">
        <div className="panel">
          <h3>Recent sales</h3>
          {sales.length === 0 ? (
            <p className="muted">No sales yet.</p>
          ) : (
            <table>
              <thead><tr><th>Date</th><th>Items</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                {sales.slice(0, 5).map((s) => (
                  <tr key={s._id}>
                    <td>{fmtDate(s.createdAt)}</td>
                    <td>{itemsText(s)}</td>
                    <td>{money(s.total)}</td>
                    <td><span className={`badge ${s.status}`}>{s.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div>
          <div className="panel">
            <h3>Low-stock alerts</h3>
            {lowStock.length === 0 ? (
              <p className="muted">All products are well stocked.</p>
            ) : (
              lowStock.map((p) => (
                <div className="cart-row" key={p._id}>
                  <span>{p.name}</span>
                  <span className="stock-low">{p.quantity} left</span>
                </div>
              ))
            )}
          </div>
          <div className="panel">
            <h3>Freshness alerts</h3>
            {freshAlerts.length === 0 ? (
              <p className="muted">Nothing is about to expire.</p>
            ) : (
              freshAlerts.map((p) => (
                <div className="cart-row" key={p._id}>
                  <span>{p.name} (sell first)</span>
                  <span className={freshClass(p)}>{freshText(p)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );

  const renderOrders = () => (
    <>
      <h2>Orders</h2>
      <div className="panel">
        {openOrders.length === 0 ? (
          <p className="muted">No open orders. Online and occasion orders will appear here.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Due</th><th>Customer</th><th>Occasion</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {openOrders.map((s) => (
                <tr key={s._id} className={isOverdue(s) ? "overdue" : ""}>
                  <td>{s.requestedDate ? fmtDay(s.requestedDate) : "-"}{isOverdue(s) && <div className="fresh-bad">Overdue</div>}</td>
                  <td>
                    {s.customerName || "-"}
                    {s.customerPhone && <div className="muted">{s.customerPhone}</div>}
                    {s.source === "Online" && <div className="muted">Online order</div>}
                  </td>
                  <td>
                    {s.occasion || "-"}
                    {s.message && <div className="muted">"{s.message}"</div>}
                  </td>
                  <td>{itemsText(s)}</td>
                  <td>{money(s.total)}</td>
                  <td>
                    <span className={`badge ${payClass(s.paymentStatus)}`}>{s.paymentStatus}</span>
                    <div className="muted">
                      {s.paymentMethod}{s.transactionId ? `, ID ${s.transactionId}` : ""}
                    </div>
                  </td>
                  <td><span className={`badge ${s.status}`}>{s.status}</span></td>
                  <td className="row-actions">
                    {NEXT_STATUS[s.status] && (
                      <button className="small" onClick={() => updateStatus(s, NEXT_STATUS[s.status])}>
                        Mark {NEXT_STATUS[s.status]}
                      </button>
                    )}
                    {s.paymentStatus !== "Paid" && (
                      <button className="small paid" onClick={() => markPaid(s)}>Mark Paid</button>
                    )}
                    <button className="danger" onClick={() => updateStatus(s, "Cancelled")}>Cancel</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );

  const renderProducts = () => (
    <>
      <h2>Products</h2>
      <div className="panel">
        <h3>Add a product</h3>
        <input placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input type="number" min="0" placeholder="Price (Rs)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
        <input type="number" min="0" placeholder="Quantity in stock" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        <input type="number" min="0" placeholder="Shelf life in days (0 = does not expire)" value={form.shelfLifeDays} onChange={(e) => setForm({ ...form, shelfLifeDays: e.target.value })} />
        <button className="primary" onClick={addProduct}>Add product</button>
      </div>
      <div className="panel">
        {renderFilters()}
        <table>
          <thead>
            <tr><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Freshness</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {filteredProducts.map((p) => (
              <tr key={p._id}>
                <td>{p.name}</td>
                <td>{icon(p.category)} {p.category}</td>
                <td>{money(p.price)}</td>
                <td className={p.quantity <= LOW_STOCK ? "stock-low" : ""}>{p.quantity}</td>
                <td className={freshClass(p)}>{freshText(p)}</td>
                <td>
                  <button className="small" onClick={() => editProduct(p)}>Edit</button>
                  <button className="danger" onClick={() => deleteProduct(p)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );

  const renderHistory = () => (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <h2>Sales History</h2>
        <button className="small" onClick={exportCSV}>Export CSV</button>
      </div>
      <div className="panel">
        {sales.length === 0 ? (
          <p className="muted">No sales yet.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Date</th><th>Customer</th><th>Type</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s._id}>
                  <td>{fmtDate(s.createdAt)}</td>
                  <td>
                    {s.customerName || "-"}
                    {s.customerPhone && <div className="muted">{s.customerPhone}</div>}
                  </td>
                  <td>
                    {s.orderType}
                    {s.source === "Online" && <div className="muted">Online</div>}
                    {s.requestedDate && <div className="muted">Due {fmtDay(s.requestedDate)}</div>}
                  </td>
                  <td>{itemsText(s)}</td>
                  <td>{money(s.total)}</td>
                  <td>
                    <span className={`badge ${payClass(s.paymentStatus || "Paid")}`}>{s.paymentStatus || "Paid"}</span>
                    <div className="muted">{s.paymentMethod || "Cash"}</div>
                  </td>
                  <td><span className={`badge ${s.status}`}>{s.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );

  const renderReports = () => (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <h2>Reports</h2>
        <button className="small" onClick={exportCSV}>Export sales to CSV</button>
      </div>
      <div className="cards">
        <div className="card"><div className="big">{money(weekTotal)}</div><div className="label">Sales, last 7 days</div></div>
        <div className="card"><div className="big">{activeSales.length}</div><div className="label">Orders and sales (all time)</div></div>
        <div className="card"><div className="big">{money(avgOrder)}</div><div className="label">Average order value</div></div>
      </div>

      <div className="panel">
        <h3>Sales per day (last 7 days)</h3>
        <div className="bars">
          {last7.map((d) => (
            <div className="bar-col" key={d.key}>
              <div className="bar-val">{d.total > 0 ? money(d.total) : ""}</div>
              <div className="bar" style={{ height: `${Math.round((d.total / maxDay) * 130)}px` }} />
              <div className="bar-label">{d.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid-eq">
        <div className="panel">
          <h3>Best-selling products</h3>
          {bestSellers.length === 0 ? (
            <p className="muted">No sales yet.</p>
          ) : (
            bestSellers.map(([name, qty]) => (
              <div className="hbar-row" key={name}>
                <div className="hbar-top"><span>{name}</span><span>{qty} sold</span></div>
                <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(qty / maxSold) * 100}%` }} /></div>
              </div>
            ))
          )}
        </div>
        <div className="panel">
          <h3>Sales by category</h3>
          {byCategory.length === 0 ? (
            <p className="muted">No sales yet.</p>
          ) : (
            byCategory.map(([cat, amount]) => (
              <div className="hbar-row" key={cat}>
                <div className="hbar-top"><span>{icon(cat)} {cat}</span><span>{money(amount)}</span></div>
                <div className="hbar-track"><div className="hbar-fill gold" style={{ width: `${(amount / maxCat) * 100}%` }} /></div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );

  // ---------- Which screen to show ----------
  if (view === "intro") return renderIntro();
  if (view === "choose") return renderChoose();
  if (view === "login") return renderLogin();

  if (view === "customer") {
    return (
      <>
        <div className="topbar no-print">
          <h1>Petals <span>&</span> Presents Studio</h1>
          <div className="nav">
            <button
              onClick={() => {
                setError("");
                resetSaleForm();
                setReceipt(null);
                setView("choose");
              }}
            >
              &larr; Back
            </button>
          </div>
        </div>
        <div className="container">
          {error && <div className="error no-print">{error}</div>}
          {renderNewSale(true)}
        </div>
      </>
    );
  }

  // Owner screens
  if (!token) return renderLogin();

  return (
    <>
      <div className="topbar no-print">
        <h1>Petals <span>&</span> Presents Studio</h1>
        <div className="nav">
          <button className={page === "dashboard" ? "active" : ""} onClick={() => go("dashboard")}>Dashboard</button>
          <button className={page === "sale" ? "active" : ""} onClick={() => go("sale")}>New Sale</button>
          <button className={page === "orders" ? "active" : ""} onClick={() => go("orders")}>
            Orders{openOrders.length > 0 && <span className="count">{openOrders.length}</span>}
          </button>
          <button className={page === "products" ? "active" : ""} onClick={() => go("products")}>Products</button>
          <button className={page === "history" ? "active" : ""} onClick={() => go("history")}>Sales History</button>
          <button className={page === "reports" ? "active" : ""} onClick={() => go("reports")}>Reports</button>
          <button className="logout" onClick={() => logout("")}>Log out</button>
        </div>
      </div>
      <div className="container">
        {error && <div className="error no-print">{error}</div>}
        {page === "dashboard" && renderDashboard()}
        {page === "sale" && renderNewSale(false)}
        {page === "orders" && renderOrders()}
        {page === "products" && renderProducts()}
        {page === "history" && renderHistory()}
        {page === "reports" && renderReports()}
      </div>
    </>
  );
}

export default App;
