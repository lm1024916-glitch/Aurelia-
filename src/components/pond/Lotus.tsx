import React from "react";
import type { ColorLabel } from "@/types/aurelia";

const PETALS: Record<ColorLabel, [string, string]> = {
  terracotta: ["#ff9a80", "#ffd3c4"],
  sage: ["#b9e3bd", "#eefbe9"],
  cobalt: ["#a5b8ff", "#e3e9ff"],
  amber: ["#ffcb66", "#fff0c4"],
  plum: ["#e7a3dc", "#fbe2f6"],
  slate: ["#c9d5ea", "#f6f9ff"],
};

const OUTER = "M0 2C-13-7-13-25 0-36 13-25 13-7 0 2Z";
const INNER = "M0 2C-9-5-9-17 0-25 9-17 9-5 0 2Z";

/** A lily pad with one flower: a small bud, or wide open. */
export function Lotus({
  open,
  color,
  turn = 0,
  className = "",
}: {
  open: boolean;
  color: ColorLabel;
  turn?: number;
  className?: string;
}) {
  const [petal, heart] = PETALS[color] ?? PETALS.terracotta;
  const ring = (path: string, fill: string, offset: number, wait: number) =>
    Array.from({ length: 8 }, (_, i) => (
      <path
        key={`${offset}-${i}`}
        d={path}
        fill={fill}
        stroke="rgba(60,20,50,.16)"
        strokeWidth="0.8"
        className="lotus-petal"
        style={{
          transform: `rotate(${i * 45 + offset + (open ? 0 : 40)}deg) scale(${open ? 1 : 0.3})`,
          transitionDelay: `${wait + i * 22}ms`,
        }}
      />
    ));
  return (
    <svg viewBox="-52 -52 104 104" aria-hidden className={className}>
      <g transform={`rotate(${turn})`}>
        <path d="M2 0 47-9A48 48 0 1 0 40 26Z" fill="#0b2436" fillOpacity="0.2" transform="translate(4 6)" />
        <path d="M2 0 47-9A48 48 0 1 0 40 26Z" fill="var(--pad)" />
        <path
          d="M0 0-40 12M0 0-32-28M0 0-6-43M0 0 26-34M0 0-22 36M0 0 14 42"
          stroke="var(--pad-vein)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
      {ring(OUTER, petal, 0, 0)}
      {ring(INNER, heart, 22.5, 90)}
      <circle r={open ? 6.5 : 3} fill="#f4b52e" className="lotus-heart" />
    </svg>
  );
}
