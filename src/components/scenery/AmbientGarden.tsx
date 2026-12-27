import React from "react";

/** Slow petals, snow or fireflies behind the whole app. The theme decides which. */
const PETALS = [
  { left: 6, size: 15, time: 26, delay: -3, c: 1 },
  { left: 21, size: 11, time: 33, delay: -19, c: 4 },
  { left: 38, size: 13, time: 29, delay: -11, c: 2 },
  { left: 55, size: 10, time: 36, delay: -27, c: 3 },
  { left: 71, size: 14, time: 31, delay: -7, c: 4 },
  { left: 88, size: 12, time: 27, delay: -22, c: 1 },
];

const FIREFLIES = [
  [8, 24], [22, 66], [41, 38], [58, 82], [73, 30], [86, 58], [94, 84], [33, 90],
];

export function AmbientGarden() {
  return (
    <div className="ambient" aria-hidden="true">
      <div className="glow-drift" />
      <div className="show-petals absolute inset-0">
        {PETALS.map((p, i) => (
          <span key={p.left} className="floaty" style={drift(p)}>
            <svg className="tumble" viewBox="0 0 24 20" width={p.size * 1.3} height={p.size} style={{ animationDelay: `${i * -1.3}s` }}>
              <path d="M1 10C5 1 16 0 23 8 20 18 7 20 1 10Z" fill={`var(--bloom-${p.c})`} />
              <path d="M1 10C5 1 16 0 23 8 16 5 8 6 1 10Z" fill="#fff" fillOpacity="0.38" />
              <path d="M2 10C9 8 15 8 21 9" fill="none" stroke="#5b1f33" strokeOpacity="0.18" strokeWidth="0.8" />
            </svg>
          </span>
        ))}
      </div>
      <div className="show-snow absolute inset-0">
        {[...PETALS, ...PETALS].map((p, i) => (
          <span
            key={i}
            className="floaty"
            style={drift({ ...p, left: (p.left * (i > 5 ? 0.83 : 1) + 9 + i * 2) % 100, time: p.time + 6, delay: p.delay - i * 3 })}
          >
            <span className="flake" style={{ width: p.size * (i % 3 ? 0.42 : 0.8), height: p.size * (i % 3 ? 0.42 : 0.8) }} />
          </span>
        ))}
      </div>
      <div className="show-fireflies absolute inset-0">
        {FIREFLIES.map(([x, y], i) => (
          <span
            key={x}
            className="firefly"
            style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 1.7}s` }}
          />
        ))}
      </div>
    </div>
  );
}

const drift = (p: { left: number; time: number; delay: number }) => ({
  left: `${p.left}%`,
  animationDuration: `${p.time}s`,
  animationDelay: `${p.delay}s`,
});
