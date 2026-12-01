import React, { useEffect } from 'react';

export default function OpeningIntro({ active, onComplete }) {
  useEffect(() => {
    if (!active) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onComplete();
      return;
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onComplete();
    };
    window.addEventListener('keydown', onKeyDown);

    // Total choreography duration ~1.65s before curtain lift reveals staircase hero
    const timer = setTimeout(() => {
      onComplete();
    }, 1650);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [active, onComplete]);

  if (!active) return null;

  return (
    <div className="opening-curtain" role="dialog" aria-label="SWAG THEORY brand reveal">
      <div className="opening-curtain__grid" aria-hidden="true" />
      <div className="opening-curtain__stage">
        <div className="opening-curtain__meta">
          <span>CAMPAIGN 01 // ARCHITECTURAL STREETWEAR</span>
        </div>
        <div className="opening-curtain__lockup">
          <span className="opening-word-mask">
            <span className="opening-word opening-word--swag">SWAG</span>
          </span>
          <span className="opening-slash" aria-hidden="true" />
          <span className="opening-word-mask">
            <span className="opening-word opening-word--theory">THEORY</span>
          </span>
        </div>
        <div className="opening-curtain__line" aria-hidden="true" />
        <p className="opening-curtain__sub">WHERE STYLE MEETS ATTITUDE.</p>
      </div>

      <button type="button" className="opening-skip-btn" onClick={onComplete}>
        SKIP INTRO [ESC]
      </button>
    </div>
  );
}
