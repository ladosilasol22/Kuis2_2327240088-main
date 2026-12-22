const mongoose = require("mongoose");
const WasteDeposit = require("../models/wasteDepositsModel");
const Nasabah = require("../models/nasabahModel");
const User = require("../models/userModel");
const WasteType = require("../models/wasteTypeModel");

const SORT_FIELDS = ["tanggalSetor", "beratKg", "hargaPerKg", "jenisSampah", "createdAt"];

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}
function validateId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw httpError(400, "Format ID tidak valid.");
}
async function getConfiguredType(jenisSampah) {
  const jenis = String(jenisSampah || "").trim().toLowerCase();
  const type = await WasteType.findOne({ namaJenis: jenis });
  if (!type) throw httpError(400, "Jenis sampah belum terdaftar. Tambahkan jenis sampah terlebih dahulu.");
  if (!Number.isFinite(Number(type.hargaPerKg)) || Number(type.hargaPerKg) <= 0) {
    throw httpError(400, "Harga untuk jenis sampah ini belum diatur admin.");
  }
  return type;
}
function validateWeight(beratKg) {
  const weight = Number(beratKg);
  if (!Number.isInteger(weight) || weight < 1 || weight > 100) {
    throw httpError(400, "Berat harus berupa bilangan bulat dari 1 sampai 100 kg.");
  }
  return weight;
}

