const mongoose = require("mongoose");

const nasabahSchema = new mongoose.Schema({
  namaNasabah: { type: String, required: true, trim: true },
  alamat: { type: String, trim: true, default: "" },
  noTelepon: { type: String, trim: true, default: "" }
}, { timestamps: true });

module.exports = mongoose.model("Nasabah", nasabahSchema);
