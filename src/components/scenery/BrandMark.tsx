import React from "react";

/** Aurelia's blossom. */
export function BrandMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className={`shrink-0 ${className}`}>
      {[0, 60, 120, 180, 240, 300].map((r, i) => (
        <path
          key={r}
          d="M24 23C16 17 16 6 24 2 32 6 32 17 24 23Z"
          fill={i % 2 === 0 ? "var(--accent-primary)" : "var(--accent-bright)"}
          transform={`rotate(${r} 24 24)`}
        />
      ))}
      <circle cx="24" cy="24" r="6.5" fill="var(--bloom-2)" />
      <circle cx="24" cy="24" r="2.6" fill="var(--accent-primary-ink)" fillOpacity="0.85" />
    </svg>
  );
}
