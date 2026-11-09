const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: ["Flower", "Bouquet", "Gift Box", "Chocolate", "Card", "Other"],
    },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    shelfLifeDays: { type: Number, min: 0, default: 0 }, // 0 = does not expire
    freshSince: { type: Date }, // when the current stock arrived
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);