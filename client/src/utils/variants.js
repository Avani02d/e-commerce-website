const inr = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

export const hasOptions = (product) => Boolean(product?.variants?.length);

/** "From ₹2,900" when options differ in price. The product's own price is always the lowest. */
export function priceLabel(product) {
  const differs = hasOptions(product) && product.variants.some((v) => v.price !== product.price);
  return `${differs ? "From " : ""}${inr(product.price)}`;
}

/** The option to show first: one that can be bought, if there is any. */
export const firstOption = (product) =>
  hasOptions(product) ? product.variants.find((v) => v.stock > 0) || product.variants[0] : null;

export const lineName = (item) => (item.variantName ? `${item.name} (${item.variantName})` : item.name);

/** A product, or one of its options, as a line in the cart. Two options of one product are two lines. */
export function cartLine(product, variant = null, quantity = 1) {
  const productId = String(product.productId || product.id || product._id);
  const { variants, attributes, specRows, specs, features, description, ...shown } = product;
  return {
    ...shown,
    id: variant ? `${productId}:${variant._id}` : productId,
    productId,
    variantId: variant ? String(variant._id) : null,
    variantName: variant?.name || "",
    price: variant ? variant.price : product.price,
    stock: variant ? variant.stock : product.stock,
    quantity
  };
}

/** What the server needs to know about a line. Carts saved before options existed only have an id. */
export const orderLine = (item) => ({
  product: String(item.productId || item.id),
  ...(item.variantId ? { variant: item.variantId } : {}),
  quantity: item.quantity
});
