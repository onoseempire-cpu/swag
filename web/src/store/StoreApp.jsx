import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { StoreDataProvider } from './context/StoreDataContext';
import { CartProvider, useCart } from './context/CartContext';
import OpeningIntro from './components/OpeningIntro';
import Navbar from './components/Navbar';
import CartDrawer from './components/CartDrawer';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import ProductDetailPage from './pages/ProductDetailPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderLookupPage from './pages/OrderLookupPage';
import PolicyPage from './pages/PolicyPage';

const INTRO_SESSION_KEY = 'st_intro_seen_v1';

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);
  return null;
}

function ToastBanner() {
  const { toast } = useCart();
  if (!toast) return null;
  return (
    <div className={`store-toast store-toast--${toast.tone}`} role="status">
      <span className="store-toast__dot" />
      <span>{toast.text}</span>
    </div>
  );
}

function StoreShell() {
  const location = useLocation();
  const isHome = location.pathname === '/';

  const [introActive, setIntroActive] = useState(() => {
    if (typeof window === 'undefined') return false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return false;
    const seen = sessionStorage.getItem(INTRO_SESSION_KEY) === '1';
    return window.location.pathname === '/' && !seen;
  });

  const [heroReady, setHeroReady] = useState(() => !introActive);
  const [fastReveal, setFastReveal] = useState(() => {
    if (typeof window === 'undefined') return true;
    return sessionStorage.getItem(INTRO_SESSION_KEY) === '1';
  });

  const handleIntroComplete = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setIntroActive(false);
    // Trigger staircase hero reveal cleanly right as curtain lifts
    requestAnimationFrame(() => {
      setHeroReady(true);
    });
  }, []);

  const handleReplayIntro = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setHeroReady(false);
    setFastReveal(false);
    setIntroActive(true);
  }, []);

  useEffect(() => {
    if (!isHome && introActive) {
      setIntroActive(false);
      setHeroReady(true);
    }
  }, [isHome, introActive]);

  return (
    <div className="store-shell">
      <ScrollToTop />
      <OpeningIntro active={introActive} onComplete={handleIntroComplete} />
      <Navbar />
      <CartDrawer />
      <ToastBanner />

      <main className="store-main">
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                heroReady={heroReady}
                fastReveal={fastReveal}
                onReplayIntro={handleReplayIntro}
              />
            }
          />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/product/:slug" element={<ProductDetailPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/track-order" element={<OrderLookupPage />} />
          <Route path="/policies" element={<PolicyPage />} />
          <Route
            path="*"
            element={
              <HomePage
                heroReady={heroReady}
                fastReveal={fastReveal}
                onReplayIntro={handleReplayIntro}
              />
            }
          />
        </Routes>
      </main>

      <Footer onReplayIntro={isHome ? handleReplayIntro : null} />
    </div>
  );
}

export default function StoreApp() {
  return (
    <BrowserRouter>
      <StoreDataProvider>
        <CartProvider>
          <StoreShell />
        </CartProvider>
      </StoreDataProvider>
    </BrowserRouter>
  );
}
