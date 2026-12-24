import mongoose from "mongoose";
import Order from "../models/Order.js";
import { buildOrderPdfBuffer } from "../services/invoiceService.js";

export async function downloadOrderPdf(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid order identifier" });
  }

  // Allow owner OR verified admin (adminOnly re-check already verified for admin routes; check here cleanly).
  const order = await Order.findById(id).lean();
  if (!order) {
    return res.status(404).json({ message: "Order not found" });
  }

  const isOwner = order.user.toString() === req.user.id;
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) {
    return res.status(404).json({ message: "Order not found" });
  }

  const pdfBuffer = await buildOrderPdfBuffer(order);
  const ref = order._id.toString().slice(-8).toLowerCase();

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="shopwise-order-${ref}.pdf"`);
  res.setHeader("Cache-Control", "no-store");
  res.send(pdfBuffer);
}
