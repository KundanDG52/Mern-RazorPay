import express from "express";

import {
  createOrder,
  verifyPayment,
} from "../controllers/paymentController.js";

const router = express.Router();

// Route: POST /api/payments/create-order
router.post("/create-order", createOrder);

// Route: POST /api/payments/verify-payment
router.post("/verify-payment", verifyPayment);

export default router;
