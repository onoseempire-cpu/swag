import React, { useEffect, useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { adminApi, getAdminToken, setAdminToken } from '../shared/api';
import AdminLogin from './components/AdminLogin';
import AdminLayout from './components/AdminLayout';
import DashboardPage from './pages/DashboardPage';
import OrdersPage from './pages/OrdersPage';
import ProductsPage from './pages/ProductsPage';
import CategoriesCollectionsPage from './pages/CategoriesCollectionsPage';
import ComingSoonPage from './pages/ComingSoonPage';
import SettingsPage from './pages/SettingsPage';

function detectAdminBasename() {
  if (typeof window === 'undefined') return '/';
  if (window.location.pathname.startsWith('/vault')) return '/vault';
  if (window.location.pathname.startsWith('/admin.html')) return '/admin.html';
  return '/';
}

export default function AdminApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [pendingPayments, setPendingPayments] = useState(0);

  const refreshOverviewCounts = useCallback(async () => {
    try {
      const res = await adminApi.getOverview();
      setPendingPayments(res.stats?.pendingPaymentVerification || 0);
    } catch {
      // ignore if token expired
    }
  }, []);

  const verifySession = useCallback(async () => {
    const token = getAdminToken();
    if (!token) {
      setAuthenticated(false);
      setAuthChecked(true);
      return;
    }
    try {
      await adminApi.verify();
      setAuthenticated(true);
      refreshOverviewCounts();
    } catch {
      setAdminToken('');
      setAuthenticated(false);
    } finally {
      setAuthChecked(true);
    }
  }, [refreshOverviewCounts]);

  useEffect(() => {
    verifySession();
  }, [verifySession]);

  const handleLogout = () => {
    setAdminToken('');
    setAuthenticated(false);
  };

  if (!authChecked) {
    return <div className="admin-boot">INITIALIZING STUDIO CONSOLE...</div>;
  }

  if (!authenticated) {
    return (
      <AdminLogin
        onAuthenticated={() => {
          setAuthenticated(true);
          refreshOverviewCounts();
        }}
      />
    );
  }

  return (
    <BrowserRouter basename={detectAdminBasename()}>
      <AdminLayout pendingPayments={pendingPayments} onLogout={handleLogout}>
        <Routes>
          <Route
            path="/"
            element={
              <DashboardPage
                onStatsRefresh={(stats) =>
                  setPendingPayments(stats?.pendingPaymentVerification || 0)
                }
              />
            }
          />
          <Route
            path="/orders"
            element={<OrdersPage onRefreshOverview={refreshOverviewCounts} />}
          />
          <Route
            path="/products"
            element={<ProductsPage onRefreshOverview={refreshOverviewCounts} />}
          />
          <Route path="/collections" element={<CategoriesCollectionsPage />} />
          <Route path="/coming-soon" element={<ComingSoonPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AdminLayout>
    </BrowserRouter>
  );
}
