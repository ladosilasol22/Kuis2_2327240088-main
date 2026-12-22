const express = require("express");
const router = express.Router();
const controller = require("../controllers/wasteTypesController");
const { verifyToken, hanyaAdmin } = require("../middlewares/authMiddleware");
const asyncHandler = require("../middlewares/asyncHandler");

router.get("/", asyncHandler(controller.getAllWasteTypes));
router.post("/", verifyToken, asyncHandler(controller.createWasteType));
router.put("/:id", verifyToken, hanyaAdmin, asyncHandler(controller.updateWasteType));
router.delete("/:id", verifyToken, asyncHandler(controller.deleteWasteType));

module.exports = router;
