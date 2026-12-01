import React from 'react';
import { formatNaira } from '../../shared/format';

export default function PriceDisplay({
  price,
  salePrice,
  discountPercent,
  size = 'md',
  showBadge = true,
}) {
  const original = Number(price || 0);
  const sale = salePrice !== null && salePrice !== undefined ? Number(salePrice) : null;
  const hasDiscount = sale !== null && sale > 0 && sale < original;
  const pct = hasDiscount
    ? discountPercent || Math.round(((original - sale) / original) * 100)
    : 0;

  if (!hasDiscount) {
    return (
      <div className={`price-stack price-stack--${size}`}>
        <span className="price-current">{formatNaira(original)}</span>
      </div>
    );
  }

  return (
    <div className={`price-stack price-stack--${size}`} key={`${original}-${sale}`}>
      <span className="price-current price-current--discounted">{formatNaira(sale)}</span>
      <span className="price-original-wrap" aria-label={`Original price ${formatNaira(original)}`}>
        <span>{formatNaira(original)}</span>
        <span className="price-original-strike" aria-hidden="true" />
      </span>
      {showBadge && pct > 0 && <span className="discount-pill">-{pct}% OFF</span>}
    </div>
  );
}
