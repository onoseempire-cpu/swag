import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Edit3, Trash2, Upload, X } from 'lucide-react';
import { adminApi, resolveMediaUrl } from '../../shared/api';

export default function CategoriesCollectionsPage() {
  const [categories, setCategories] = useState([]);
  const [collections, setCollections] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [catModal, setCatModal] = useState(false);
  const [catEditingId, setCatEditingId] = useState(null);
  const [catForm, setCatForm] = useState({ name: '', description: '', sort_order: 0, active: true });

  const [colModal, setColModal] = useState(false);
  const [colEditingId, setColEditingId] = useState(null);
  const [colForm, setColForm] = useState({
    title: '',
    subtitle: '',
    description: '',
    image_url: '',
    featured: true,
    sort_order: 0,
    active: true,
    productIds: [],
  });
  const [uploading, setUploading] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, colRes, pRes] = await Promise.all([
        adminApi.getCategories(),
        adminApi.getCollections(),
        adminApi.getProducts(),
      ]);
      setCategories(cRes.categories || []);
      setCollections(colRes.collections || []);
      setProducts(pRes.products || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openNewCategory = () => {
    setCatEditingId(null);
    setCatForm({ name: '', description: '', sort_order: categories.length + 1, active: true });
    setCatModal(true);
  };

  const openEditCategory = (c) => {
    setCatEditingId(c.id);
    setCatForm({
      name: c.name,
      description: c.description || '',
      sort_order: c.sort_order || 0,
      active: Boolean(c.active),
    });
    setCatModal(true);
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    if (catEditingId) {
      await adminApi.updateCategory(catEditingId, catForm);
    } else {
      await adminApi.createCategory(catForm);
    }
    setCatModal(false);
    loadAll();
  };

  const deleteCategory = async (id, name) => {
    if (!window.confirm(`Delete category "${name}"?`)) return;
    await adminApi.deleteCategory(id);
    loadAll();
  };

  const openNewCollection = () => {
    setColEditingId(null);
    setColForm({
      title: '',
      subtitle: '',
      description: '',
      image_url: '',
      featured: true,
      sort_order: collections.length + 1,
      active: true,
      productIds: [],
    });
    setColModal(true);
  };

  const openEditCollection = (col) => {
    setColEditingId(col.id);
    const assignedIds = products.filter((p) => p.collection_id === col.id).map((p) => p.id);
    setColForm({
      title: col.title,
      subtitle: col.subtitle || '',
      description: col.description || '',
      image_url: col.image_url || '',
      featured: Boolean(col.featured),
      sort_order: col.sort_order || 0,
      active: Boolean(col.active),
      productIds: assignedIds,
    });
    setColModal(true);
  };

  const handleColImageUpload = async (files) => {
    if (!files || !files[0]) return;
    setUploading(true);
    try {
      const res = await adminApi.uploadImages(files);
      if (res.urls[0]) setColForm((prev) => ({ ...prev, image_url: res.urls[0] }));
    } finally {
      setUploading(false);
    }
  };

  const toggleProductInCollection = (pid) => {
    setColForm((prev) => ({
      ...prev,
      productIds: prev.productIds.includes(pid)
        ? prev.productIds.filter((id) => id !== pid)
        : [...prev.productIds, pid],
    }));
  };

  const saveCollection = async (e) => {
    e.preventDefault();
    if (colEditingId) {
      await adminApi.updateCollection(colEditingId, colForm);
    } else {
      await adminApi.createCollection(colForm);
    }
    setColModal(false);
    loadAll();
  };

  const deleteCollection = async (id, title) => {
    if (!window.confirm(`Delete collection "${title}"?`)) return;
    await adminApi.deleteCollection(id);
    loadAll();
  };

  if (loading) return <div className="admin-loading">Loading categories & collections...</div>;

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <span className="admin-mono-tag">STORE TAXONOMY & CURATED CAPSULES</span>
          <h1>CATEGORIES & COLLECTIONS</h1>
        </div>
      </div>

      <section className="admin-panel" style={{ marginBottom: '2rem' }}>
        <div className="admin-panel__head">
          <h2>PRODUCT CATEGORIES ({categories.length})</h2>
          <button type="button" className="admin-btn admin-btn--crimson admin-btn--sm" onClick={openNewCategory}>
            <Plus size={14} /> NEW CATEGORY
          </button>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ORDER</th>
                <th>NAME</th>
                <th>DESCRIPTION</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td className="mono">{c.sort_order}</td>
                  <td>
                    <strong>{c.name}</strong>
                  </td>
                  <td>{c.description || '—'}</td>
                  <td>
                    <span className={`pill ${c.active ? 'pill--confirmed' : 'pill--cancelled'}`}>
                      {c.active ? 'ACTIVE' : 'HIDDEN'}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="admin-btn admin-btn--sm admin-btn--outline"
                        onClick={() => openEditCategory(c)}
                      >
                        <Edit3 size={13} /> EDIT
                      </button>
                      <button
                        type="button"
                        className="admin-icon-btn danger"
                        onClick={() => deleteCategory(c.id, c.name)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="admin-panel">
        <div className="admin-panel__head">
          <h2>COLLECTIONS ({collections.length})</h2>
          <button type="button" className="admin-btn admin-btn--crimson admin-btn--sm" onClick={openNewCollection}>
            <Plus size={14} /> NEW COLLECTION
          </button>
        </div>

        <div className="collections-admin-grid">
          {collections.map((col) => {
            const count = products.filter((p) => p.collection_id === col.id).length;
            return (
              <div className="col-admin-card" key={col.id}>
                <div className="col-admin-card__media">
                  {col.image_url ? (
                    <img src={resolveMediaUrl(col.image_url)} alt={col.title} />
                  ) : (
                    <div className="admin-img-empty">NO IMAGE</div>
                  )}
                </div>
                <div className="col-admin-card__body">
                  <div className="col-admin-card__meta">
                    <span className="mono">ORDER #{col.sort_order}</span>
                    {col.featured && <span className="pill pill--confirmed">FEATURED</span>}
                  </div>
                  <h3>{col.title}</h3>
                  <p>{col.description}</p>
                  <span className="mono">{count} assigned pieces</span>
                  <div className="row-actions" style={{ marginTop: '0.75rem' }}>
                    <button
                      type="button"
                      className="admin-btn admin-btn--sm admin-btn--outline"
                      onClick={() => openEditCollection(col)}
                    >
                      <Edit3 size={13} /> EDIT & ASSIGN
                    </button>
                    <button
                      type="button"
                      className="admin-icon-btn danger"
                      onClick={() => deleteCollection(col.id, col.title)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {catModal && (
        <div className="admin-modal-backdrop" onClick={() => setCatModal(false)}>
          <div className="admin-modal admin-modal--sm" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__head">
              <h2>{catEditingId ? 'EDIT CATEGORY' : 'NEW CATEGORY'}</h2>
              <button type="button" className="admin-icon-btn" onClick={() => setCatModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="admin-modal__body" onSubmit={saveCategory}>
              <label className="admin-field">
                <span>CATEGORY NAME *</span>
                <input
                  type="text"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                />
              </label>
              <label className="admin-field">
                <span>DESCRIPTION</span>
                <input
                  type="text"
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                />
              </label>
              <label className="admin-field">
                <span>SORT ORDER</span>
                <input
                  type="number"
                  value={catForm.sort_order}
                  onChange={(e) => setCatForm({ ...catForm, sort_order: Number(e.target.value) })}
                />
              </label>
              <label className="flags-checkbox-row">
                <input
                  type="checkbox"
                  checked={catForm.active}
                  onChange={(e) => setCatForm({ ...catForm, active: e.target.checked })}
                />
                <span>Visible on Public Store</span>
              </label>
              <div className="modal-foot-actions">
                <button type="submit" className="admin-btn admin-btn--crimson">
                  SAVE CATEGORY
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {colModal && (
        <div className="admin-modal-backdrop" onClick={() => setColModal(false)}>
          <div className="admin-modal admin-modal--lg" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__head">
              <h2>{colEditingId ? 'EDIT COLLECTION' : 'NEW COLLECTION'}</h2>
              <button type="button" className="admin-icon-btn" onClick={() => setColModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="admin-modal__body" onSubmit={saveCollection}>
              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>COLLECTION TITLE *</span>
                  <input
                    type="text"
                    required
                    value={colForm.title}
                    onChange={(e) => setColForm({ ...colForm, title: e.target.value })}
                  />
                </label>
                <label className="admin-field">
                  <span>SUBTITLE / TAGLINE</span>
                  <input
                    type="text"
                    value={colForm.subtitle}
                    onChange={(e) => setColForm({ ...colForm, subtitle: e.target.value })}
                  />
                </label>
              </div>

              <label className="admin-field">
                <span>DESCRIPTION</span>
                <textarea
                  rows={2}
                  value={colForm.description}
                  onChange={(e) => setColForm({ ...colForm, description: e.target.value })}
                />
              </label>

              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>COVER IMAGE URL</span>
                  <input
                    type="text"
                    value={colForm.image_url}
                    onChange={(e) => setColForm({ ...colForm, image_url: e.target.value })}
                    placeholder="/uploads/..."
                  />
                </label>
                <div className="admin-field">
                  <span>UPLOAD COVER PICTURE</span>
                  <label className="admin-btn admin-btn--outline">
                    <Upload size={14} /> {uploading ? 'UPLOADING...' : 'CHOOSE IMAGE'}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => handleColImageUpload(e.target.files)}
                    />
                  </label>
                </div>
              </div>

              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>DISPLAY ORDER</span>
                  <input
                    type="number"
                    value={colForm.sort_order}
                    onChange={(e) => setColForm({ ...colForm, sort_order: Number(e.target.value) })}
                  />
                </label>
                <div className="flags-checkbox-row" style={{ alignItems: 'center', paddingTop: '1.2rem' }}>
                  <label>
                    <input
                      type="checkbox"
                      checked={colForm.featured}
                      onChange={(e) => setColForm({ ...colForm, featured: e.target.checked })}
                    />
                    <span>Featured</span>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={colForm.active}
                      onChange={(e) => setColForm({ ...colForm, active: e.target.checked })}
                    />
                    <span>Active</span>
                  </label>
                </div>
              </div>

              <div className="admin-field">
                <span>ASSIGN PRODUCTS TO THIS COLLECTION</span>
                <div className="assign-products-list">
                  {products.map((p) => (
                    <label key={p.id} className="assign-prod-row">
                      <input
                        type="checkbox"
                        checked={colForm.productIds.includes(p.id)}
                        onChange={() => toggleProductInCollection(p.id)}
                      />
                      <span>{p.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="modal-foot-actions">
                <button type="submit" className="admin-btn admin-btn--crimson">
                  SAVE COLLECTION
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
