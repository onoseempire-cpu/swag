import React from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';
import { useStoreData } from '../context/StoreDataContext';

export default function Footer({ onReplayIntro }) {
  const { settings, categories } = useStoreData();

  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div className="footer-brand">
          <BrandLogo size="lg" showTag />
          <p className="footer-slogan">{settings.hero_slogan || 'WHERE STYLE MEETS ATTITUDE.'}</p>
          <p className="footer-desc">
            Architectural Nigerian streetwear house crafting heavyweight garments, tailored utility silhouettes, and limited numbered drops.
          </p>
          {onReplayIntro && (
            <button type="button" className="footer-replay-btn" onClick={onReplayIntro}>
              REPLAY BRAND OPENING
            </button>
          )}
        </div>

        <div className="footer-col">
          <h4>NAVIGATION</h4>
          <Link to="/">Home</Link>
          <Link to="/shop">Shop All</Link>
          <Link to="/shop?featured=true">Featured Edit</Link>
          <Link to="/shop?newArrival=true">New Arrivals</Link>
          <Link to="/track-order">Track Order</Link>
        </div>

        <div className="footer-col">
          <h4>CATEGORIES</h4>
          {categories.slice(0, 6).map((c) => (
            <Link key={c.id} to={`/shop?category=${c.slug}`}>
              {c.name}
            </Link>
          ))}
        </div>

        <div className="footer-col">
          <h4>CLIENT CARE & POLICIES</h4>
          <Link to="/policies#shipping">Shipping & Delivery</Link>
          <Link to="/policies#returns">Returns & Exchanges</Link>
          <Link to="/policies#privacy">Privacy Policy</Link>
          <Link to="/policies#payment">Bank Transfer Verification</Link>
        </div>

        <div className="footer-col">
          <h4>CONTACT & STUDIO</h4>
          {settings.contact_address && <span>{settings.contact_address}</span>}
          {settings.contact_phone && (
            <a href={`tel:${settings.contact_phone}`}>{settings.contact_phone}</a>
          )}
          {settings.contact_email && (
            <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a>
          )}
          <div className="footer-socials">
            {settings.social_instagram && (
              <a href={settings.social_instagram} target="_blank" rel="noreferrer">
                IG
              </a>
            )}
            {settings.social_tiktok && (
              <a href={settings.social_tiktok} target="_blank" rel="noreferrer">
                TT
              </a>
            )}
            {settings.social_x && (
              <a href={settings.social_x} target="_blank" rel="noreferrer">
                X
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} SWAG THEORY. ALL RIGHTS RESERVED.</span>
        <span>DESIGNED FOR PRESENCE // LAGOS — NIGERIA</span>
      </div>
    </footer>
  );
}
