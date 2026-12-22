
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const wasteDepositRoutes = require("./routes/wasteDepositsRoutes");
const wasteTypesRoutes = require("./routes/wasteTypesRoutes");
const WasteType = require("./models/wasteTypeModel");

const app = express();

// Pengaturan CORS: bisa menerima beberapa alamat frontend.
const allowedOrigins = (
  process.env.CORS_ORIGIN || "http://localhost:5173"
).split(",").map((origin) => origin.trim());

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Origin tidak diizinkan oleh CORS."));
  }
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Cache koneksi MongoDB agar tidak membuat koneksi berulang.
let dbPromise;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!dbPromise) {
    dbPromise = mongoose.connect(process.env.DB_URI)
      .then(async () => {
        console.log("Terhubung ke MongoDB");

        // Menambahkan jenis sampah awal jika belum tersedia.
        await WasteType.bulkWrite(
          ["plastik", "kertas", "logam", "kaca"].map((namaJenis) => ({
            updateOne: {
              filter: { namaJenis },
              update: { $setOnInsert: { namaJenis } },
              upsert: true
            }
          }))
        );
      })
      .catch((error) => {
        dbPromise = null;
        throw error;
      });
  }

  await dbPromise;
}

// Pastikan database terhubung sebelum request diproses.
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// Halaman utama API.
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "RESTful API Bank Sampah",
    author: "Michella Valery",
    npm: "2327240088"
  });
});

// Routes API.
app.use("/auth", authRoutes);
app.use("/waste-deposits", wasteDepositRoutes);
app.use("/waste-types", wasteTypesRoutes);

// Jika endpoint tidak ditemukan.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Endpoint tidak ditemukan."
  });
});

// Error handler.
app.use((err, req, res, next) => {
  console.error(err);

  if (err.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }

  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Format data atau ID tidak valid."
    });
  }

  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Terjadi kesalahan pada server."
  });
});

// Jalankan server hanya ketika dijalankan secara lokal.
if (require.main === module) {
  const PORT = process.env.PORT || 3000;

  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server berjalan di http://localhost:${PORT}`);
      });
    })
    .catch((error) => {
      console.error("Gagal terhubung ke MongoDB:", error.message);
      process.exit(1);
    });
}

// Ekspor aplikasi untuk Vercel.
module.exports = app;
