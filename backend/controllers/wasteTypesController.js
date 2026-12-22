const mongoose = require("mongoose");
const WasteType = require("../models/wasteTypeModel");
const WasteDeposit = require("../models/wasteDepositsModel");

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

exports.getAllWasteTypes = async (req, res) => {
  const data = await WasteType.find().sort({ namaJenis: 1 });
  res.json({ success: true, data });
};

exports.createWasteType = async (req, res) => {
  const { namaJenis, keterangan } = req.body;
  if (!namaJenis || !String(namaJenis).trim()) {
    return res.status(400).json({ success: false, message: "Nama jenis sampah wajib diisi." });
  }
  const namaNormal = String(namaJenis).trim().toLowerCase();
  try {
    const data = await WasteType.create({ namaJenis: namaNormal, keterangan, hargaPerKg: 0 });
    res.status(201).json({ success: true, message: "Jenis sampah berhasil ditambahkan. Admin perlu mengatur harga per kg sebelum jenis ini digunakan untuk setoran.", data });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "Jenis sampah tersebut sudah tersedia." });
    }
    throw error;
  }
};

exports.updateWasteType = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw httpError(400, "Format ID jenis sampah tidak valid.");
  }
  const type = await WasteType.findById(req.params.id);
  if (!type) throw httpError(404, "Jenis sampah tidak ditemukan.");

  const { namaJenis, keterangan, hargaPerKg } = req.body;
  if (namaJenis !== undefined) {
    const namaNormal = String(namaJenis).trim().toLowerCase();
    if (!namaNormal) throw httpError(400, "Nama jenis sampah wajib diisi.");
    const duplicate = await WasteType.findOne({ namaJenis: namaNormal, _id: { $ne: type._id } });
    if (duplicate) throw httpError(409, "Nama jenis sampah tersebut sudah digunakan.");
    if (namaNormal !== type.namaJenis) {
      // Keep historical setoran linked to the renamed type.
      await WasteDeposit.updateMany({ jenisSampah: type.namaJenis }, { $set: { jenisSampah: namaNormal } });
      type.namaJenis = namaNormal;
    }
  }
  if (keterangan !== undefined) type.keterangan = String(keterangan);
  if (hargaPerKg !== undefined) {
    const price = Number(hargaPerKg);
    if (!Number.isFinite(price) || price < 0) {
      throw httpError(400, "Harga per kg harus berupa angka 0 atau lebih.");
    }
    type.hargaPerKg = price;
  }
  await type.save();
  res.json({ success: true, message: "Jenis sampah dan pengaturan harganya berhasil diperbarui.", data: type });
};

exports.deleteWasteType = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw httpError(400, "Format ID jenis sampah tidak valid.");
  }
  const type = await WasteType.findById(req.params.id);
  if (!type) return res.status(404).json({ success: false, message: "Jenis sampah tidak ditemukan." });
  const used = await WasteDeposit.exists({ jenisSampah: type.namaJenis });
  if (used) {
    return res.status(409).json({ success: false, message: "Jenis sampah sudah digunakan pada data setoran sehingga tidak dapat dihapus." });
  }
  await type.deleteOne();
  res.json({ success: true, message: "Jenis sampah berhasil dihapus." });
};
