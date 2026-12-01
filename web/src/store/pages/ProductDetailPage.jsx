import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, ZoomIn, X, ShieldCheck, Truck } from 'lucide-react';
import { storeApi, resolveMediaUrl } from '../../shared/api';
import { useCart } from '../context/CartContext';
import PriceDisplay from '../components/PriceDisplay';
import ProductCard from '../components/ProductCard';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const { addItem } = useCart();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [zoomPos, setZoomPos] = useState({ active: false, x: 50, y: 50 });
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setActiveImageIdx(0);
    setQuantity(1);

    storeApi
      .getProduct(slug)
      .then((res) => {
        if (cancelled) return;
        setProduct(res.product);
        setRelated(res.related || []);
        setSelectedSize(res.product.sizes?.[0] || 'Standard');
        setSelectedColor(res.product.colors?.[0] || 'Default');
        setError('');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Product not found.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomPos({ active: true, x, y });
  };

  if (loading) {
    return (
      <div className="pdp-page">
        <div className="pdp-skeleton">Loading piece...</div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="pdp-page">
        <div className="empty-state">
          <h2>PIECE NOT FOUND</h2>
          <p>{error || 'This item is unavailable or removed.'}</p>
          <Link to="/shop" className="btn btn--crimson">
            RETURN TO SHOP
          </Link>
        </div>
      </div>
    );
  }

  const images = product.images?.length ? product.images : ['/uploads/seed/hero-campaign.jpg'];
  const currentImg = resolveMediaUrl(images[activeImageIdx] || images[0]);

  const handleAdd = () => {
    if (product.sold_out) return;
    addItem(product, {
      size: selectedSize || product.sizes?.[0] || 'Standard',
      color: selectedColor || product.colors?.[0] || 'Default',
      quantity,
    });
  };

  return (
    <div className="pdp-page">
      <div className="pdp-breadcrumb">
        <Link to="/shop" className="back-link">
          <ArrowLeft size={15} /> BACK TO SHOP
        </Link>
        <span>
          {product.category_name && (
            <Link to={`/shop?category=${product.category_slug}`}>
              {product.category_name.toUpperCase()}
            </Link>
          )}
          {product.collection_title && ` / ${product.collection_title}`}
        </span>
      </div>

      <div className="pdp-grid">
        {/* Gallery with Interactive Zoom */}
        <div className="pdp-gallery">
          {images.length > 1 && (
            <div className="pdp-thumbs">
              {images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  className={`pdp-thumb ${idx === activeImageIdx ? 'is-active' : ''}`}
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`View image ${idx + 1}`}
                >
                  <img src={resolveMediaUrl(img)} alt={`${product.name} angle ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}

          <div
            className="pdp-main-stage"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setZoomPos((z) => ({ ...z, active: false }))}
            onClick={() => setLightboxOpen(true)}
          >
            <img
              src={currentImg}
              alt={product.name}
              style={
                zoomPos.active
                  ? {
                      transform: 'scale(1.65)',
                      transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                    }
                  : undefined
              }
            />
            <span className="pdp-zoom-hint">
              <ZoomIn size={14} /> HOVER TO ZOOM · CLICK TO EXPAND
            </span>
            {product.sold_out && <span className="pdp-soldout-ribbon">SOLD OUT</span>}
          </div>
        </div>

        {/* Details & Configuration */}
        <div className="pdp-details">
          <div className="pdp-flags">
            {product.new_arrival && <span className="badge badge--new">NEW ARRIVAL</span>}
            {product.featured && <span className="badge badge--outline">FEATURED</span>}
            {product.sold_out ? (
              <span className="badge badge--soldout">SOLD OUT</span>
            ) : product.stock <= 5 ? (
              <span className="badge badge--warn">ONLY {product.stock} LEFT</span>
            ) : (
              <span className="badge badge--stock">IN STOCK ({product.stock})</span>
            )}
          </div>

          <h1 className="pdp-title">{product.name}</h1>

          <div className="pdp-price-wrap">
            <PriceDisplay
              price={product.price}
              salePrice={product.sale_price}
              discountPercent={product.discount_percent}
              size="lg"
            />
          </div>

          <p className="pdp-description">{product.description}</p>
          {product.fabric_details && (
            <div className="pdp-fabric">
              <span>SPECIFICATION</span>
              <p>{product.fabric_details}</p>
            </div>
          )}

          {/* Size Selector */}
          {product.sizes?.length > 0 && (
            <div className="pdp-option-block">
              <div className="pdp-option-label">
                <span>SELECT SIZE</span>
                <strong>{selectedSize}</strong>
              </div>
              <div className="pdp-option-grid">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={product.sold_out}
                    className={`size-btn ${selectedSize === s ? 'is-active' : ''}`}
                    onClick={() => setSelectedSize(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Colour Selector */}
          {product.colors?.length > 0 && (
            <div className="pdp-option-block">
              <div className="pdp-option-label">
                <span>SELECT COLOUR</span>
                <strong>{selectedColor}</strong>
              </div>
              <div className="pdp-option-grid">
                {product.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    disabled={product.sold_out}
                    className={`color-btn ${selectedColor === c ? 'is-active' : ''}`}
                    onClick={() => setSelectedColor(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity + Add to Cart */}
          <div className="pdp-purchase-row">
            <div className="qty-stepper qty-stepper--lg">
              <button
                type="button"
                disabled={product.sold_out || quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <Minus size={15} />
              </button>
              <span>{quantity}</span>
              <button
                type="button"
                disabled={product.sold_out || quantity >= product.stock}
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                aria-label="Increase quantity"
              >
                <Plus size={15} />
              </button>
            </div>

            <button
              type="button"
              className={`btn btn--lg btn--full ${product.sold_out ? 'btn--disabled' : 'btn--crimson'}`}
              disabled={product.sold_out}
              onClick={handleAdd}
            >
              {product.sold_out ? 'SOLD OUT — UNAVAILABLE' : 'ADD TO BAG'}
            </button>
          </div>

          <div className="pdp-guarantees">
            <div>
              <Truck size={16} />
              <span>Nationwide Nigerian dispatch (Lagos 24–48h, Interstate 2–5 days)</span>
            </div>
            <div>
              <ShieldCheck size={16} />
              <span>Verified PalmPay transfer checkout with order tracking</span>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="editorial-section pdp-related">
          <div className="section-head">
            <div>
              <span className="eyebrow-mono">COMPLETE THE LOOK</span>
              <h2>RELATED PIECES</h2>
            </div>
          </div>
          <div className="product-grid">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Lightbox Modal */}
      {lightboxOpen && (
        <div className="lightbox-backdrop" onClick={() => setLightboxOpen(false)}>
          <button
            type="button"
            className="lightbox-close"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close expanded image"
          >
            <X size={24} />
          </button>
          <img
            src={currentImg}
            alt={product.name}
            className="lightbox-img"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
