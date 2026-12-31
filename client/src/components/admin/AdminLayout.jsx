import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  IconBell, IconChart, IconChevronLeft, IconChevronRight, IconClock, IconGrid, IconLayers, IconPackage, IconStar, IconTag, IconTruck, IconUser
} from "../common/Icons.jsx";
import { AdminContext, useAdminApi } from "./adminHooks.js";
import { Dialog, Loading } from "./ui.jsx";
import "../../styles/admin.css";

const GROUPS = [
  ["Overview", [["/admin", "Dashboard", IconGrid], ["/admin/analytics", "Analytics", IconChart]]],
  ["Shop", [
    ["/admin/orders", "Orders", IconTruck, "orders"], ["/admin/catalog", "Catalog", IconPackage], ["/admin/inventory", "Inventory", IconLayers, "inventory"],
    ["/admin/coupons", "Coupons", IconTag]
  ]],
  ["People", [["/admin/customers", "Customers", IconUser], ["/admin/reviews", "Reviews", IconStar, "reviews"]]],
  ["System", [["/admin/notifications", "Notifications", IconBell], ["/admin/activity", "Activity log", IconClock]]]
];
const WAITING_FOR = { orders: "to handle", inventory: "low or out of stock", reviews: "to check" };

function readCollapsed() {
  try {
    return localStorage.getItem("shopwise-admin-nav") === "collapsed";
  } catch {
    return false;
  }
}

function Sidebar({ todo }) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const nav = useRef(null);
  const { pathname } = useLocation();

  // On phones the links are one scrolling row: keep the current page's link in sight.
  useEffect(() => {
    const link = nav.current?.querySelector(".active");
    const row = nav.current;
    if (link && row.scrollWidth > row.clientWidth) row.scrollLeft = link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2;
  }, [pathname]);

  function toggle() {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem("shopwise-admin-nav", collapsed ? "open" : "collapsed");
    } catch {
      // Without storage the choice lasts until the next visit.
    }
  }

  return (
    <aside className={`admin-sidebar ${collapsed ? "collapsed" : ""}`}>
      <nav ref={nav} className="admin-sidebar-nav" aria-label="Admin navigation">
        {GROUPS.map(([group, links]) => (
          <div key={group} role="group" aria-label={group}>
            <span className="admin-nav-group" aria-hidden="true">{group}</span>
            {links.map(([to, name, Icon, key]) => (
              <NavLink key={to} to={to} end={to === "/admin"} className={({ isActive }) => `admin-nav-item ${isActive ? "active" : ""}`} title={collapsed ? name : undefined}>
                <Icon size={17} />
                <span className="admin-nav-name">{name}</span>
                {todo[key] > 0 && <span className="admin-nav-count">{todo[key] > 99 ? "99+" : todo[key]}<span className="sr-only"> {WAITING_FOR[key]}</span></span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <button type="button" className="admin-collapse" onClick={toggle} aria-label={collapsed ? "Expand admin sidebar" : "Collapse admin sidebar"} aria-expanded={!collapsed}>
        {collapsed ? <IconChevronRight size={16} /> : <><IconChevronLeft size={16} /> Collapse</>}
      </button>
    </aside>
  );
}

/** Asks before something that cannot be undone. Resolves to true only for the confirming button. */
function useConfirmDialog() {
  const [request, setRequest] = useState(null);
  const [shown, setShown] = useState({});
  const confirm = useCallback((options) => new Promise((resolve) => {
    setShown(options);
    setRequest({ resolve });
  }), []);
  const answer = (value) => {
    request?.resolve(value);
    setRequest(null);
  };
  const dialog = (
    <Dialog open={Boolean(request)} title={shown.title} onClose={() => answer(false)}>
      {shown.body && <p>{shown.body}</p>}
      <div className="admin-dialog-actions">
        <button type="button" className="button-secondary" onClick={() => answer(false)}>Cancel</button>
        <button type="button" className={`button ${shown.danger ? "is-danger" : ""}`} onClick={() => answer(true)}>{shown.action || "Continue"}</button>
      </div>
    </Dialog>
  );
  return { confirm, dialog };
}

function AdminArea() {
  const api = useAdminApi();
  const { pathname } = useLocation();
  const [todo, setTodo] = useState({});
  const { confirm, dialog } = useConfirmDialog();
  // The numbers are a convenience: if they cannot be loaded, the links work without them.
  const refreshTodo = useCallback(() => api.get("/admin/todo").then(setTodo).catch(() => {}), [api]);
  useEffect(() => { refreshTodo(); }, [refreshTodo, pathname]);
  const area = useMemo(() => ({ confirm, refreshTodo, todo }), [confirm, refreshTodo, todo]);
  return (
    <AdminContext.Provider value={area}>
      <div className="admin-shell">
        <Sidebar todo={todo} />
        <main className="page admin-page">
          <Suspense fallback={<Loading />}><Outlet /></Suspense>
        </main>
      </div>
      {dialog}
    </AdminContext.Provider>
  );
}

export default function AdminLayout() {
  const { session, checking } = useAuth();
  if (checking && session) return <main className="page"><Loading label="Checking your access" /></main>;
  if (session?.user?.role !== "admin") {
    return (
      <main className="page empty">
        <h1>Admin access required.</h1>
        <p>{session ? "Your account is not an administrator." : "Sign in with an administrator account to continue."}</p>
        <Link className="button" to={session ? "/" : "/account"}>{session ? "Back home" : "Sign in"}</Link>
      </main>
    );
  }
  return <AdminArea />;
}
