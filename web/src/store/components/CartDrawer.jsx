import React from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ArrowRight, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatNaira } from '../../shared/format';
import { resolveMediaUrl } from '../../shared/api';

export default function CartDrawer() {
  const {
    items,
    totalCount,
    subtotal,
    deliveryFee,
    freeThreshold,
    total,
    drawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeItem,
  } = useCart();
  const navigate = useNavigate();

  const remainingForFree =
    freeThreshold > 0 && subtotal < freeThreshold ? freeThreshold - subtotal : 0;

  const goToCheckout = () => {
    setDrawerOpen(false);
    navigate('/checkout');
  };

  const continueShopping = () => {
    setDrawerOpen(false);
    navigate('/shop');
  };

  return (
    <div
      className={`cart-overlay ${drawerOpen ? 'is-open' : ''}`}
      onClick={() => setDrawerOpen(false)}
      aria-hidden={!drawerOpen}
    >
      <aside
        className={`cart-drawer ${drawerOpen ? 'is-open' : ''}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Shopping bag"
      >
        <div className="cart-drawer__header">
          <div>
            <span className="eyebrow-mono">YOUR BAG</span>
            <h3>
              SELECTED PIECES <span>({totalCount})</span>
            </h3>
          </div>
          <button
            type="button"
            className="nav-icon-btn"
            aria-label="Close bag"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        {freeThreshold > 0 && items.length > 0 && (
          <div className="cart-free-bar">
            {remainingForFree > 0 ? (
              <span>
                Add <strong>{formatNaira(remainingForFree)}</strong> more for complimentary delivery
              </span>
            ) : (
              <span className="cart-free-unlocked">COMPLIMENTARY DELIVERY UNLOCKED</span>
            )}
            <div className="cart-free-track">
              <div
                className="cart-free-fill"
                style={{ width: `${Math.min(100, (subtotal / freeThreshold) * 100)}%` }}
              />
            </div>
          </div>
        )}

        <div className="cart-drawer__body">
          {items.length === 0 ? (
            <div className="cart-empty">
              <ShoppingBag size={36} strokeWidth={1.3} />
              <p>YOUR BAG IS CURRENTLY EMPTY.</p>
              <span>Explore heavyweight essentials and current archive drops.</span>
              <button type="button" className="btn btn--primary" onClick={continueShopping}>
                EXPLORE SHOP
              </button>
            </div>
          ) : (
            <ul className="cart-list">
              {items.map((item) => (
                <li
                  className="cart-item"
                  key={`${item.productId}-${item.size}-${item.color}`}
                >
                  <img
                    src={resolveMediaUrl(item.image)}
                    alt={item.name}
                    className="cart-item__img"
                  />
                  <div className="cart-item__info">
                    <div className="cart-item__top">
                      <h4>{item.name}</h4>
                      <button
                        type="button"
                        className="cart-remove-btn"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeItem(item.productId, item.size, item.color)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <div className="cart-item__meta">
                      <span>SIZE: {item.size}</span>
                      <span>COLOR: {item.color}</span>
                    </div>

                    <div className="cart-item__bottom">
                      <div className="qty-stepper">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => updateQuantity(item.productId, item.size, item.color, -1)}
                        >
                          <Minus size={13} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => updateQuantity(item.productId, item.size, item.color, 1)}
                        >
                          <Plus size={13} />
                        </button>
                      </div>

                      <div className="cart-item__price">
                        <strong>{formatNaira(item.price * item.quantity)}</strong>
                        {item.hasDiscount && (
                          <span className="cart-item__orig">
                            {formatNaira(item.originalPrice * item.quantity)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="cart-drawer__footer">
            <div className="cart-totals">
              <div>
                <span>SUBTOTAL</span>
                <span>{formatNaira(subtotal)}</span>
              </div>
              <div>
                <span>DELIVERY</span>
                <span>{deliveryFee === 0 ? 'COMPLIMENTARY' : formatNaira(deliveryFee)}</span>
              </div>
              <div className="cart-totals__grand">
                <span>TOTAL</span>
                <span>{formatNaira(total)}</span>
              </div>
            </div>

            <button type="button" className="btn btn--crimson btn--full" onClick={goToCheckout}>
              PROCEED TO CHECKOUT <ArrowRight size={16} />
            </button>
            <button type="button" className="btn btn--ghost btn--full" onClick={continueShopping}>
              CONTINUE SHOPPING
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
