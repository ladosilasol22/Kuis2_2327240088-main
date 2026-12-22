const express = require("express");
const router = express.Router();
const auth = require("../controllers/authController");
const { verifyToken } = require("../middlewares/authMiddleware");
const asyncHandler = require("../middlewares/asyncHandler");

router.post("/register", asyncHandler(auth.register));
router.post("/login", asyncHandler(auth.login));
router.get("/me", verifyToken, asyncHandler(auth.me));

module.exports = router;
