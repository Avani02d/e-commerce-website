import { useToast } from "../../context/ToastContext.jsx";
import { useAdminApi, useAdminArea } from "./adminHooks.js";
import { label, orderRef } from "./format.js";

/** Moves an order on. Cancelling is confirmed first, because it cannot be undone. Resolves to the new order or null. */
export function useOrderStep() {
  const api = useAdminApi();
  const toast = useToast();
  const { confirm, todo } = useAdminArea();
  return async function changeStep(order, status) {
    if (status === order.status) return null;
    if (status === "cancelled" && !(await confirm({
      title: `Cancel order ${orderRef(order._id)}?`, danger: true, action: "Cancel order",
      body: `The items go back into stock${todo.emailsSent ? " and the customer gets an email" : ""}. This cannot be undone.${order.paymentStatus === "paid" ? " The payment then has to be refunded." : ""}`
    }))) return null;
    try {
      const next = await api.send("PATCH", `/orders/admin/${order._id}/status`, { status });
      toast.success(`Order ${orderRef(order._id)}: ${label(status).toLowerCase()}`);
      return next;
    } catch (error) {
      toast.error(error.message);
      return null;
    }
  };
}
