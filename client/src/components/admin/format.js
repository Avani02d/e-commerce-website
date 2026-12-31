export const rupees = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const paise = (value) => rupees(Number(value || 0) / 100);
export const count = (value) => Number(value || 0).toLocaleString("en-IN");
export const plural = (n, one, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const dateTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
export const asDate = (value) => (value ? date.format(new Date(value)) : "Never");
export const asDateTime = (value) => (value ? dateTime.format(new Date(value)) : "Never");
const utcDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** For days that start and end at midnight UTC, such as the first and last day of a coupon. */
export const asUtcDate = (value) => (value ? utcDate.format(new Date(value)) : "Never");
/** "2026-01-31", a whole UTC day, as "31 Jan". */
export const asDay = (value) => day.format(new Date(`${value}T00:00:00Z`));

export const orderRef = (id) => `#${String(id).slice(-8)}`;

const LABELS = {
  refund_pending: "Refund pending", razorpay_test: "Razorpay test", cod: "Cash on delivery", mock: "Mock payment", ok: "In stock", low: "Low stock", out: "Out of stock",
  user: "Customer", admin: "Administrator", published: "Published", active: "Active", initial: "First count", edit: "Product edit", order: "Order", cancellation: "Order cancelled"
};
export const label = (value) => LABELS[value] || String(value || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
