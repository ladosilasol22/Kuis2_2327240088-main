const mongoose = require("mongoose");

const wasteTypeSchema = new mongoose.Schema({
  namaJenis: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    maxlength: 50
  },
  keterangan: { type: String, trim: true, default: "" },
  hargaPerKg: {
    type: Number,
    min: [0, "Harga per kg tidak boleh negatif."],
    default: 0
  }
}, { timestamps: true });

module.exports = mongoose.model("WasteType", wasteTypeSchema);
