import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStoreData } from '../context/StoreDataContext';
import ProductCard from '../components/ProductCard';

export default function ShopPage() {
  const { products, categories, collections, loading } = useStoreData();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const collection = searchParams.get('collection') || '';
  const size = searchParams.get('size') || '';
  const color = searchParams.get('color') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const featuredOnly = searchParams.get('featured') === 'true';
  const newOnly = searchParams.get('newArrival') === 'true';
  const sort = searchParams.get('sort') || 'newest';

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value) next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const clearAll = () => setSearchParams({}, { replace: true });

  const allSizes = useMemo(() => {
    const set = new Set();
    products.forEach((p) => p.sizes?.forEach((s) => set.add(s)));
    return Array.from(set);
  }, [products]);

  const allColors = useMemo(() => {
    const set = new Set();
    products.forEach((p) => p.colors?.forEach((c) => set.add(c)));
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(() => {
    let list = [...products];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category_name.toLowerCase().includes(q) ||
          p.collection_title.toLowerCase().includes(q)
      );
    }
    if (category) list = list.filter((p) => p.category_slug === category);
    if (collection) list = list.filter((p) => p.collection_slug === collection);
    if (size) list = list.filter((p) => p.sizes?.includes(size));
    if (color) list = list.filter((p) => p.colors?.includes(color));
    if (featuredOnly) list = list.filter((p) => p.featured);
    if (newOnly) list = list.filter((p) => p.new_arrival);
    if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
      list = list.filter((p) => p.effective_price >= Number(minPrice));
    }
    if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      list = list.filter((p) => p.effective_price <= Number(maxPrice));
    }

    switch (sort) {
      case 'price_asc':
        list.sort((a, b) => a.effective_price - b.effective_price);
        break;
      case 'price_desc':
        list.sort((a, b) => b.effective_price - a.effective_price);
        break;
      case 'featured':
        list.sort((a, b) => Number(b.featured) - Number(a.featured) || b.id - a.id);
        break;
      default:
        list.sort((a, b) => b.id - a.id);
        break;
    }

    return list;
  }, [products, search, category, collection, size, color, minPrice, maxPrice, featuredOnly, newOnly, sort]);

  const activeFilterCount = [
    category,
    collection,
    size,
    color,
    minPrice,
    maxPrice,
    featuredOnly ? '1' : '',
    newOnly ? '1' : '',
  ].filter(Boolean).length;

  return (
    <div className="shop-page">
      <div className="shop-header">
        <div>
          <span className="eyebrow-mono">SWAG THEORY // CATALOG</span>
          <h1>ALL GARMENTS</h1>
        </div>
        <p className="shop-count">{filtered.length} PIECES AVAILABLE</p>
      </div>

      {/* Top quick category strip + search + sort */}
      <div className="shop-toolbar">
        <div className="shop-cat-tabs" role="tablist" aria-label="Category filter">
          <button
            type="button"
            className={`cat-pill ${!category ? 'is-active' : ''}`}
            onClick={() => setParam('category', '')}
          >
            ALL
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`cat-pill ${category === cat.slug ? 'is-active' : ''}`}
              onClick={() => setParam('category', category === cat.slug ? '' : cat.slug)}
            >
              {cat.name.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="shop-controls">
          <div className="shop-search-box">
            <Search size={16} />
            <input
              type="text"
              value={search}
              onChange={(e) => setParam('search', e.target.value)}
              placeholder="Search pieces..."
            />
            {search && (
              <button type="button" onClick={() => setParam('search', '')} aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>

          <select
            className="shop-sort-select"
            value={sort}
            onChange={(e) => setParam('sort', e.target.value)}
            aria-label="Sort products"
          >
            <option value="newest">SORT: NEWEST</option>
            <option value="featured">SORT: FEATURED</option>
            <option value="price_asc">PRICE: LOW TO HIGH</option>
            <option value="price_desc">PRICE: HIGH TO LOW</option>
          </select>

          <button
            type="button"
            className="btn btn--outline btn--sm shop-filter-toggle"
            onClick={() => setMobileFiltersOpen((v) => !v)}
          >
            <SlidersHorizontal size={15} /> FILTERS {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
          </button>
        </div>
      </div>

      <div className="shop-layout">
        {/* Sidebar Filters */}
        <aside className={`shop-sidebar ${mobileFiltersOpen ? 'is-open' : ''}`}>
          <div className="shop-sidebar__head">
            <span>REFINE</span>
            {activeFilterCount > 0 && (
              <button type="button" className="text-btn" onClick={clearAll}>
                RESET ALL
              </button>
            )}
          </div>

          <div className="filter-group">
            <span className="filter-group__label">EDITS</span>
            <label className="filter-check">
              <input
                type="checkbox"
                checked={featuredOnly}
                onChange={(e) => setParam('featured', e.target.checked ? 'true' : '')}
              />
              <span>Featured Pieces</span>
            </label>
            <label className="filter-check">
              <input
                type="checkbox"
                checked={newOnly}
                onChange={(e) => setParam('newArrival', e.target.checked ? 'true' : '')}
              />
              <span>New Arrivals</span>
            </label>
          </div>

          <div className="filter-group">
            <span className="filter-group__label">COLLECTION</span>
            <select
              value={collection}
              onChange={(e) => setParam('collection', e.target.value)}
              className="filter-select"
            >
              <option value="">All Collections</option>
              {collections.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <span className="filter-group__label">SIZE</span>
            <div className="filter-chips">
              {allSizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`chip-btn ${size === s ? 'is-active' : ''}`}
                  onClick={() => setParam('size', size === s ? '' : s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <span className="filter-group__label">COLOUR</span>
            <div className="filter-chips">
              {allColors.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`chip-btn ${color === c ? 'is-active' : ''}`}
                  onClick={() => setParam('color', color === c ? '' : c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <span className="filter-group__label">PRICE RANGE (₦)</span>
            <div className="price-inputs">
              <input
                type="number"
                min="0"
                placeholder="Min ₦"
                value={minPrice}
                onChange={(e) => setParam('minPrice', e.target.value)}
              />
              <span>—</span>
              <input
                type="number"
                min="0"
                placeholder="Max ₦"
                value={maxPrice}
                onChange={(e) => setParam('maxPrice', e.target.value)}
              />
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="shop-results">
          {loading ? (
            <div className="skeleton-grid">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="skeleton-card" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <h3>NO GARMENTS MATCH THESE FILTERS</h3>
              <p>Try clearing a filter or searching another silhouette.</p>
              <button type="button" className="btn btn--crimson" onClick={clearAll}>
                RESET FILTERS
              </button>
            </div>
          ) : (
            <div className="product-grid product-grid--shop">
              {filtered.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
