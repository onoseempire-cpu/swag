import React from 'react';
import { useStoreData } from '../context/StoreDataContext';

export default function PolicyPage() {
  const { settings } = useStoreData();

  return (
    <div className="policy-page">
      <div className="policy-inner">
        <span className="eyebrow-mono eyebrow-mono--crimson">SWAG THEORY // HOUSE STANDARDS</span>
        <h1>POLICIES & DISPATCH</h1>

        <section id="shipping" className="policy-block">
          <h2>SHIPPING & DELIVERY</h2>
          <p>{settings.policy_shipping || settings.delivery_info}</p>
        </section>

        <section id="payment" className="policy-block">
          <h2>BANK TRANSFER & MANUAL VERIFICATION</h2>
          <p>{settings.payment_instructions}</p>
        </section>

        <section id="returns" className="policy-block">
          <h2>RETURNS & EXCHANGES</h2>
          <p>{settings.policy_returns}</p>
        </section>

        <section id="privacy" className="policy-block">
          <h2>PRIVACY & CLIENT DATA</h2>
          <p>{settings.policy_privacy}</p>
        </section>
      </div>
    </div>
  );
}
