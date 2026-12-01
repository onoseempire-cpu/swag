import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Edit3, Trash2, Upload, X } from 'lucide-react';
import { adminApi, resolveMediaUrl } from '../../shared/api';
import { formatDateTime } from '../../shared/format';

export default function ComingSoonPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    title: '',
    tag: 'UPCOMING DROP',
    description: '',
    image_url: '',
    launch_date: '',
    countdown_enabled: true,
    published: true,
    sort_order: 1,
  });

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getComingSoon();
      setItems(res.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const toLocalDateInput = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  };

  const openNew = () => {
    const defaultDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    setEditingId(null);
    setForm({
      title: '',
      tag: 'UPCOMING DROP',
      description: '',
      image_url: '',
      launch_date: toLocalDateInput(defaultDate),
      countdown_enabled: true,
      published: true,
      sort_order: items.length + 1,
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      tag: item.tag || '',
      description: item.description || '',
      image_url: item.image_url || '',
      launch_date: toLocalDateInput(item.launch_date),
      countdown_enabled: Boolean(item.countdown_enabled),
      published: Boolean(item.published),
      sort_order: item.sort_order || 1,
    });
    setModalOpen(true);
  };

  const handleUpload = async (files) => {
    if (!files || !files[0]) return;
    setUploading(true);
    try {
      const res = await adminApi.uploadImages(files);
      if (res.urls[0]) setForm((prev) => ({ ...prev, image_url: res.urls[0] }));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      launch_date: new Date(form.launch_date).toISOString(),
    };
    if (editingId) {
      await adminApi.updateComingSoon(editingId, payload);
    } else {
      await adminApi.createComingSoon(payload);
    }
    setModalOpen(false);
    loadItems();
  };

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Delete upcoming drop "${title}"?`)) return;
    await adminApi.deleteComingSoon(id);
    loadItems();
  };

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <span className="admin-mono-tag">UPCOMING COLLECTIONS & LAUNCH COUNTDOWNS</span>
          <h1>COMING SOON CAMPAIGNS</h1>
        </div>
        <button type="button" className="admin-btn admin-btn--crimson" onClick={openNew}>
          <Plus size={16} /> NEW UPCOMING DROP
        </button>
      </div>

      {loading ? (
        <div className="admin-loading">Loading campaigns...</div>
      ) : (
        <div className="collections-admin-grid">
          {items.map((item) => (
            <div className="col-admin-card" key={item.id}>
              <div className="col-admin-card__media">
                {item.image_url ? (
                  <img src={resolveMediaUrl(item.image_url)} alt={item.title} />
                ) : (
                  <div className="admin-img-empty">NO TEASER IMAGE</div>
                )}
              </div>
              <div className="col-admin-card__body">
                <div className="col-admin-card__meta">
                  <span className="mono">{item.tag}</span>
                  <span className={`pill ${item.published ? 'pill--confirmed' : 'pill--cancelled'}`}>
                    {item.published ? 'PUBLISHED' : 'HIDDEN'}
                  </span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <div className="mono" style={{ fontSize: '0.75rem', marginBottom: '0.5rem' }}>
                  Launch: {formatDateTime(item.launch_date)}
                </div>
                <div className="mono" style={{ fontSize: '0.72rem', color: '#a1a1aa' }}>
                  Countdown: {item.countdown_enabled ? 'Enabled' : 'Disabled'}
                </div>
                <div className="row-actions" style={{ marginTop: '0.9rem' }}>
                  <button
                    type="button"
                    className="admin-btn admin-btn--sm admin-btn--outline"
                    onClick={() => openEdit(item)}
                  >
                    <Edit3 size={13} /> EDIT
                  </button>
                  <button
                    type="button"
                    className="admin-icon-btn danger"
                    onClick={() => handleDelete(item.id, item.title)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal admin-modal--md" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__head">
              <h2>{editingId ? 'EDIT COMING SOON DROP' : 'CREATE COMING SOON DROP'}</h2>
              <button type="button" className="admin-icon-btn" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="admin-modal__body" onSubmit={handleSave}>
              <label className="admin-field">
                <span>DROP TITLE *</span>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>

              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>TAG / BADGE</span>
                  <input
                    type="text"
                    value={form.tag}
                    onChange={(e) => setForm({ ...form, tag: e.target.value })}
                  />
                </label>

                <label className="admin-field">
                  <span>LAUNCH DATE & TIME *</span>
                  <input
                    type="datetime-local"
                    required
                    value={form.launch_date}
                    onChange={(e) => setForm({ ...form, launch_date: e.target.value })}
                  />
                </label>
              </div>

              <label className="admin-field">
                <span>DESCRIPTION</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </label>

              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>TEASER IMAGE URL</span>
                  <input
                    type="text"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  />
                </label>
                <div className="admin-field">
                  <span>UPLOAD TEASER IMAGE</span>
                  <label className="admin-btn admin-btn--outline">
                    <Upload size={14} /> {uploading ? 'UPLOADING...' : 'CHOOSE IMAGE'}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => handleUpload(e.target.files)}
                    />
                  </label>
                </div>
              </div>

              <div className="flags-checkbox-row">
                <label>
                  <input
                    type="checkbox"
                    checked={form.countdown_enabled}
                    onChange={(e) => setForm({ ...form, countdown_enabled: e.target.checked })}
                  />
                  <span>Show Live Countdown</span>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={form.published}
                    onChange={(e) => setForm({ ...form, published: e.target.checked })}
                  />
                  <span>Publish on Homepage</span>
                </label>
              </div>

              <div className="modal-foot-actions">
                <button type="submit" className="admin-btn admin-btn--crimson">
                  SAVE CAMPAIGN
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
