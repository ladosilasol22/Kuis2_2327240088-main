const User = require("../models/userModel");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

exports.register = async (req, res) => {
  const { nama, email, password, konfirmasiPassword } = req.body;

  if (!nama || !email || !password || !konfirmasiPassword) {
    return res.status(400).json({ success: false, message: "Semua kolom wajib diisi." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: "Format email tidak valid." });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: "Password minimal 6 karakter." });
  }
  if (password !== konfirmasiPassword) {
    return res.status(400).json({ success: false, message: "Konfirmasi password tidak cocok." });
  }

  try {
    const emailNormal = email.toLowerCase().trim();
    if (await User.findOne({ email: emailNormal })) {
      return res.status(409).json({ success: false, message: "Email sudah terdaftar." });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ nama, email: emailNormal, password: hashedPassword });
    return res.status(201).json({
      success: true,
      message: "Registrasi berhasil.",
      data: { id: user._id, nama: user.nama, email: user.email, role: user.role }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "Email sudah terdaftar." });
    }
    throw error;
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ success: false, message: "Email dan password wajib diisi." });
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ success: false, message: "Email atau password salah." });
  }

  const token = jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );

  res.json({
    success: true,
    message: "Login berhasil.",
    token,
    data: { id: user._id, nama: user.nama, email: user.email, role: user.role }
  });
};

exports.me = async (req, res) => {
  res.json({ success: true, data: req.user });
};
