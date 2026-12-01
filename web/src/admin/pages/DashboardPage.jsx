import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { adminApi } from '../../shared/api';
import { formatNaira, formatDateTime } from '../../shared/format';

export default function DashboardPage({ onStatsRefresh }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .getOverview()
      .then((res) => {
        setData(res);
        onStatsRefresh?.(res.stats);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [onStatsRefresh]);

  if (loading) return <div className="admin-loading">Loading studio overview...</div>;
  if (error) return <div className="admin-alert admin-alert--error">{error}</div>;

  const s = data.stats;

  const metricCards = [
    { label: 'TOTAL ORDERS', value: s.totalOrders },
    { label: 'PENDING PAYMENT PROOF', value: s.pendingPaymentVerification, tone: 'crimson' },
    { label: 'PENDING ORDERS', value: s.pendingOrders },
    { label: 'PAID ORDERS', value: s.paidOrders },
    { label: 'PROCESSING', value: s.processingOrders },
    { label: 'SHIPPED', value: s.shippedOrders },
    { label: 'DELIVERED', value: s.deliveredOrders },
    { label: 'CANCELLED', value: s.cancelledOrders },
    { label: 'CONFIRMED REVENUE', value: formatNaira(s.confirmedRevenue), tone: 'green' },
    { label: 'CATALOG PRODUCTS', value: s.totalProducts },
    { label: 'LOW STOCK (≤ 5)', value: s.lowStockCount, tone: s.lowStockCount > 0 ? 'amber' : '' },
    { label: 'SOLD OUT', value: s.soldOutCount, tone: s.soldOutCount > 0 ? 'crimson' : '' },
  ];

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <span className="admin-mono-tag">REAL-TIME STORE TELEMETRY</span>
          <h1>STUDIO OVERVIEW</h1>
        </div>
        <div className="admin-head-actions">
          <Link to="/orders" className="admin-btn admin-btn--crimson">
            REVIEW ORDERS <ArrowUpRight size={15} />
          </Link>
          <Link to="/products" className="admin-btn admin-btn--outline">
            MANAGE PRODUCTS
          </Link>
        </div>
      </div>

      <div className="admin-metrics-grid">
        {metricCards.map((m) => (
          <div className={`metric-card ${m.tone ? `metric-card--${m.tone}` : ''}`} key={m.label}>
            <span>{m.label}</span>
            <strong>{m.value}</strong>
          </div>
        ))}
      </div>

      <div className="admin-two-col">
        <section className="admin-panel">
          <div className="admin-panel__head">
            <h2>RECENT ORDERS</h2>
            <Link to="/orders" className="admin-text-link">
              VIEW ALL
            </Link>
          </div>

          {data.recentOrders.length === 0 ? (
            <p className="admin-empty-text">No customer orders placed yet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ORDER #</th>
                    <th>CUSTOMER</th>
                    <th>TOTAL</th>
                    <th>PAYMENT</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="mono">{o.order_number}</td>
                      <td>
                        <div>{o.customer_name}</div>
                        <small>{formatDateTime(o.created_at)}</small>
                      </td>
                      <td className="mono">{formatNaira(o.total)}</td>
                      <td>
                        <span className={`pill pill--${o.payment_status.toLowerCase().replace(/\s+/g, '-')}`}>
                          {o.payment_status}
                        </span>
                      </td>
                      <td>
                        <span className={`pill pill--${o.order_status.toLowerCase()}`}>
                          {o.order_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-panel">
          <div className="admin-panel__head">
            <h2>INVENTORY ALERTS</h2>
            <Link to="/products" className="admin-text-link">
              UPDATE STOCK
            </Link>
          </div>

          {data.lowStockProducts.length === 0 && data.soldOutProducts.length === 0 ? (
            <div className="admin-ok-box">
              <CheckCircle2 size={18} />
              <span>All active garments have healthy stock levels.</span>
            </div>
          ) : (
            <div className="alert-list">
              {data.soldOutProducts.map((p) => (
                <div className="alert-row alert-row--crimson" key={`so-${p.id}`}>
                  <AlertTriangle size={16} />
                  <div>
                    <strong>{p.name}</strong>
                    <span>SOLD OUT — 0 UNITS REMAINING</span>
                  </div>
                </div>
              ))}
              {data.lowStockProducts.map((p) => (
                <div className="alert-row alert-row--amber" key={`ls-${p.id}`}>
                  <Clock size={16} />
                  <div>
                    <strong>{p.name}</strong>
                    <span>LOW STOCK — {p.stock} UNITS LEFT</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
