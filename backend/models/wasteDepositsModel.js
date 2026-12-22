const mongoose = require("mongoose");
const wasteDepositSchema = new mongoose.Schema({
  nasabah: { type: mongoose.Schema.Types.ObjectId, ref: "Nasabah", required: [true, "nasabah wajib diisi"] },
  // Akun nasabah yang berhak melihat status setoran ini.
  pemilikAkun: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  jenisSampah: { type: String, required: [true, "jenisSampah wajib diisi"], lowercase: true, trim: true },
  beratKg: { type: Number, required: true, min: 0.01 },
  hargaPerKg: { type: Number, required: true, min: 0.01 },
  tanggalSetor: { type: Date, required: true },
  statusPengambilan: {
    type: String,
    enum: ["Belum Diambil", "Sudah Diambil"],
    default: "Belum Diambil"
  }
}, { timestamps: true });
module.exports = mongoose.model("WasteDeposit", wasteDepositSchema);
