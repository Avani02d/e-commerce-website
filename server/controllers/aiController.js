import mongoose from "mongoose";
import OpenAI from "openai";
import Product from "../models/Product.js";
import { demoProducts } from "./productController.js";

const MAX_MESSAGE_LENGTH = 1000;

async function getCatalogSnapshot() {
  try {
    if (mongoose.connection.readyState === 1) {
      const products = await Product.find()
        .select("name category price stock description")
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();
      if (products.length) return products;
    }
  } catch {
    // Fall back to demo catalog snapshot cleanly.
  }
  return demoProducts;
}

function buildDemoReply(message, catalog) {
  const lower = message.toLowerCase();
  const matches = catalog.filter(
    (product) =>
      lower.includes(product.category.toLowerCase()) ||
      lower.includes(product.name.toLowerCase().split(" ")[0]) ||
      product.name.toLowerCase().includes(lower)
  );

  if (matches.length) {
    const summary = matches
      .slice(0, 3)
      .map((item) => `${item.name} (₹${item.price.toLocaleString("en-IN")}, ${item.stock > 0 ? `${item.stock} in stock` : "out of stock"})`)
      .join(", ");
    return `Here’s what I found in our catalog: ${summary}. (Demo mode — add OPENAI_API_KEY for full conversational recommendations.)`;
  }

  const featured = catalog
    .slice(0, 3)
    .map((item) => `${item.name} (${item.category}, ₹${item.price.toLocaleString("en-IN")})`)
    .join(" · ");
  return `I’m in demo mode right now. Available highlights: ${featured}. Try asking about a category or product name, or add OPENAI_API_KEY for full AI responses.`;
}

export async function askAI(req, res) {
  const rawMessage = req.body?.message;
  if (typeof rawMessage !== "string") {
    return res.status(400).json({ message: "Message must be a non-empty string" });
  }
  const message = rawMessage.trim();
  if (!message) {
    return res.status(400).json({ message: "Message is required" });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({ message: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer` });
  }

  const catalog = await getCatalogSnapshot();

  if (!process.env.OPENAI_API_KEY) {
    return res.json({ reply: buildDemoReply(message, catalog), mode: "demo" });
  }

  const catalogText = catalog
    .map((item) => `- ${item.name} | Category: ${item.category} | Price: INR ${item.price} | Stock: ${item.stock}`)
    .join("\n");

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 15000 });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      instructions:
        "You are Shopwise+, a concise and friendly e-commerce shopping assistant. Recommend only from the provided catalog facts. Never invent stock, prices, discounts, or order details. You cannot modify orders, accounts, or catalog items.",
      input: `Current catalog (public product data only):\n${catalogText}\n\nCustomer question:\n${message}`
    });
    const reply = response.output_text?.trim() || buildDemoReply(message, catalog);
    res.json({ reply, mode: "live" });
  } catch (error) {
    console.error("[ai] Request failed:", error?.message || "unknown error");
    res.status(502).json({ message: "The AI assistant is temporarily unavailable" });
  }
}
