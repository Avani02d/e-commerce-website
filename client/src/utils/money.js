/** "₹699", or "₹629.10" when there are paise: never one decimal, never more than two. */
export function rupees(value) {
  const amount = Math.round(Number(value || 0) * 100) / 100;
  const digits = Number.isInteger(amount) ? 0 : 2;
  return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}
