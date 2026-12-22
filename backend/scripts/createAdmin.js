require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/userModel");

async function main() {
  const { DB_URI, ADMIN_NAMA, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!DB_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error("Pastikan DB_URI, ADMIN_EMAIL, dan ADMIN_PASSWORD sudah diisi di file .env");
  }
  if (ADMIN_PASSWORD.length < 8) {
    throw new Error("Password admin minimal 8 karakter.");
  }

  await mongoose.connect(DB_URI);
  const email = ADMIN_EMAIL.toLowerCase().trim();
  const existing = await User.findOne({ email });

  if (existing) {
    existing.nama = ADMIN_NAMA || "Administrator";
    existing.role = "admin";
    existing.password = await bcrypt.hash(ADMIN_PASSWORD, 10);
    await existing.save();
    console.log("Akun yang sudah ada berhasil diperbarui menjadi admin.");
  } else {
    await User.create({
      nama: ADMIN_NAMA || "Administrator",
      email,
      password: await bcrypt.hash(ADMIN_PASSWORD, 10),
      role: "admin"
    });
    console.log("Akun admin berhasil dibuat.");
  }
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("Gagal membuat admin:", error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
