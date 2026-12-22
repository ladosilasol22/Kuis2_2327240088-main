const express = require("express");
const router = express.Router();
const controller = require("../controllers/wasteDepositsController");
const { verifyToken, hanyaAdmin } = require("../middlewares/authMiddleware");
const asyncHandler = require("../middlewares/asyncHandler");

// Admin melihat seluruh setoran; nasabah hanya melihat setoran milik akunnya.
router.get("/", verifyToken, asyncHandler(controller.getAllWasteDeposits));
router.get("/:id", verifyToken, asyncHandler(controller.getWasteDepositById));
router.post("/", verifyToken, asyncHandler(controller.createWasteDeposit));
router.put("/:id", verifyToken, asyncHandler(controller.updateWasteDeposit));
router.patch("/:id/status-pengambilan", verifyToken, hanyaAdmin, asyncHandler(controller.updatePickupStatus));
router.delete("/:id", verifyToken, hanyaAdmin, asyncHandler(controller.deleteWasteDeposit));

module.exports = router;
