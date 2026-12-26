import React from "react";

const MIN_PETALS = 6;
const MAX_PETALS = 12;
const PETAL_COLORS = ["--bloom-1", "--bloom-2", "--petal-3", "--bloom-4"];

/**
 * The day drawn as one flower: a petal opens for every task you finish.
 * Between 6 and 12 tasks each petal is one task; outside that range the petals
 * show the same proportion.
 */
export function DayFlower({
  total,
  done,
  className = "",
}: {
  total: number;
  done: number;
  className?: string;
}) {
  const petals = Math.min(MAX_PETALS, Math.max(MIN_PETALS, total));
  const open = total === 0 ? 0 : Math.round((done / total) * petals);
  const complete = total > 0 && done >= total;

  return (
    <svg
      viewBox="0 0 240 320"
      role="img"
      aria-label={
        total === 0
          ? "No tasks planned yet"
          : `${done} of ${total} tasks finished today`
      }
      className={className}
    >
      <g className="sway" style={{ animationDuration: "7s" }}>
        <path d="M120 320C130 270 112 230 120 150" fill="none" stroke="var(--leaf-deep)" strokeWidth="9" strokeLinecap="round" />
        <path d="M121 276C152 272 176 248 182 216 150 220 126 242 121 276Z" fill="var(--leaf)" />
        <path d="M121 276C140 262 160 244 182 216" fill="none" stroke="var(--leaf-deep)" strokeWidth="2.5" />
        <path d="M118 298C90 292 68 272 62 242 92 246 114 266 118 298Z" fill="var(--leaf)" />
        <path d="M118 298C102 282 84 264 62 242" fill="none" stroke="var(--leaf-deep)" strokeWidth="2.5" />

        <g transform="translate(120 112)">
          {complete && <circle r="108" fill="var(--orb-halo)" className="twinkle" />}
          {Array.from({ length: petals }, (_, i) => {
            const isOpen = i < open;
            return (
              <g key={i} transform={`rotate(${(360 / petals) * i})`}>
                <path
                  className="petal-in"
                  d="M0-26C-26-44-27-86 0-104 27-86 26-44 0-26Z"
                  fill={isOpen ? `var(${PETAL_COLORS[i % 4]})` : "color-mix(in srgb, var(--bg-surface) 70%, var(--sky-3))"}
                                    stroke={isOpen ? "rgba(255,255,255,0.65)" : "var(--border-strong)"}
                  strokeWidth="2.5"
                  strokeDasharray={isOpen ? undefined : "5 5"}
                  style={{
                    transform: `scale(${isOpen ? 1 : 0.84})`,
                    transitionDelay: `${i * 45}ms`,
                  }}
                />
              </g>
            );
          })}
          <circle r="42" fill="var(--bg-surface)" stroke="var(--bloom-2)" strokeWidth="6" />
          <text
            textAnchor="middle"
            y={total === 0 ? 6 : 4}
            fill="var(--text-primary)"
            fontSize={total === 0 ? 17 : 29}
            fontWeight="700"
            fontFamily="var(--font-sans)"
          >
            {total === 0 ? "Plan" : `${done}/${total}`}
          </text>
          {total > 0 && (
            <text textAnchor="middle" y="22" fill="var(--text-secondary)" fontSize="14" fontWeight="600" fontFamily="var(--font-sans)">
              done
            </text>
          )}
        </g>
      </g>
    </svg>
  );
}
