import React, { useState, useEffect } from 'react';
import { getCountdownParts } from '../../shared/format';

export default function CountdownTimer({ launchDate }) {
  const [parts, setParts] = useState(() => getCountdownParts(launchDate));

  useEffect(() => {
    setParts(getCountdownParts(launchDate));
    const timer = setInterval(() => {
      setParts(getCountdownParts(launchDate));
    }, 1000);
    return () => clearInterval(timer);
  }, [launchDate]);

  if (parts.expired) {
    return <div className="countdown-live">DROP WINDOW ACTIVE</div>;
  }

  const cells = [
    { label: 'DAYS', value: String(parts.days).padStart(2, '0') },
    { label: 'HRS', value: String(parts.hours).padStart(2, '0') },
    { label: 'MIN', value: String(parts.minutes).padStart(2, '0') },
    { label: 'SEC', value: String(parts.seconds).padStart(2, '0') },
  ];

  return (
    <div className="countdown-grid" role="timer" aria-label="Collection launch countdown">
      {cells.map((cell) => (
        <div className="countdown-cell" key={cell.label}>
          <span className="countdown-val">{cell.value}</span>
          <span className="countdown-lbl">{cell.label}</span>
        </div>
      ))}
    </div>
  );
}
