import mongoose from "mongoose";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";

const MAX_QUANTITY_PER_ITEM = 99;

export async function getCart(req, res) {
  const cart = await Cart.findOne({ user: req.user.id }).populate("items.product");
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

  const product = await Product.findById(productId);
  if (!product) return res.status(404).json({ message: "Product not found" });

  let cart = await Cart.findOne({ user: req.user.id });
  if (!cart) cart = new Cart({ user: req.user.id, items: [] });
  const existing = cart.items.find((item) => item.product.toString() === productId);
  const nextQuantity = (existing?.quantity || 0) + parsedQty;
  if (nextQuantity > MAX_QUANTITY_PER_ITEM) {
    return res.status(400).json({ message: `Maximum ${MAX_QUANTITY_PER_ITEM} units allowed per item` });
  }
  if (nextQuantity > product.stock) {
    return res.status(409).json({ message: `Only ${product.stock} item(s) available` });
  }
  if (existing) existing.quantity = nextQuantity;
  else cart.items.push({ product: productId, quantity: parsedQty });
  await cart.save();
  await cart.populate("items.product");
  res.status(201).json(cart);
}

export async function removeFromCart(req, res) {
  if (!mongoose.isValidObjectId(req.params.productId)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }
  const cart = await Cart.findOne({ user: req.user.id });
  if (!cart) return res.json({ user: req.user.id, items: [] });
  cart.items = cart.items.filter((item) => item.product.toString() !== req.params.productId);
  await cart.save();
  await cart.populate("items.product");
  res.json(cart);
}

export async function updateCartItem(req, res) {
  if (!mongoose.isValidObjectId(req.params.productId)) {
    return res.status(400).json({ message: "Invalid product identifier" });
  }
  const quantity = Number(req.body?.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) return removeFromCart(req, res);
  if (quantity > MAX_QUANTITY_PER_ITEM) {
    return res.status(400).json({ message: `Maximum ${MAX_QUANTITY_PER_ITEM} units allowed per item` });
  }
  const product = await Product.findById(req.params.productId);
  if (!product) return res.status(404).json({ message: "Product not found" });
  if (quantity > product.stock) return res.status(409).json({ message: `Only ${product.stock} item(s) available` });
  const cart = await Cart.findOne({ user: req.user.id });
  if (!cart) return res.status(404).json({ message: "Cart not found" });
  const item = cart.items.find((entry) => entry.product.toString() === req.params.productId);
  if (!item) return res.status(404).json({ message: "Cart item not found" });
  item.quantity = quantity;
  await cart.save();
  await cart.populate("items.product");
  res.json(cart);
}

export async function clearCart(req, res) {
  await Cart.findOneAndDelete({ user: req.user.id });
  res.json({ user: req.user.id, items: [] });
}
