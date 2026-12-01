import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ShoppingBag, Search, Menu, X } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useStoreData } from '../context/StoreDataContext';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const { settings, categories } = useStoreData();
  const { totalCount, setDrawerOpen } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = query.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  const showAnnouncement = settings.announcement_enabled === 'true' && settings.announcement_text;

  return (
    <header className={`site-header ${scrolled ? 'site-header--scrolled' : ''}`}>
      {showAnnouncement && (
        <div className="announcement-strip">
          <span className="announcement-dot" aria-hidden="true" />
          <span>{settings.announcement_text}</span>
        </div>
      )}

      <div className="nav-inner">
        <div className="nav-left">
          <button
            type="button"
            className="nav-icon-btn nav-mobile-trigger"
            aria-label="Open navigation menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={20} />
          </button>

          <nav className="nav-links" aria-label="Primary navigation">
            <NavLink to="/" end className="nav-link">
              HOME
            </NavLink>
            <NavLink to="/shop" className="nav-link">
              SHOP ALL
            </NavLink>
            <NavLink to="/shop?newArrival=true" className="nav-link">
              NEW ARRIVALS
            </NavLink>
            <NavLink to="/track-order" className="nav-link">
              TRACK ORDER
            </NavLink>
          </nav>
        </div>

        <Link to="/" className="nav-brand-link" aria-label="SWAG THEORY Home">
          <BrandLogo size="sm" />
        </Link>

        <div className="nav-right">
          <button
            type="button"
            className="nav-icon-btn"
            aria-label="Search catalog"
            onClick={() => setSearchOpen((s) => !s)}
          >
            <Search size={18} />
            <span className="nav-action-label">SEARCH</span>
          </button>

          <button
            type="button"
            className="nav-bag-btn"
            aria-label={`Open shopping bag (${totalCount} items)`}
            onClick={() => setDrawerOpen(true)}
          >
            <ShoppingBag size={18} />
            <span className="nav-action-label">BAG</span>
            <span className="nav-bag-count">{totalCount}</span>
          </button>
        </div>
      </div>

      {searchOpen && (
        <form className="nav-search-bar" onSubmit={handleSearchSubmit}>
          <Search size={18} className="nav-search-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="SEARCH HOODIES, CARGOS, TEES, JACKETS..."
            autoFocus
          />
          <button type="submit" className="btn btn--crimson btn--sm">
            SEARCH
          </button>
          <button
            type="button"
            className="nav-icon-btn"
            aria-label="Close search"
            onClick={() => setSearchOpen(false)}
          >
            <X size={18} />
          </button>
        </form>
      )}

      {mobileOpen && (
        <div className="mobile-drawer-backdrop" onClick={() => setMobileOpen(false)}>
          <div className="mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-drawer__head">
              <BrandLogo size="sm" />
              <button
                type="button"
                className="nav-icon-btn"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
              >
                <X size={22} />
              </button>
            </div>

            <form className="mobile-search-form" onSubmit={handleSearchSubmit}>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search pieces..."
              />
              <button type="submit" aria-label="Submit search">
                <Search size={16} />
              </button>
            </form>

            <div className="mobile-nav-list">
              <Link to="/" onClick={() => setMobileOpen(false)}>
                HOME
              </Link>
              <Link to="/shop" onClick={() => setMobileOpen(false)}>
                SHOP ALL PIECES
              </Link>
              <Link to="/shop?featured=true" onClick={() => setMobileOpen(false)}>
                FEATURED EDIT
              </Link>
              <Link to="/shop?newArrival=true" onClick={() => setMobileOpen(false)}>
                NEW ARRIVALS
              </Link>
              <Link to="/track-order" onClick={() => setMobileOpen(false)}>
                TRACK ORDER
              </Link>
            </div>

            {categories.length > 0 && (
              <div className="mobile-cats">
                <span className="mobile-cats__title">CATEGORIES</span>
                <div className="mobile-cats__grid">
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/shop?category=${cat.slug}`}
                      onClick={() => setMobileOpen(false)}
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
