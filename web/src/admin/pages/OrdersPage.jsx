import React, { useEffect, useState, useCallback } from 'react';
import { Search, Eye, CheckCircle2, XCircle, X, ExternalLink } from 'lucide-react';
import { adminApi, resolveMediaUrl } from '../../shared/api';
import { formatNaira, formatDateTime } from '../../shared/format';

const ORDER_STATUSES = ['Pending', 'Paid', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

export default function OrdersPage({ onRefreshOverview }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getOrders({
        search,
        status: statusFilter,
        paymentStatus: paymentFilter,
      });
      setOrders(res.orders || []);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, paymentFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openOrder = (order) => {
    setSelectedOrder(order);
    setNotesDraft(order.admin_notes || '');
    setFeedback('');
  };

  const applyUpdate = async (payload, msg) => {
    if (!selectedOrder) return;
    setSaving(true);
    setFeedback('');
    try {
      const res = await adminApi.updateOrder(selectedOrder.id, {
        ...payload,
        admin_notes: notesDraft,
      });
      setSelectedOrder(res.order);
      setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      setFeedback(msg || 'Order updated.');
      onRefreshOverview?.();
    } catch (err) {
      setFeedback(err.message || 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <span className="admin-mono-tag">MANUAL PAYMENT VERIFICATION & DISPATCH</span>
          <h1>ORDERS & PAYMENTS</h1>
        </div>
      </div>

      <div className="admin-filters-bar">
        <div className="admin-search-wrap">
          <Search size={16} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, phone, city..."
          />
        </div>

        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Order Statuses</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
          <option value="">All Payment States</option>
          <option value="Pending Verification">Pending Verification</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      {loading ? (
        <div className="admin-loading">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="admin-empty-box">No orders match your current filters.</div>
      ) : (
        <div className="admin-panel">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ORDER #</th>
                  <th>CUSTOMER</th>
                  <th>DESTINATION</th>
                  <th>ITEMS</th>
                  <th>TOTAL</th>
                  <th>PAYMENT</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="mono">
                      <strong>{o.order_number}</strong>
                      <small>{formatDateTime(o.created_at)}</small>
                    </td>
                    <td>
                      <div>{o.customer_name}</div>
                      <small className="mono">{o.phone}</small>
                    </td>
                    <td>
                      {o.city}, {o.state}
                    </td>
                    <td className="mono">{o.items?.reduce((s, i) => s + i.quantity, 0)} pcs</td>
                    <td className="mono">
                      <strong>{formatNaira(o.total)}</strong>
                    </td>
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
                    <td>
                      <button
                        type="button"
                        className="admin-btn admin-btn--sm admin-btn--outline"
                        onClick={() => openOrder(o)}
                      >
                        <Eye size={14} /> INSPECT
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="admin-modal-backdrop" onClick={() => setSelectedOrder(null)}>
          <div className="admin-modal admin-modal--lg" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__head">
              <div>
                <span className="admin-mono-tag">ORDER RECORD</span>
                <h2>{selectedOrder.order_number}</h2>
              </div>
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            <div className="admin-modal__body">
              {feedback && <div className="admin-alert admin-alert--info">{feedback}</div>}

              <div className="order-detail-grid">
                <div className="detail-box">
                  <h3>CUSTOMER & DELIVERY</h3>
                  <p>
                    <strong>Name:</strong> {selectedOrder.customer_name}
                  </p>
                  <p>
                    <strong>Phone:</strong> {selectedOrder.phone}
                  </p>
                  <p>
                    <strong>Email:</strong> {selectedOrder.email || 'Not provided'}
                  </p>
                  <p>
                    <strong>Address:</strong> {selectedOrder.address}
                  </p>
                  <p>
                    <strong>City / State:</strong> {selectedOrder.city}, {selectedOrder.state}
                  </p>
                  {selectedOrder.delivery_notes && (
                    <p>
                      <strong>Customer Notes:</strong> {selectedOrder.delivery_notes}
                    </p>
                  )}
                </div>

                <div className="detail-box">
                  <h3>PAYMENT VERIFICATION (PALMPAY)</h3>
                  <div className="detail-status-row">
                    <span>Payment State:</span>
                    <span
                      className={`pill pill--${selectedOrder.payment_status
                        .toLowerCase()
                        .replace(/\s+/g, '-')}`}
                    >
                      {selectedOrder.payment_status}
                    </span>
                  </div>

                  {selectedOrder.payment_proof_url ? (
                    <div className="proof-box">
                      {selectedOrder.payment_proof_url.toLowerCase().endsWith('.pdf') ? (
                        <a
                          href={resolveMediaUrl(selectedOrder.payment_proof_url)}
                          target="_blank"
                          rel="noreferrer"
                          className="admin-btn admin-btn--outline"
                        >
                          OPEN PDF RECEIPT <ExternalLink size={14} />
                        </a>
                      ) : (
                        <a
                          href={resolveMediaUrl(selectedOrder.payment_proof_url)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={resolveMediaUrl(selectedOrder.payment_proof_url)}
                            alt="Customer payment proof"
                            className="proof-modal-img"
                          />
                        </a>
                      )}
                    </div>
                  ) : (
                    <p>No payment proof uploaded.</p>
                  )}

                  <div className="proof-actions">
                    <button
                      type="button"
                      disabled={saving}
                      className="admin-btn admin-btn--green"
                      onClick={() =>
                        applyUpdate(
                          { action: 'confirm_payment' },
                          'Payment confirmed manually and order marked Paid.'
                        )
                      }
                    >
                      <CheckCircle2 size={15} /> CONFIRM PAYMENT
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      className="admin-btn admin-btn--danger"
                      onClick={() =>
                        applyUpdate(
                          { action: 'reject_payment' },
                          'Payment proof marked as Rejected.'
                        )
                      }
                    >
                      <XCircle size={15} /> REJECT PROOF
                    </button>
                  </div>
                </div>
              </div>

              <div className="detail-box">
                <h3>ORDERED GARMENTS</h3>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>PRODUCT</th>
                      <th>SIZE / COLOUR</th>
                      <th>QTY</th>
                      <th>UNIT PRICE</th>
                      <th>LINE TOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items.map((item, idx) => (
                      <tr key={idx}>
                        <td>
                          <div className="table-prod-cell">
                            {item.image && (
                              <img src={resolveMediaUrl(item.image)} alt={item.name} />
                            )}
                            <span>{item.name}</span>
                          </div>
                        </td>
                        <td className="mono">
                          {item.size} / {item.color}
                        </td>
                        <td className="mono">{item.quantity}</td>
                        <td className="mono">{formatNaira(item.unit_price)}</td>
                        <td className="mono">{formatNaira(item.line_total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="order-money-summary">
                  <span>Subtotal: {formatNaira(selectedOrder.subtotal)}</span>
                  <span>Delivery: {formatNaira(selectedOrder.delivery_fee)}</span>
                  <strong>Total: {formatNaira(selectedOrder.total)}</strong>
                </div>
              </div>

              <div className="order-controls-box">
                <div className="admin-field">
                  <span>ORDER STATUS</span>
                  <select
                    value={selectedOrder.order_status}
                    disabled={saving}
                    onChange={(e) =>
                      applyUpdate(
                        { order_status: e.target.value },
                        `Order status updated to ${e.target.value}.`
                      )
                    }
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-field">
                  <span>INTERNAL ADMIN NOTES</span>
                  <textarea
                    rows={2}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="Private notes about verification, rider dispatch, etc."
                  />
                </div>

                <div className="order-controls-actions">
                  <button
                    type="button"
                    disabled={saving}
                    className="admin-btn admin-btn--outline"
                    onClick={() => applyUpdate({}, 'Internal notes saved.')}
                  >
                    SAVE NOTES
                  </button>
                  {selectedOrder.order_status !== 'Cancelled' && (
                    <button
                      type="button"
                      disabled={saving}
                      className="admin-btn admin-btn--danger"
                      onClick={() =>
                        applyUpdate(
                          { order_status: 'Cancelled' },
                          'Order cancelled and reserved stock restored.'
                        )
                      }
                    >
                      CANCEL ORDER & RESTORE STOCK
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
