import React, { useState } from 'react';
import { Lock, ArrowRight } from 'lucide-react';
import { adminApi, setAdminToken } from '../../shared/api';

export default function AdminLogin({ onAuthenticated }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await adminApi.login(password);
      setAdminToken(res.token);
      onAuthenticated();
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-screen">
      <div className="admin-login-card">
        <div className="admin-login-brand">
          <span>SWAG</span>
          <span className="admin-slash" />
          <span>THEORY</span>
        </div>
        <span className="admin-mono-tag">PRIVATE STUDIO CONSOLE</span>
        <h1>ADMINISTRATOR ACCESS</h1>
        <p>Sign in with your studio passphrase to manage inventory, orders, and payment confirmations.</p>

        <form onSubmit={handleSubmit} className="admin-login-form">
          <label className="admin-field">
            <span>PASSPHRASE</span>
            <div className="admin-input-icon">
              <Lock size={16} />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter studio password"
                autoFocus
              />
            </div>
          </label>

          {error && <div className="admin-alert admin-alert--error">{error}</div>}

          <button type="submit" disabled={loading} className="admin-btn admin-btn--crimson admin-btn--full">
            {loading ? 'VERIFYING...' : 'ENTER STUDIO'} <ArrowRight size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
