import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Package } from 'lucide-react';
import { storeApi, resolveMediaUrl } from '../../shared/api';
import { formatNaira, formatDateTime } from '../../shared/format';

export default function OrderLookupPage() {
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState(null);

  const handleTrack = async (e) => {
    e.preventDefault();
    setError('');
    setOrder(null);
    setLoading(true);
    try {
      const res = await storeApi.trackOrder(orderNumber.trim(), phone.trim());
      setOrder(res.order);
    } catch (err) {
      setError(err.message || 'Unable to locate order.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="track-page">
      <div className="track-card">
        <span className="eyebrow-mono eyebrow-mono--crimson">CLIENT CONCIERGE</span>
        <h1>TRACK YOUR ORDER</h1>
        <p>Enter your SWAG THEORY order number and the phone number used at checkout.</p>

        <form className="track-form" onSubmit={handleTrack}>
          <label className="field">
            <span>ORDER NUMBER</span>
            <input
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. ST-2026-4910A2"
            />
          </label>
          <label className="field">
            <span>CHECKOUT PHONE NUMBER</span>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 0803 000 0000"
            />
          </label>
          <button type="submit" disabled={loading} className="btn btn--crimson btn--full">
            <Search size={16} /> {loading ? 'CHECKING...' : 'CHECK STATUS'}
          </button>
        </form>

        {error && <div className="form-error">{error}</div>}

        {order && (
          <div className="track-result">
            <div className="track-result__head">
              <div>
                <Package size={18} />
                <strong>{order.order_number}</strong>
              </div>
              <span className="track-date">{formatDateTime(order.created_at)}</span>
            </div>

            <div className="track-badges">
              <div>
                <span>ORDER STATUS</span>
                <strong className={`status-pill status-pill--${order.order_status.toLowerCase()}`}>
                  {order.order_status.toUpperCase()}
                </strong>
              </div>
              <div>
                <span>PAYMENT</span>
                <strong className="status-pill">{order.payment_status.toUpperCase()}</strong>
              </div>
            </div>

            <ul className="track-items">
              {order.items.map((item, idx) => (
                <li key={idx}>
                  <img src={resolveMediaUrl(item.image)} alt={item.name} />
                  <div>
                    <strong>{item.name}</strong>
                    <span>
                      {item.size} · {item.color} · QTY {item.quantity}
                    </span>
                  </div>
                  <span>{formatNaira(item.line_total)}</span>
                </li>
              ))}
            </ul>

            <div className="track-total">
              <span>TOTAL ({order.city}, {order.state})</span>
              <strong>{formatNaira(order.total)}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
