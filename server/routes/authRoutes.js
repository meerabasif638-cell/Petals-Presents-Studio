const express = require("express");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const router = express.Router();

// Owner login: checks the password from .env and returns a token valid for 12 hours
router.post("/login", (req, res) => {
  const realPassword = process.env.OWNER_PASSWORD;
  if (!realPassword || !process.env.JWT_SECRET) {
    return res.status(500).json({ message: "Server setup incomplete: add OWNER_PASSWORD and JWT_SECRET to server/.env" });
  }

  const given = Buffer.from(String(req.body.password || ""));
  const real = Buffer.from(realPassword);
  const ok = given.length === real.length && crypto.timingSafeEqual(given, real);

  if (!ok) return res.status(401).json({ message: "Wrong password" });

  const token = jwt.sign({ role: "owner" }, process.env.JWT_SECRET, { expiresIn: "12h" });
  res.json({ token });
});

module.exports = router;
