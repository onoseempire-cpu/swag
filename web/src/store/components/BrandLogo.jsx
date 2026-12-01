import React from 'react';

export default function BrandLogo({ size = 'md', stacked = false, showTag = false }) {
  return (
    <span className={`brand-lockup brand-lockup--${size} ${stacked ? 'brand-lockup--stacked' : ''}`}>
      <span className="brand-lockup__words">
        <span className="brand-lockup__swag">SWAG</span>
        <span className="brand-lockup__divider" aria-hidden="true" />
        <span className="brand-lockup__theory">THEORY</span>
      </span>
      {showTag && <span className="brand-lockup__tag">ST // EST. 26</span>}
    </span>
  );
}
