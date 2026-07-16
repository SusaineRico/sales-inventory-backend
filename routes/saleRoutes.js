import express from "express";
import {
  createSale,
  getSales,
  getSalesSummary,
} from "../controllers/saleController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/summary", protect, getSalesSummary);
router.route("/").post(protect, createSale).get(protect, getSales);

export default router;
