import { useState } from "react";
import { NavLink } from "react-router-dom";
import { IconBell, IconChart, IconChevronLeft, IconChevronRight, IconPackage, IconSliders, IconStar, IconTag } from "../common/Icons.jsx";

const ADMIN_LINKS = [
  { to: "/admin/analytics", label: "Analytics", icon: IconChart },
  { to: "/admin/catalog", label: "Catalog", icon: IconPackage },
  { to: "/admin/orders", label: "Orders", icon: IconSliders },
  { to: "/admin/coupons", label: "Coupons", icon: IconTag },
  { to: "/admin/reviews", label: "Reviews", icon: IconStar },
  { to: "/admin/notifications", label: "Notifications", icon: IconBell }
];

export default function AdminSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <aside className={`admin-sidebar ${collapsed ? "collapsed" : ""}`}>
      <div className="admin-sidebar-head">
        {!collapsed && <span className="eyebrow" style={{ margin: 0 }}>Admin Suite</span>}
        <button
          type="button"
          className="icon-btn"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Expand admin sidebar" : "Collapse admin sidebar"}
        >
          {collapsed ? <IconChevronRight size={16} /> : <IconChevronLeft size={16} />}
        </button>
      </div>
      <nav className="admin-sidebar-nav" aria-label="Admin navigation">
        {ADMIN_LINKS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `admin-nav-item ${isActive ? "active" : ""}`}
            title={collapsed ? label : undefined}
          >
            <Icon size={17} />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
