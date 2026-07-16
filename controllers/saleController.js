import mongoose from "mongoose";
import Sale from "../models/Sale.js";
import Product from "../models/Product.js";

// @desc   Create a new sale (validates stock, deducts inventory atomically)
// @route  POST /api/sales
export const createSale = async (req, res) => {
  const { items, customerName } = req.body;

  if (!items || items.length === 0) {
    return res.status(400).json({ message: "Sale must include at least one item" });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    let totalAmount = 0;
    const saleItems = [];

    for (const item of items) {
      const product = await Product.findById(item.productId).session(session);

      if (!product) {
        throw new Error(`Product not found: ${item.productId}`);
      }
      if (product.stockQuantity < item.quantity) {
        throw new Error(
          `Insufficient stock for "${product.name}". Available: ${product.stockQuantity}, requested: ${item.quantity}`
        );
      }

      // Deduct stock
      product.stockQuantity -= item.quantity;
      await product.save({ session });

      const subtotal = product.price * item.quantity;
      totalAmount += subtotal;

      saleItems.push({
        product: product._id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
        subtotal,
      });
    }

    const sale = await Sale.create(
      [
        {
          items: saleItems,
          totalAmount,
          soldBy: req.user._id,
          customerName: customerName || "Walk-in",
        },
      ],
      { session }
    );

    await session.commitTransaction();
    session.endSession();

    res.status(201).json(sale[0]);
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).json({ message: error.message });
  }
};

// @desc   Get sales history (optional date range filter)
// @route  GET /api/sales?from=2026-01-01&to=2026-01-31
export const getSales = async (req, res) => {
  try {
    const { from, to } = req.query;
    const filter = {};

    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const sales = await Sale.find(filter)
      .populate("soldBy", "name email")
      .sort({ createdAt: -1 });

    res.json(sales);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc   Get sales summary (today's total, top products, etc.)
// @route  GET /api/sales/summary
export const getSalesSummary = async (req, res) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const todaySales = await Sale.find({ createdAt: { $gte: startOfToday } });
    const todayTotal = todaySales.reduce((sum, s) => sum + s.totalAmount, 0);

    const topProducts = await Sale.aggregate([
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.productName",
          totalSold: { $sum: "$items.quantity" },
          revenue: { $sum: "$items.subtotal" },
        },
      },
      { $sort: { totalSold: -1 } },
      { $limit: 5 },
    ]);

    res.json({
      todayTotalSales: todayTotal,
      todayTransactionCount: todaySales.length,
      topProducts,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
