import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Layers,
  Clock,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';

export default function AdminLayout({ children, pendingPayments = 0, onLogout }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/orders', label: 'Orders & Payments', icon: ShoppingBag, badge: pendingPayments },
    { to: '/products', label: 'Products & Pricing', icon: Package },
    { to: '/collections', label: 'Categories & Collections', icon: Layers },
    { to: '/coming-soon', label: 'Coming Soon', icon: Clock },
    { to: '/settings', label: 'Website & Security', icon: Settings },
  ];

  const closeMobile = () => setMobileOpen(false);

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${mobileOpen ? 'is-open' : ''}`}>
        <div className="admin-sidebar__head">
          <div>
            <div className="admin-brand-mini">
              <span>SWAG</span>
              <span className="admin-slash" />
              <span>THEORY</span>
            </div>
            <span className="admin-mono-sub">OPS CONSOLE</span>
          </div>
          <button
            type="button"
            className="admin-icon-btn admin-mobile-only"
            onClick={closeMobile}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="admin-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={closeMobile}
                className={({ isActive }) => `admin-nav__link ${isActive ? 'is-active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
                {item.badge > 0 && <span className="admin-nav__badge">{item.badge}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="admin-sidebar__foot">
          <button type="button" className="admin-logout-btn" onClick={onLogout}>
            <LogOut size={16} /> SIGN OUT
          </button>
        </div>
      </aside>

      {mobileOpen && <div className="admin-backdrop" onClick={closeMobile} />}

      <div className="admin-content-wrap">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-icon-btn admin-mobile-only"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>
          <span className="admin-topbar__label">SWAG THEORY // PRIVATE OPERATIONS</span>
          <span className="admin-topbar__status">LIVE SYNC</span>
        </header>

        <main className="admin-main">{children}</main>
      </div>
    </div>
  );
}
