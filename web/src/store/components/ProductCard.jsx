import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import PriceDisplay from './PriceDisplay';
import { resolveMediaUrl } from '../../shared/api';
import { useCart } from '../context/CartContext';

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const [hovered, setHovered] = useState(false);

  const primaryImg = resolveMediaUrl(product.images?.[0] || '');
  const secondaryImg = resolveMediaUrl(product.images?.[1] || product.images?.[0] || '');
  const activeImg = hovered && secondaryImg ? secondaryImg : primaryImg;

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(product, {
      size: product.sizes?.[0] || 'Standard',
      color: product.colors?.[0] || 'Default',
      quantity: 1,
    });
  };

  return (
    <article
      className={`product-card ${product.sold_out ? 'product-card--sold-out' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Link to={`/product/${product.slug}`} className="product-card__media">
        {activeImg ? (
          <img src={activeImg} alt={product.name} loading="lazy" />
        ) : (
          <div className="product-card__placeholder">SWAG THEORY</div>
        )}

        <div className="product-card__badges">
          {product.sold_out && <span className="badge badge--soldout">SOLD OUT</span>}
          {!product.sold_out && product.new_arrival && (
            <span className="badge badge--new">NEW ARRIVAL</span>
          )}
          {!product.sold_out && product.has_discount && (
            <span className="badge badge--sale">-{product.discount_percent}%</span>
          )}
        </div>

        {!product.sold_out && (
          <button
            type="button"
            className="product-card__quick-add"
            onClick={handleQuickAdd}
            aria-label={`Quick add ${product.name}`}
          >
            <Plus size={15} /> QUICK ADD ({product.sizes?.[0] || 'STD'})
          </button>
        )}
      </Link>

      <div className="product-card__body">
        <div className="product-card__meta">
          <span>{product.category_name || 'ARCHIVE'}</span>
          {product.sizes?.length > 0 && <span>{product.sizes.join(' · ')}</span>}
        </div>

        <Link to={`/product/${product.slug}`} className="product-card__title">
          {product.name}
        </Link>

        <div className="product-card__price-row">
          <PriceDisplay
            price={product.price}
            salePrice={product.sale_price}
            discountPercent={product.discount_percent}
            showBadge={product.has_discount}
          />
        </div>
      </div>
    </article>
  );
}
