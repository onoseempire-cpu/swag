import React, { useEffect, useState } from 'react';
import { Save, Upload, Shield } from 'lucide-react';
import { adminApi, setAdminToken } from '../../shared/api';

export default function SettingsPage() {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [uploadingHero, setUploadingHero] = useState(false);

  // Password Change State
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwStatus, setPwStatus] = useState({ type: '', text: '' });
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    adminApi
      .getSettings()
      .then((res) => setSettings(res.settings || {}))
      .finally(() => setLoading(false));
  }, []);

  const updateField = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleHeroUpload = async (files) => {
    if (!files || !files[0]) return;
    setUploadingHero(true);
    try {
      const res = await adminApi.uploadImages(files);
      if (res.urls[0]) updateField('hero_image_url', res.urls[0]);
    } finally {
      setUploadingHero(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const res = await adminApi.updateSettings(settings);
      setSettings(res.settings);
      setMessage('All store settings saved and synced to the public website.');
    } catch (err) {
      setMessage(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwStatus({ type: '', text: '' });
    if (pwForm.newPassword.length < 8) {
      setPwStatus({ type: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwStatus({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    setPwSaving(true);
    try {
      const res = await adminApi.changePassword(pwForm.currentPassword, pwForm.newPassword);
      if (res.token) setAdminToken(res.token);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwStatus({ type: 'success', text: res.message || 'Password updated.' });
    } catch (err) {
      setPwStatus({ type: 'error', text: err.message || 'Unable to change password.' });
    } finally {
      setPwSaving(false);
    }
  };

  if (loading) return <div className="admin-loading">Loading website settings...</div>;

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <span className="admin-mono-tag">CMS, PAYMENT & SECURITY</span>
          <h1>WEBSITE & SECURITY SETTINGS</h1>
        </div>
      </div>

      {message && <div className="admin-alert admin-alert--info">{message}</div>}

      <form onSubmit={handleSaveSettings} className="settings-stack">
        {/* Announcement & Hero */}
        <section className="admin-panel">
          <h2>HOMEPAGE CAMPAIGN & ANNOUNCEMENT</h2>

          <label className="flags-checkbox-row" style={{ marginBottom: '1rem' }}>
            <input
              type="checkbox"
              checked={settings.announcement_enabled === 'true'}
              onChange={(e) => updateField('announcement_enabled', e.target.checked ? 'true' : 'false')}
            />
            <span>Display Top Store Announcement Banner</span>
          </label>

          <label className="admin-field">
            <span>ANNOUNCEMENT BANNER TEXT</span>
            <input
              type="text"
              value={settings.announcement_text || ''}
              onChange={(e) => updateField('announcement_text', e.target.value)}
            />
          </label>

          <div className="admin-grid-2">
            <label className="admin-field">
              <span>WELCOME HEADLINE</span>
              <input
                type="text"
                value={settings.hero_welcome_prefix || ''}
                onChange={(e) => updateField('hero_welcome_prefix', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>BRAND SLOGAN</span>
              <input
                type="text"
                value={settings.hero_slogan || ''}
                onChange={(e) => updateField('hero_slogan', e.target.value)}
              />
            </label>
          </div>

          <label className="admin-field">
            <span>HERO SUPPORTING COPY</span>
            <textarea
              rows={2}
              value={settings.hero_subcopy || ''}
              onChange={(e) => updateField('hero_subcopy', e.target.value)}
            />
          </label>

          <div className="admin-grid-2">
            <label className="admin-field">
              <span>HERO CAMPAIGN IMAGE URL</span>
              <input
                type="text"
                value={settings.hero_image_url || ''}
                onChange={(e) => updateField('hero_image_url', e.target.value)}
              />
            </label>
            <div className="admin-field">
              <span>UPLOAD NEW HERO IMAGE</span>
              <label className="admin-btn admin-btn--outline">
                <Upload size={14} /> {uploadingHero ? 'UPLOADING...' : 'UPLOAD HERO PHOTO'}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => handleHeroUpload(e.target.files)}
                />
              </label>
            </div>
          </div>
        </section>

        {/* Brand Statement */}
        <section className="admin-panel">
          <h2>BRAND STATEMENT MANIFESTO</h2>
          <div className="admin-grid-2">
            <label className="admin-field">
              <span>EYEBROW TAG</span>
              <input
                type="text"
                value={settings.brand_statement_eyebrow || ''}
                onChange={(e) => updateField('brand_statement_eyebrow', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>MANIFESTO HEADLINE</span>
              <input
                type="text"
                value={settings.brand_statement_title || ''}
                onChange={(e) => updateField('brand_statement_title', e.target.value)}
              />
            </label>
          </div>
          <label className="admin-field">
            <span>MANIFESTO COPY</span>
            <textarea
              rows={3}
              value={settings.brand_statement_body || ''}
              onChange={(e) => updateField('brand_statement_body', e.target.value)}
            />
          </label>
        </section>

        {/* Delivery & Payment */}
        <section className="admin-panel">
          <h2>DELIVERY & BANK TRANSFER DETAILS</h2>
          <div className="admin-grid-2">
            <label className="admin-field">
              <span>FLAT DELIVERY FEE (₦)</span>
              <input
                type="number"
                min="0"
                value={settings.delivery_fee || '0'}
                onChange={(e) => updateField('delivery_fee', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>FREE DELIVERY THRESHOLD (₦ — 0 TO DISABLE)</span>
              <input
                type="number"
                min="0"
                value={settings.free_delivery_threshold || '0'}
                onChange={(e) => updateField('free_delivery_threshold', e.target.value)}
              />
            </label>
          </div>

          <label className="admin-field">
            <span>DELIVERY INFORMATION TEXT</span>
            <textarea
              rows={2}
              value={settings.delivery_info || ''}
              onChange={(e) => updateField('delivery_info', e.target.value)}
            />
          </label>

          <div className="admin-grid-3">
            <label className="admin-field">
              <span>BANK NAME</span>
              <input
                type="text"
                value={settings.payment_bank || ''}
                onChange={(e) => updateField('payment_bank', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>ACCOUNT NUMBER</span>
              <input
                type="text"
                value={settings.payment_account_number || ''}
                onChange={(e) => updateField('payment_account_number', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>ACCOUNT NAME</span>
              <input
                type="text"
                value={settings.payment_account_name || ''}
                onChange={(e) => updateField('payment_account_name', e.target.value)}
              />
            </label>
          </div>

          <label className="admin-field">
            <span>PAYMENT VERIFICATION INSTRUCTIONS</span>
            <textarea
              rows={2}
              value={settings.payment_instructions || ''}
              onChange={(e) => updateField('payment_instructions', e.target.value)}
            />
          </label>
        </section>

        {/* Contact, Socials & Policies */}
        <section className="admin-panel">
          <h2>CONTACT, SOCIAL MEDIA & POLICIES</h2>
          <div className="admin-grid-3">
            <label className="admin-field">
              <span>CONTACT EMAIL</span>
              <input
                type="email"
                value={settings.contact_email || ''}
                onChange={(e) => updateField('contact_email', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>CONTACT PHONE</span>
              <input
                type="text"
                value={settings.contact_phone || ''}
                onChange={(e) => updateField('contact_phone', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>STUDIO ADDRESS</span>
              <input
                type="text"
                value={settings.contact_address || ''}
                onChange={(e) => updateField('contact_address', e.target.value)}
              />
            </label>
          </div>

          <div className="admin-grid-3">
            <label className="admin-field">
              <span>INSTAGRAM URL</span>
              <input
                type="url"
                value={settings.social_instagram || ''}
                onChange={(e) => updateField('social_instagram', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>TIKTOK URL</span>
              <input
                type="url"
                value={settings.social_tiktok || ''}
                onChange={(e) => updateField('social_tiktok', e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>X (TWITTER) URL</span>
              <input
                type="url"
                value={settings.social_x || ''}
                onChange={(e) => updateField('social_x', e.target.value)}
              />
            </label>
          </div>

          <label className="admin-field">
            <span>SHIPPING POLICY</span>
            <textarea
              rows={2}
              value={settings.policy_shipping || ''}
              onChange={(e) => updateField('policy_shipping', e.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>RETURNS & EXCHANGES POLICY</span>
            <textarea
              rows={2}
              value={settings.policy_returns || ''}
              onChange={(e) => updateField('policy_returns', e.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>PRIVACY POLICY</span>
            <textarea
              rows={2}
              value={settings.policy_privacy || ''}
              onChange={(e) => updateField('policy_privacy', e.target.value)}
            />
          </label>

          <button type="submit" disabled={saving} className="admin-btn admin-btn--crimson">
            <Save size={16} /> {saving ? 'SAVING SETTINGS...' : 'SAVE ALL STORE SETTINGS'}
          </button>
        </section>
      </form>

      {/* Change Admin Password */}
      <section className="admin-panel" style={{ marginTop: '2rem' }}>
        <h2>
          <Shield size={16} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
          CHANGE ADMINISTRATOR PASSWORD
        </h2>

        <form onSubmit={handleChangePassword} className="password-form">
          {pwStatus.text && (
            <div className={`admin-alert admin-alert--${pwStatus.type === 'error' ? 'error' : 'info'}`}>
              {pwStatus.text}
            </div>
          )}

          <div className="admin-grid-3">
            <label className="admin-field">
              <span>CURRENT PASSWORD</span>
              <input
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              />
            </label>
            <label className="admin-field">
              <span>NEW PASSWORD (MIN 8 CHARS)</span>
              <input
                type="password"
                required
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              />
            </label>
            <label className="admin-field">
              <span>CONFIRM NEW PASSWORD</span>
              <input
                type="password"
                required
                value={pwForm.confirmPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
              />
            </label>
          </div>

          <button type="submit" disabled={pwSaving} className="admin-btn admin-btn--outline">
            {pwSaving ? 'UPDATING...' : 'UPDATE PASSWORD'}
          </button>
        </form>
      </section>
    </div>
  );
}
