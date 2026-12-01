import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, UploadCloud, ShieldAlert, CheckCircle2, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStoreData } from '../context/StoreDataContext';
import { storeApi, resolveMediaUrl } from '../../shared/api';
import { formatNaira, NIGERIAN_STATES } from '../../shared/format';

export default function CheckoutPage() {
  const { items, subtotal, deliveryFee, total, clearCart } = useCart();
  const { settings, refresh } = useStoreData();

  const [form, setForm] = useState({
    customer_name: '',
    phone: '',
    email: '',
    address: '',
    state: 'Lagos',
    city: '',
    delivery_notes: '',
  });

  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const bankName = settings.payment_bank || 'PalmPay';
  const accountNumber = settings.payment_account_number || '9113122603';
  const accountName = settings.payment_account_name || 'ANTHONIA NGOZI MORDI';

  const copyAccount = async () => {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofFile(file);
    if (file.type.startsWith('image/')) {
      setProofPreview(URL.createObjectURL(file));
    } else {
      setProofPreview('');
    }
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (items.length === 0) {
      setError('Your shopping bag is empty.');
      return;
    }
    if (!proofFile) {
      setError('Please upload your PalmPay transfer confirmation screenshot before placing the order.');
      return;
    }

    setSubmitting(true);
    try {
      const uploadRes = await storeApi.uploadPaymentProof(proofFile);
      const orderPayload = {
        ...form,
        payment_proof_url: uploadRes.url,
        items: items.map((i) => ({
          productId: i.productId,
          name: i.name,
          size: i.size,
          color: i.color,
          quantity: i.quantity,
        })),
      };

      const res = await storeApi.placeOrder(orderPayload);
      setConfirmedOrder(res.order);
      clearCart();
      refresh();
    } catch (err) {
      setError(err.message || 'Could not submit order. Please verify your details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="checkout-page">
        <div className="order-receipt">
          <div className="order-receipt__icon">
            <CheckCircle2 size={42} />
          </div>
          <span className="eyebrow-mono eyebrow-mono--crimson">ORDER RECEIVED</span>
          <h1>THANK YOU, {confirmedOrder.customer_name.toUpperCase()}</h1>
          <p className="order-receipt__sub">
            Your order has been logged. Your transfer proof has been submitted and is currently{' '}
            <strong>PENDING MANUAL VERIFICATION</strong>. Payment is confirmed only after our team verifies the transfer.
          </p>

          <div className="order-receipt__number">
            <span>ORDER NUMBER</span>
            <strong>{confirmedOrder.order_number}</strong>
          </div>

          <div className="order-receipt__grid">
            <div>
              <span>ORDER STATUS</span>
              <strong>{confirmedOrder.order_status}</strong>
            </div>
            <div>
              <span>PAYMENT STATUS</span>
              <strong className="status-amber">{confirmedOrder.payment_status}</strong>
            </div>
            <div>
              <span>TOTAL TRANSFERRED</span>
              <strong>{formatNaira(confirmedOrder.total)}</strong>
            </div>
            <div>
              <span>DESTINATION</span>
              <strong>
                {confirmedOrder.city}, {confirmedOrder.state}
              </strong>
            </div>
          </div>

          <div className="order-receipt__actions">
            <Link
              to={`/track-order?order=${encodeURIComponent(confirmedOrder.order_number)}`}
              className="btn btn--crimson"
            >
              TRACK ORDER STATUS <ArrowRight size={16} />
            </Link>
            <Link to="/shop" className="btn btn--outline">
              CONTINUE SHOPPING
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="checkout-page">
        <div className="empty-state">
          <h2>YOUR BAG IS EMPTY</h2>
          <p>Select pieces from the catalog before checking out.</p>
          <Link to="/shop" className="btn btn--crimson">
            GO TO SHOP
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <div className="checkout-header">
        <span className="eyebrow-mono">SWAG THEORY // CHECKOUT</span>
        <h1>DISPATCH & PAYMENT</h1>
      </div>

      <form className="checkout-grid" onSubmit={handleSubmit}>
        <div className="checkout-left">
          <section className="checkout-panel">
            <h2>1. DELIVERY DETAILS</h2>

            <div className="form-grid-2">
              <label className="field">
                <span>FULL NAME *</span>
                <input
                  type="text"
                  required
                  value={form.customer_name}
                  onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                  placeholder="e.g. Chinedu Okafor"
                />
              </label>

              <label className="field">
                <span>PHONE NUMBER *</span>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="e.g. 0803 000 0000"
                />
              </label>
            </div>

            <label className="field">
              <span>EMAIL ADDRESS (OPTIONAL)</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
              />
            </label>

            <label className="field">
              <span>DELIVERY STREET ADDRESS *</span>
              <input
                type="text"
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="House number, street, landmark"
              />
            </label>

            <div className="form-grid-2">
              <label className="field">
                <span>STATE *</span>
                <select
                  required
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                >
                  {NIGERIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>CITY / LGA *</span>
                <input
                  type="text"
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="e.g. Lekki, Ikeja, Wuse II"
                />
              </label>
            </div>

            <label className="field">
              <span>ADDITIONAL DELIVERY INSTRUCTIONS</span>
              <textarea
                rows={3}
                value={form.delivery_notes}
                onChange={(e) => setForm({ ...form, delivery_notes: e.target.value })}
                placeholder="Gate code, preferred delivery window, or drop-off notes..."
              />
            </label>
          </section>

          <section className="checkout-panel checkout-panel--payment">
            <h2>2. BANK TRANSFER PAYMENT</h2>

            <div className="palmpay-card">
              <div className="palmpay-card__top">
                <span className="eyebrow-mono eyebrow-mono--crimson">TRANSFER EXACT AMOUNT</span>
                <strong className="palmpay-amount">{formatNaira(total)}</strong>
              </div>

              <div className="palmpay-details">
                <div>
                  <span>BANK</span>
                  <strong>{bankName}</strong>
                </div>
                <div>
                  <span>ACCOUNT NUMBER</span>
                  <div className="copy-acct">
                    <strong>{accountNumber}</strong>
                    <button type="button" onClick={copyAccount} className="copy-btn">
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? 'COPIED' : 'COPY'}
                    </button>
                  </div>
                </div>
                <div>
                  <span>ACCOUNT NAME</span>
                  <strong>{accountName}</strong>
                </div>
              </div>
            </div>

            <div className="payment-notice">
              <ShieldAlert size={18} />
              <div>
                <strong>MANUAL VERIFICATION POLICY</strong>
                <p>
                  {settings.payment_instructions ||
                    'Submitting a transfer screenshot does NOT automatically confirm payment. Your order remains Pending until an administrator manually verifies the credit to our PalmPay account.'}
                </p>
              </div>
            </div>

            <div className="proof-upload-box">
              <label className="proof-dropzone">
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  hidden
                />
                <UploadCloud size={26} />
                <div>
                  <strong>
                    {proofFile ? proofFile.name : 'UPLOAD PAYMENT PROOF / SCREENSHOT *'}
                  </strong>
                  <span>JPG, PNG, WEBP, or PDF receipt (max 8MB)</span>
                </div>
              </label>

              {proofPreview && (
                <div className="proof-preview">
                  <img src={proofPreview} alt="Payment proof preview" />
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Order Summary Sticky Column */}
        <aside className="checkout-summary">
          <h2>ORDER SUMMARY</h2>

          <ul className="summary-items">
            {items.map((item) => (
              <li key={`${item.productId}-${item.size}-${item.color}`}>
                <img src={resolveMediaUrl(item.image)} alt={item.name} />
                <div className="summary-items__meta">
                  <strong>{item.name}</strong>
                  <span>
                    {item.size} · {item.color} · QTY {item.quantity}
                  </span>
                </div>
                <span className="summary-items__price">
                  {formatNaira(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="summary-breakdown">
            <div>
              <span>SUBTOTAL</span>
              <span>{formatNaira(subtotal)}</span>
            </div>
            <div>
              <span>DELIVERY FEE</span>
              <span>{deliveryFee === 0 ? 'COMPLIMENTARY' : formatNaira(deliveryFee)}</span>
            </div>
            <div className="summary-breakdown__total">
              <span>EXACT TRANSFER TOTAL</span>
              <span>{formatNaira(total)}</span>
            </div>
          </div>

          {error && <div className="form-error">{error}</div>}

          <button
            type="submit"
            disabled={submitting}
            className="btn btn--crimson btn--lg btn--full"
          >
            {submitting ? 'SUBMITTING ORDER...' : `COMPLETE ORDER — ${formatNaira(total)}`}
          </button>

          <p className="summary-footnote">
            {settings.delivery_info ||
              'Lagos deliveries arrive within 24–48 hours. Interstate deliveries take 2–5 working days.'}
          </p>
        </aside>
      </form>
    </div>
  );
}
