/** Where an order can go from each status. Delivered and cancelled orders are finished. */
export const ORDER_STEPS = {
  pending: ["paid", "shipped", "delivered", "cancelled"],
  paid: ["shipped", "delivered", "cancelled"],
  shipped: ["delivered", "cancelled"],
  delivered: [],
  cancelled: []
};

/** An online order that nobody has paid for can only be cancelled; payment confirmation moves it on. */
export function nextStatuses(order) {
  const awaitingPayment = order.paymentMethod !== "cod" && order.status === "pending" && order.paymentStatus !== "paid";
  return awaitingPayment ? ["cancelled"] : ORDER_STEPS[order.status] || [];
}
