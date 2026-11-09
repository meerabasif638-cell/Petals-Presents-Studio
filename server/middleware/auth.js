const jwt = require("jsonwebtoken");

// Returns "owner" (valid owner token), "none" (no token) or "invalid" (bad or expired token)
function check(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return "none";
  try {
    const data = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    return data.role === "owner" ? "owner" : "invalid";
  } catch (err) {
    return "invalid";
  }
}

// Use on routes that only the owner may call
function requireOwner(req, res, next) {
  if (check(req) === "owner") return next();
  res.status(401).json({ message: "Owner login required" });
}

module.exports = { check, requireOwner };
