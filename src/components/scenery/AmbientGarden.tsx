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
      <div className="absolute inset-0" style={{ opacity: "var(--sc-petals)" }}>
        {PETALS.map((p) => (
          <svg
            key={p.left}
            className="floaty"
            viewBox="0 0 20 20"
            width={p.size}
            height={p.size}
            style={{
              left: `${p.left}%`,
              animationDuration: `${p.time}s`,
              animationDelay: `${p.delay}s`,
            }}
          >
            <path d="M10 1C18 6 18 15 10 19 2 15 2 6 10 1Z" fill={`var(--bloom-${p.c})`} />
          </svg>
        ))}
      </div>
      <div className="absolute inset-0" style={{ opacity: "var(--sc-snow)" }}>
        {PETALS.map((p) => (
          <svg
            key={p.left}
            className="floaty"
            viewBox="0 0 20 20"
            width={p.size}
            height={p.size}
            style={{
              left: `${(p.left + 9) % 100}%`,
              animationDuration: `${p.time + 6}s`,
              animationDelay: `${p.delay - 4}s`,
            }}
          >
            <path
              d="M10 1V19M2 5.5 18 14.5M18 5.5 2 14.5"
              stroke="var(--tree-2)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        ))}
      </div>
      <div className="absolute inset-0" style={{ opacity: "var(--sc-fireflies)" }}>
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
