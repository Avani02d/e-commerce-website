import adminRoutes from "../../routes/adminRoutes.js";
import analyticsRoutes from "../../routes/analyticsRoutes.js";
import couponRoutes from "../../routes/couponRoutes.js";
import notificationRoutes from "../../routes/notificationRoutes.js";
import orderRoutes from "../../routes/orderRoutes.js";
import productRoutes from "../../routes/productRoutes.js";
import reviewRoutes from "../../routes/reviewRoutes.js";
import uploadRoutes from "../../routes/uploadRoutes.js";
import { adminOnly } from "../../middleware/adminMiddleware.js";

const WHOLE = [["/admin/analytics", analyticsRoutes], ["/admin/notifications", notificationRoutes], ["/admin", adminRoutes], ["/uploads", uploadRoutes]];
const MIXED = [["/coupons", couponRoutes], ["/orders", orderRoutes], ["/products", productRoutes], ["/reviews", reviewRoutes]];
const ID = "64b000000000000000000000";

const routesOf = ([base, router]) => router.stack.filter((layer) => layer.route).flatMap(({ route }) =>
  Object.keys(route.methods).map((method) => ({
    method: method.toUpperCase(),
    path: base + (route.path === "/" ? "" : route.path.replace(/:\w+/g, ID)),
    guarded: route.stack.some((layer) => layer.handle === adminOnly)
  })));

/** Every administrator route, read from the routers, so that a new one cannot be forgotten. The ids belong to nothing. */
export function adminRouteList() {
  const mixed = MIXED.flatMap(routesOf);
  const open = mixed.filter((r) => !r.guarded && /\/admin(\/|$)/.test(r.path));
  if (open.length) throw new Error(`Without an administrator check: ${open.map((r) => `${r.method} ${r.path}`).join(", ")}`);
  return [...WHOLE.flatMap(routesOf), ...mixed.filter((r) => r.guarded)].map(({ method, path }) => [method, path]);
}
