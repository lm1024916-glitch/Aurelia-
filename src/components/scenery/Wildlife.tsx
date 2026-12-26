import React from "react";

/**
 * Small creatures that live in a landscape. Which ones appear depends on the
 * theme (see the --show-* variables in globals.css): butterflies and birds by
 * day, fireflies at night. Every animation here is transform or opacity only.
 */
const BUTTERFLIES = [
  { left: 14, bottom: 3.6, size: 28, time: 19, delay: -4, c: 1, d: 3 },
  { left: 46, bottom: 4.8, size: 22, time: 23, delay: -13, c: 4, d: 2 },
  { left: 70, bottom: 3, size: 25, time: 21, delay: -9, c: 3, d: 1 },
];

const FLOCK = [
  { x: 0, y: 0, s: 1, d: 0 },
  { x: 30, y: 13, s: 0.8, d: -0.3 },
  { x: -26, y: 17, s: 0.72, d: -0.55 },
];

const FIREFLIES = [
  { left: 12, bottom: 4 },
  { left: 31, bottom: 7 },
  { left: 52, bottom: 3.5 },
  { left: 68, bottom: 6.5 },
  { left: 87, bottom: 5 },
];

export function Wildlife({ calm = false }: { calm?: boolean }) {
  return (
    <>
      <div className="flock show-birds">
        {FLOCK.map((b) => (
          <svg
            key={b.x}
            className="bird"
            viewBox="0 0 28 12"
            width={26 * b.s}
            height={11 * b.s}
            style={{ marginLeft: b.x, top: b.y, animationDelay: `${b.d}s` }}
          >
            <path
              d="M1 3C6 0 11 3 14 9 17 3 22 0 27 3"
              fill="none"
              stroke="var(--text-primary)"
              strokeOpacity="0.62"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ))}
      </div>

      {/* Butterflies shelter from rain and mist */}
      {!calm && (
        <div className="show-butterflies">
          {BUTTERFLIES.map((b) => (
            <span
              key={b.left}
              className="flutter"
              style={{
                left: `${b.left}%`,
                bottom: `${b.bottom}rem`,
                animationDuration: `${b.time}s`,
                animationDelay: `${b.delay}s`,
              }}
            >
              <svg className="flap" viewBox="0 0 40 36" width={b.size} height={b.size * 0.9}>
                <path d="M19 17C12 1 1 1 2 11 3 19 12 20 19 17ZM21 17C28 1 39 1 38 11 37 19 28 20 21 17Z" fill={`var(--bloom-${b.c})`} />
                <path d="M19 18C10 19 6 27 11 32 16 34 19 26 19 18ZM21 18C30 19 34 27 29 32 24 34 21 26 21 18Z" fill={`var(--bloom-${b.d})`} />
                <path d="M20 11V28M20 11C19 7 17 5 15 4M20 11C21 7 23 5 25 4" stroke="#4a2b3f" strokeWidth="2" strokeLinecap="round" fill="none" />
              </svg>
            </span>
          ))}
        </div>
      )}

      <div className="show-fireflies">
        {FIREFLIES.map((f, i) => (
          <span
            key={f.left}
            className="firefly"
            style={{
              left: `${f.left}%`,
              bottom: `${f.bottom}rem`,
              animationDelay: `${i * -1.9}s`,
            }}
          />
        ))}
      </div>
    </>
  );
}
