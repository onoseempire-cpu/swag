import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Tag,
  Upload,
  ArrowLeft,
  ArrowRight,
  X,
  RefreshCw,
} from 'lucide-react';
import { adminApi, resolveMediaUrl } from '../../shared/api';
import { formatNaira } from '../../shared/format';

const EMPTY_FORM = {
  name: '',
  category_id: '',
  collection_id: '',
  description: '',
  fabric_details: '',
  price: '',
  sale_price: '',
  discount_percent: '',
  stock: 10,
  sold_out: false,
  featured: false,
  new_arrival: true,
  published: true,
  sizes: ['S', 'M', 'L', 'XL'],
  colors: ['Obsidian Black'],
  images: [],
};

const QUICK_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '28', '30', '32', '34', '36', 'ONE SIZE'];

export default function ProductsPage({ onRefreshOverview }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Full Product Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [newColorInput, setNewColorInput] = useState('');
  const [newSizeInput, setNewSizeInput] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Dedicated Quick Price & Discount Modal
  const [pricingProduct, setPricingProduct] = useState(null);
  const [quickPrice, setQuickPrice] = useState('');
  const [quickSalePrice, setQuickSalePrice] = useState('');
  const [quickDiscountPct, setQuickDiscountPct] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, cRes, colRes] = await Promise.all([
        adminApi.getProducts(),
        adminApi.getCategories(),
        adminApi.getCollections(),
      ]);
      setProducts(pRes.products || []);
      setCategories(cRes.categories || []);
      setCollections(colRes.collections || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id || '',
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      category_id: p.category_id || '',
      collection_id: p.collection_id || '',
      description: p.description || '',
      fabric_details: p.fabric_details || '',
      price: p.price,
      sale_price: p.sale_price || '',
      discount_percent: p.discount_percent || '',
      stock: p.stock,
      sold_out: p.sold_out,
      featured: p.featured,
      new_arrival: p.new_arrival,
      published: p.published,
      sizes: p.sizes || [],
      colors: p.colors || [],
      images: p.images || [],
    });
    setError('');
    setModalOpen(true);
  };

  const handlePriceFieldChange = (field, val) => {
    setForm((prev) => {
      const next = { ...prev, [field]: val };
      const base = Number(field === 'price' ? val : prev.price);
      if (field === 'discount_percent') {
        const pct = Math.max(0, Math.min(95, Number(val || 0)));
        next.sale_price = base > 0 && pct > 0 ? Math.round(base * (1 - pct / 100)) : '';
      } else if (field === 'sale_price') {
        const sale = Number(val || 0);
        next.discount_percent =
          base > 0 && sale > 0 && sale < base ? Math.round(((base - sale) / base) * 100) : '';
      } else if (field === 'price' && prev.discount_percent) {
        const pct = Number(prev.discount_percent);
        next.sale_price = base > 0 && pct > 0 ? Math.round(base * (1 - pct / 100)) : '';
      }
      return next;
    });
  };

  const handleUploadImages = async (files, replaceIdx = null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const res = await adminApi.uploadImages(files);
      setForm((prev) => {
        if (replaceIdx !== null && res.urls[0]) {
          const copy = [...prev.images];
          copy[replaceIdx] = res.urls[0];
          return { ...prev, images: copy };
        }
        return { ...prev, images: [...prev.images, ...res.urls] };
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const moveImage = (idx, dir) => {
    setForm((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.images.length) return prev;
      const copy = [...prev.images];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return { ...prev, images: copy };
    });
  };

  const toggleSize = (s) => {
    setForm((prev) => ({
      ...prev,
      sizes: prev.sizes.includes(s) ? prev.sizes.filter((x) => x !== s) : [...prev.sizes, s],
    }));
  };

  const addCustomSize = () => {
    const val = newSizeInput.trim().toUpperCase();
    if (!val || form.sizes.includes(val)) return;
    setForm((prev) => ({ ...prev, sizes: [...prev.sizes, val] }));
    setNewSizeInput('');
  };

  const addColor = () => {
    const val = newColorInput.trim();
    if (!val || form.colors.includes(val)) return;
    setForm((prev) => ({ ...prev, colors: [...prev.colors, val] }));
    setNewColorInput('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        sale_price: form.sale_price !== '' ? Number(form.sale_price) : null,
        discount_percent: form.discount_percent !== '' ? Number(form.discount_percent) : 0,
        stock: Number(form.stock || 0),
        clear_discount: form.sale_price === '' && !form.discount_percent,
      };
      if (editingId) {
        await adminApi.updateProduct(editingId, payload);
      } else {
        await adminApi.createProduct(payload);
      }
      setModalOpen(false);
      await loadAll();
      onRefreshOverview?.();
    } catch (err) {
      setError(err.message || 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}" permanently?`)) return;
    await adminApi.deleteProduct(id);
    await loadAll();
    onRefreshOverview?.();
  };

  const openQuickPricing = (p) => {
    setPricingProduct(p);
    setQuickPrice(p.price);
    setQuickSalePrice(p.sale_price || '');
    setQuickDiscountPct(p.discount_percent || '');
  };

  const handleQuickPricingChange = (field, val) => {
    const base = Number(field === 'price' ? val : quickPrice);
    if (field === 'price') {
      setQuickPrice(val);
      if (quickDiscountPct) {
        setQuickSalePrice(base > 0 ? Math.round(base * (1 - Number(quickDiscountPct) / 100)) : '');
      }
    } else if (field === 'discount') {
      setQuickDiscountPct(val);
      const pct = Math.max(0, Math.min(95, Number(val || 0)));
      setQuickSalePrice(base > 0 && pct > 0 ? Math.round(base * (1 - pct / 100)) : '');
    } else if (field === 'sale') {
      setQuickSalePrice(val);
      const sale = Number(val || 0);
      setQuickDiscountPct(
        base > 0 && sale > 0 && sale < base ? Math.round(((base - sale) / base) * 100) : ''
      );
    }
  };

  const saveQuickPricing = async (clearDiscount = false) => {
    if (!pricingProduct) return;
    setSaving(true);
    try {
      await adminApi.updateProduct(pricingProduct.id, {
        price: Number(quickPrice),
        sale_price: clearDiscount || quickSalePrice === '' ? null : Number(quickSalePrice),
        discount_percent: clearDiscount || quickDiscountPct === '' ? 0 : Number(quickDiscountPct),
        clear_discount: clearDiscount || (quickSalePrice === '' && !quickDiscountPct),
      });
      setPricingProduct(null);
      await loadAll();
      onRefreshOverview?.();
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = async (p, field) => {
    await adminApi.updateProduct(p.id, { [field]: !p[field] });
    await loadAll();
    onRefreshOverview?.();
  };

  const filtered = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.category_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <span className="admin-mono-tag">CATALOG, DISCOUNTS & STOCK</span>
          <h1>PRODUCTS & PRICING</h1>
        </div>
        <button type="button" className="admin-btn admin-btn--crimson" onClick={openCreate}>
          <Plus size={16} /> ADD NEW PRODUCT
        </button>
      </div>

      <div className="admin-filters-bar">
        <input
          type="text"
          className="admin-search-solo"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter products by name or category..."
        />
      </div>

      {loading ? (
        <div className="admin-loading">Loading catalog...</div>
      ) : (
        <div className="admin-panel">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>PRODUCT</th>
                  <th>CATEGORY</th>
                  <th>PRICE / DISCOUNT</th>
                  <th>STOCK</th>
                  <th>FLAGS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="table-prod-cell">
                        {p.images?.[0] && (
                          <img src={resolveMediaUrl(p.images[0])} alt={p.name} />
                        )}
                        <div>
                          <strong>{p.name}</strong>
                          <small>{p.collection_title || 'No collection'}</small>
                        </div>
                      </div>
                    </td>
                    <td>{p.category_name || '—'}</td>
                    <td className="mono">
                      {p.has_discount ? (
                        <div>
                          <strong className="text-crimson">{formatNaira(p.sale_price)}</strong>
                          <div>
                            <small className="strike">{formatNaira(p.price)}</small>{' '}
                            <span className="pill pill--confirmed">-{p.discount_percent}%</span>
                          </div>
                        </div>
                      ) : (
                        <strong>{formatNaira(p.price)}</strong>
                      )}
                    </td>
                    <td className="mono">
                      {p.sold_out ? (
                        <span className="pill pill--cancelled">SOLD OUT</span>
                      ) : (
                        <span>{p.stock} units</span>
                      )}
                    </td>
                    <td>
                      <div className="flag-toggles">
                        <button
                          type="button"
                          className={`flag-btn ${p.featured ? 'is-on' : ''}`}
                          onClick={() => toggleFlag(p, 'featured')}
                        >
                          FEATURED
                        </button>
                        <button
                          type="button"
                          className={`flag-btn ${p.new_arrival ? 'is-on' : ''}`}
                          onClick={() => toggleFlag(p, 'new_arrival')}
                        >
                          NEW
                        </button>
                        <button
                          type="button"
                          className={`flag-btn ${p.published ? 'is-on' : ''}`}
                          onClick={() => toggleFlag(p, 'published')}
                        >
                          {p.published ? 'LIVE' : 'HIDDEN'}
                        </button>
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="admin-btn admin-btn--sm admin-btn--outline"
                          onClick={() => openQuickPricing(p)}
                          title="Update Price & Discount"
                        >
                          <Tag size={13} /> PRICE / %
                        </button>
                        <button
                          type="button"
                          className="admin-btn admin-btn--sm admin-btn--outline"
                          onClick={() => openEdit(p)}
                        >
                          <Edit3 size={13} /> EDIT
                        </button>
                        <button
                          type="button"
                          className="admin-icon-btn danger"
                          onClick={() => handleDelete(p.id, p.name)}
                          aria-label={`Delete ${p.name}`}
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
        </div>
      )}

      {/* Quick Price & Discount Modal */}
      {pricingProduct && (
        <div className="admin-modal-backdrop" onClick={() => setPricingProduct(null)}>
          <div className="admin-modal admin-modal--sm" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__head">
              <div>
                <span className="admin-mono-tag">DYNAMIC PRICING</span>
                <h2>{pricingProduct.name}</h2>
              </div>
              <button type="button" className="admin-icon-btn" onClick={() => setPricingProduct(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="admin-modal__body">
              <label className="admin-field">
                <span>REGULAR PRICE (₦)</span>
                <input
                  type="number"
                  min="1"
                  value={quickPrice}
                  onChange={(e) => handleQuickPricingChange('price', e.target.value)}
                />
              </label>

              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>DISCOUNT %</span>
                  <input
                    type="number"
                    min="0"
                    max="95"
                    placeholder="e.g. 20"
                    value={quickDiscountPct}
                    onChange={(e) => handleQuickPricingChange('discount', e.target.value)}
                  />
                </label>

                <label className="admin-field">
                  <span>SALE PRICE (₦)</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="Auto or manual"
                    value={quickSalePrice}
                    onChange={(e) => handleQuickPricingChange('sale', e.target.value)}
                  />
                </label>
              </div>

              <div className="pricing-preview">
                <span>PUBLIC DISPLAY:</span>
                {quickSalePrice && Number(quickSalePrice) < Number(quickPrice) ? (
                  <strong>
                    {formatNaira(quickSalePrice)} (was {formatNaira(quickPrice)}, -{quickDiscountPct}%)
                  </strong>
                ) : (
                  <strong>{formatNaira(quickPrice)}</strong>
                )}
              </div>

              <div className="modal-foot-actions">
                <button
                  type="button"
                  disabled={saving}
                  className="admin-btn admin-btn--outline"
                  onClick={() => saveQuickPricing(true)}
                >
                  REMOVE DISCOUNT
                </button>
                <button
                  type="button"
                  disabled={saving}
                  className="admin-btn admin-btn--crimson"
                  onClick={() => saveQuickPricing(false)}
                >
                  {saving ? 'SAVING...' : 'APPLY PRICING'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Create/Edit Product Modal */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="admin-modal admin-modal--lg" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__head">
              <div>
                <span className="admin-mono-tag">CATALOG RECORD</span>
                <h2>{editingId ? 'EDIT PRODUCT' : 'CREATE NEW PRODUCT'}</h2>
              </div>
              <button type="button" className="admin-icon-btn" onClick={() => setModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <form className="admin-modal__body" onSubmit={handleSave}>
              {error && <div className="admin-alert admin-alert--error">{error}</div>}

              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>PRODUCT NAME *</span>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. MONOLITH 500GSM HOODIE"
                  />
                </label>

                <label className="admin-field">
                  <span>CATEGORY</span>
                  <select
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>COLLECTION</span>
                  <select
                    value={form.collection_id}
                    onChange={(e) => setForm({ ...form, collection_id: e.target.value })}
                  >
                    <option value="">None</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="admin-field">
                  <span>STOCK QUANTITY *</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  />
                </label>
              </div>

              <div className="admin-grid-3">
                <label className="admin-field">
                  <span>PRICE (₦) *</span>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.price}
                    onChange={(e) => handlePriceFieldChange('price', e.target.value)}
                  />
                </label>

                <label className="admin-field">
                  <span>DISCOUNT (%)</span>
                  <input
                    type="number"
                    min="0"
                    max="95"
                    value={form.discount_percent}
                    onChange={(e) => handlePriceFieldChange('discount_percent', e.target.value)}
                    placeholder="0"
                  />
                </label>

                <label className="admin-field">
                  <span>SALE PRICE (₦)</span>
                  <input
                    type="number"
                    min="0"
                    value={form.sale_price}
                    onChange={(e) => handlePriceFieldChange('sale_price', e.target.value)}
                    placeholder="Optional"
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

              <label className="admin-field">
                <span>FABRIC / SPECIFICATION DETAILS</span>
                <input
                  type="text"
                  value={form.fabric_details}
                  onChange={(e) => setForm({ ...form, fabric_details: e.target.value })}
                  placeholder="e.g. 100% Heavyweight Cotton • 500 GSM"
                />
              </label>

              {/* Sizes */}
              <div className="admin-field">
                <span>AVAILABLE SIZES</span>
                <div className="chip-picker">
                  {QUICK_SIZES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`chip-toggle ${form.sizes.includes(s) ? 'is-on' : ''}`}
                      onClick={() => toggleSize(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="inline-add-row">
                  <input
                    type="text"
                    value={newSizeInput}
                    onChange={(e) => setNewSizeInput(e.target.value)}
                    placeholder="Add custom size"
                  />
                  <button type="button" className="admin-btn admin-btn--outline admin-btn--sm" onClick={addCustomSize}>
                    ADD
                  </button>
                </div>
              </div>

              {/* Colors */}
              <div className="admin-field">
                <span>AVAILABLE COLOURS</span>
                <div className="chip-picker">
                  {form.colors.map((c) => (
                    <span className="chip-tag" key={c}>
                      {c}
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            colors: prev.colors.filter((x) => x !== c),
                          }))
                        }
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="inline-add-row">
                  <input
                    type="text"
                    value={newColorInput}
                    onChange={(e) => setNewColorInput(e.target.value)}
                    placeholder="e.g. Bone White, Crimson"
                  />
                  <button type="button" className="admin-btn admin-btn--outline admin-btn--sm" onClick={addColor}>
                    ADD COLOUR
                  </button>
                </div>
              </div>

              {/* Multi-Image Upload, Replace & Reorder */}
              <div className="admin-field">
                <span>PRODUCT PICTURES (UPLOAD MULTIPLE, REPLACE OR REORDER)</span>
                <div className="image-upload-bar">
                  <label className="admin-btn admin-btn--outline admin-btn--sm">
                    <Upload size={14} /> {uploading ? 'UPLOADING...' : 'UPLOAD PICTURES'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      onChange={(e) => handleUploadImages(e.target.files)}
                    />
                  </label>
                  <div className="inline-add-row">
                    <input
                      type="text"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      placeholder="Or paste image URL..."
                    />
                    <button
                      type="button"
                      className="admin-btn admin-btn--outline admin-btn--sm"
                      onClick={() => {
                        if (!imageUrlInput.trim()) return;
                        setForm((prev) => ({ ...prev, images: [...prev.images, imageUrlInput.trim()] }));
                        setImageUrlInput('');
                      }}
                    >
                      ADD URL
                    </button>
                  </div>
                </div>

                <div className="admin-images-grid">
                  {form.images.map((img, idx) => (
                    <div className="admin-img-tile" key={`${img}-${idx}`}>
                      <img src={resolveMediaUrl(img)} alt={`Product ${idx + 1}`} />
                      <div className="admin-img-tile__bar">
                        <button
                          type="button"
                          onClick={() => moveImage(idx, -1)}
                          disabled={idx === 0}
                          title="Move left"
                        >
                          <ArrowLeft size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(idx, 1)}
                          disabled={idx === form.images.length - 1}
                          title="Move right"
                        >
                          <ArrowRight size={12} />
                        </button>
                        <label title="Replace picture" className="replace-icon-lbl">
                          <RefreshCw size={12} />
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={(e) => handleUploadImages(e.target.files, idx)}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              images: prev.images.filter((_, i) => i !== idx),
                            }))
                          }
                          title="Remove"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Flags */}
              <div className="flags-checkbox-row">
                <label>
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  />
                  <span>Featured Product</span>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={form.new_arrival}
                    onChange={(e) => setForm({ ...form, new_arrival: e.target.checked })}
                  />
                  <span>New Arrival</span>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={form.sold_out}
                    onChange={(e) => setForm({ ...form, sold_out: e.target.checked })}
                  />
                  <span>Mark as Sold Out</span>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={form.published}
                    onChange={(e) => setForm({ ...form, published: e.target.checked })}
                  />
                  <span>Published on Store</span>
                </label>
              </div>

              <div className="modal-foot-actions">
                <button
                  type="button"
                  className="admin-btn admin-btn--outline"
                  onClick={() => setModalOpen(false)}
                >
                  CANCEL
                </button>
                <button type="submit" disabled={saving} className="admin-btn admin-btn--crimson">
                  {saving ? 'SAVING...' : editingId ? 'UPDATE PRODUCT' : 'CREATE PRODUCT'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
