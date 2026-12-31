import mongoose from "mongoose";
import Cart from "../models/Cart.js";
import Product, { ON_SALE } from "../models/Product.js";
import { sellable } from "../services/inventoryService.js";

const MAX_QUANTITY_PER_ITEM = 99;

/** Products that were taken off sale come back as null, so the client leaves them out. */
const withProducts = { path: "items.product", match: ON_SALE };

const readVariantId = (raw) => {
  if (raw === undefined || raw === null || raw === "") return { variantId: null };
  return typeof raw === "string" && mongoose.isValidObjectId(raw) ? { variantId: raw } : { error: "Invalid product option" };
};
const isLine = (item, productId, variantId) =>
  item.product.toString() === productId && String(item.variant || "") === String(variantId || "");

export async function getCart(req, res) {
  const cart = await Cart.findOne({ user: req.user.id }).populate(withProducts);
  res.json(cart || { user: req.user.id, items: [] });
}

export async function addToCart(req, res) {
  const { productId, quantity = 1 } = req.body || {};
  const parsedQty = Number(quantity);

  if (
    typeof productId !== "string" ||
    !mongoose.isValidObjectId(productId) ||
    !Number.isInteger(parsedQty) ||
    parsedQty < 1 ||
    parsedQty > MAX_QUANTITY_PER_ITEM
  ) {
    return res.status(400).json({ message: `A valid productId and integer quantity (1-${MAX_QUANTITY_PER_ITEM}) are required` });
  }
  const { variantId, error } = readVariantId(req.body.variantId);
  if (error) return res.status(400).json({ message: error });

  const product = await Product.findOne({ _id: productId, ...ON_SALE }).lean();
  if (!product) return res.status(404).json({ message: "Product not found" });
  const choice = sellable(product, variantId);
  if (choice.error) return res.status(400).json({ message: choice.error });

  let cart = await Cart.findOne({ user: req.user.id });
  if (!cart) cart = new Cart({ user: req.user.id, items: [] });
  const existing = cart.items.find((item) => isLine(item, productId, variantId));
  const nextQuantity = (existing?.quantity || 0) + parsedQty;
  if (nextQuantity > MAX_QUANTITY_PER_ITEM) {
    return res.status(400).json({ message: `Maximum ${MAX_QUANTITY_PER_ITEM} units allowed per item` });
  }
  if (nextQuantity > choice.stock) {
    return res.status(409).json({ message: `Only ${choice.stock} item(s) available` });
  }
  if (existing) existing.quantity = nextQuantity;
  else cart.items.push({ product: productId, variant: variantId, quantity: parsedQty });
  await cart.save();
  await cart.populate(withProducts);
  res.status(201).json(cart);
}

export async function removeFromCart(req, res) {
  if (!mongoose.isValidObjectId(req.params.productId)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }
  const { variantId, error } = readVariantId(req.query?.variant);
  if (error) return res.status(400).json({ message: error });
  const cart = await Cart.findOne({ user: req.user.id });
  if (!cart) return res.json({ user: req.user.id, items: [] });
  cart.items = cart.items.filter((item) => !isLine(item, req.params.productId, variantId));
  await cart.save();
  await cart.populate(withProducts);
  res.json(cart);
}

export async function updateCartItem(req, res) {
  if (!mongoose.isValidObjectId(req.params.productId)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }
  const { variantId, error } = readVariantId(req.query?.variant);
  if (error) return res.status(400).json({ message: error });
  const quantity = Number(req.body?.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) return removeFromCart(req, res);
  if (quantity > MAX_QUANTITY_PER_ITEM) {
    return res.status(400).json({ message: `Maximum ${MAX_QUANTITY_PER_ITEM} units allowed per item` });
  }
  const product = await Product.findOne({ _id: req.params.productId, ...ON_SALE }).lean();
  if (!product) return res.status(404).json({ message: "Product not found" });
  const choice = sellable(product, variantId);
  if (choice.error) return res.status(400).json({ message: choice.error });
  if (quantity > choice.stock) return res.status(409).json({ message: `Only ${choice.stock} item(s) available` });
  const cart = await Cart.findOne({ user: req.user.id });
  if (!cart) return res.status(404).json({ message: "Cart not found" });
  const item = cart.items.find((entry) => isLine(entry, req.params.productId, variantId));
  if (!item) return res.status(404).json({ message: "Cart item not found" });
  item.quantity = quantity;
  await cart.save();
  await cart.populate(withProducts);
  res.json(cart);
}

export async function clearCart(req, res) {
  await Cart.findOneAndDelete({ user: req.user.id });
  res.json({ user: req.user.id, items: [] });
}