exports.getAllWasteDeposits = async (req, res) => {
  const filter = {};
  // Admin melihat seluruh setoran; nasabah hanya melihat setoran yang terhubung ke akunnya.
  if (req.user.role !== "admin") filter.pemilikAkun = req.user._id;
  if (req.query.jenisSampah) {
    const jenis = String(req.query.jenisSampah).toLowerCase();
    if (!(await WasteType.exists({ namaJenis: jenis }))) throw httpError(400, "Jenis sampah tidak terdaftar.");
    filter.jenisSampah = jenis;
  }
  if (req.query.nasabahId && req.user.role === "admin") {
    validateId(String(req.query.nasabahId));
    filter.nasabah = req.query.nasabahId;
  }
  if (req.query.dari || req.query.sampai) {
    filter.tanggalSetor = {};
    if (req.query.dari) {
      const d = new Date(req.query.dari);
      if (Number.isNaN(d.getTime())) throw httpError(400, "Parameter dari harus berupa tanggal valid.");
      filter.tanggalSetor.$gte = d;
    }
    if (req.query.sampai) {
      const d = new Date(req.query.sampai);
      if (Number.isNaN(d.getTime())) throw httpError(400, "Parameter sampai harus berupa tanggal valid.");
      filter.tanggalSetor.$lte = d;
    }
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const sortParam = String(req.query.sort || "-tanggalSetor");
  const sortField = sortParam.startsWith("-") ? sortParam.slice(1) : sortParam;
  if (!SORT_FIELDS.includes(sortField)) throw httpError(400, `sort hanya boleh: ${SORT_FIELDS.join(", ")}`);
  const sortDirection = sortParam.startsWith("-") ? -1 : 1;

  const [data, total] = await Promise.all([
    WasteDeposit.find(filter)
      .populate("nasabah", "namaNasabah alamat noTelepon")
      .sort({ [sortField]: sortDirection, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    WasteDeposit.countDocuments(filter)
  ]);

  res.json({
    success: true,
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    query: { jenisSampah: req.query.jenisSampah || null, sort: sortParam },
    data
  });
};

exports.getWasteDepositById = async (req, res) => {
  validateId(req.params.id);
  const data = await WasteDeposit.findById(req.params.id).populate("nasabah", "namaNasabah alamat noTelepon");
  if (!data) throw httpError(404, "Data setoran tidak ditemukan.");
  if (req.user.role !== "admin" && String(data.pemilikAkun) !== String(req.user._id)) {
    throw httpError(403, "Kamu hanya dapat melihat data setoran milik akun sendiri.");
  }
  res.json({ success: true, data });
};

exports.createWasteDeposit = async (req, res) => {
  const { namaNasabah, alamat, noTelepon, jenisSampah, beratKg, tanggalSetor } = req.body;
  if (!namaNasabah || !jenisSampah || beratKg === undefined || !tanggalSetor) {
    throw httpError(400, "namaNasabah, jenisSampah, beratKg, dan tanggalSetor wajib diisi.");
  }
  const type = await getConfiguredType(jenisSampah);
  const weight = validateWeight(beratKg);
  if (Number.isNaN(new Date(tanggalSetor).getTime())) throw httpError(400, "Tanggal setor tidak valid.");

  const nasabah = await Nasabah.create({ namaNasabah, alamat, noTelepon });
  try {
    // Setoran dari akun nasabah otomatis terhubung ke akun tersebut.
    // Jika admin yang memasukkan, hubungkan berdasarkan nama akun nasabah yang cocok.
    let pemilikAkun = req.user.role === "user" ? req.user._id : null;
    if (req.user.role === "admin") {
      const akunNasabah = await User.findOne({
        nama: { $regex: `^${String(namaNasabah).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
        role: "user"
      }).select("_id");
      if (akunNasabah) pemilikAkun = akunNasabah._id;
    }
    const data = await WasteDeposit.create({
      nasabah: nasabah._id,
      pemilikAkun,
      jenisSampah: type.namaJenis,
      beratKg: weight,
      hargaPerKg: Number(type.hargaPerKg),
      tanggalSetor,
      statusPengambilan: "Belum Diambil"
    });
    await data.populate("nasabah", "namaNasabah alamat noTelepon");
    res.status(201).json({ success: true, message: "Data setoran berhasil ditambahkan. Harga dihitung otomatis dari pengaturan admin.", data });
  } catch (error) {
    await Nasabah.findByIdAndDelete(nasabah._id);
    throw error;
  }
};

exports.updateWasteDeposit = async (req, res) => {
  validateId(req.params.id);
  const data = await WasteDeposit.findById(req.params.id);
  if (!data) throw httpError(404, "Data setoran tidak ditemukan.");
  if (req.user.role !== "admin" && String(data.pemilikAkun) !== String(req.user._id)) {
    throw httpError(403, "Kamu hanya dapat mengubah data setoran milik akun sendiri.");
  }

  const { namaNasabah, alamat, noTelepon, jenisSampah, beratKg, tanggalSetor } = req.body;
  let typeChanged = false;
  if (jenisSampah !== undefined) {
    const type = await getConfiguredType(jenisSampah);
    data.jenisSampah = type.namaJenis;
    data.hargaPerKg = Number(type.hargaPerKg);
    typeChanged = true;
  }
  if (beratKg !== undefined) {
    data.beratKg = validateWeight(beratKg);
    if (!typeChanged) {
      const type = await getConfiguredType(data.jenisSampah);
      data.hargaPerKg = Number(type.hargaPerKg);
    }
  }
  if (tanggalSetor !== undefined) {
    if (Number.isNaN(new Date(tanggalSetor).getTime())) throw httpError(400, "Tanggal setor tidak valid.");
    data.tanggalSetor = tanggalSetor;
  }

  if (namaNasabah !== undefined || alamat !== undefined || noTelepon !== undefined) {
    const nasabahUpdate = {};
    if (namaNasabah !== undefined) nasabahUpdate.namaNasabah = namaNasabah;
    if (alamat !== undefined) nasabahUpdate.alamat = alamat;
    if (noTelepon !== undefined) nasabahUpdate.noTelepon = noTelepon;
    await Nasabah.findByIdAndUpdate(data.nasabah, nasabahUpdate, { runValidators: true });
  }

  await data.save();
  await data.populate("nasabah", "namaNasabah alamat noTelepon");
  res.json({ success: true, message: "Data setoran berhasil diperbarui.", data });
};

exports.updatePickupStatus = async (req, res) => {
  validateId(req.params.id);
  const { statusPengambilan } = req.body;
  if (!["Belum Diambil", "Sudah Diambil"].includes(statusPengambilan)) {
    throw httpError(400, "Status harus Belum Diambil atau Sudah Diambil.");
  }
  const data = await WasteDeposit.findByIdAndUpdate(
    req.params.id,
    { statusPengambilan },
    { new: true, runValidators: true }
  ).populate("nasabah", "namaNasabah alamat noTelepon");
  if (!data) throw httpError(404, "Data setoran tidak ditemukan.");
  res.json({ success: true, message: "Status pengambilan berhasil diperbarui.", data });
};

exports.deleteWasteDeposit = async (req, res) => {
  validateId(req.params.id);
  const data = await WasteDeposit.findByIdAndDelete(req.params.id);
  if (!data) throw httpError(404, "Data setoran tidak ditemukan.");
  const masihDipakai = await WasteDeposit.exists({ nasabah: data.nasabah });
  if (!masihDipakai) await Nasabah.findByIdAndDelete(data.nasabah);
  res.json({ success: true, message: "Data setoran berhasil dihapus." });
};
