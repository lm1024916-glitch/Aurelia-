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
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const paint = (name: string) => `url(#${name}${uid})`;

  // The whole drawing sways as one sheet; nothing inside the svg is animated in a loop.
  return (
    <div className={`aspect-[3/4] ${className}`}>
      {complete && (
        <svg viewBox="0 0 240 320" aria-hidden="true" className="halo-breathe absolute inset-0 h-full w-full">
          <circle cx="120" cy="112" r="108" fill="var(--orb-halo)" />
        </svg>
      )}
    <svg
      viewBox="0 0 240 320"
      role="img"
      aria-label={
        total === 0
          ? "No tasks planned yet"
          : `${done} of ${total} tasks finished today`
      }
      className="sway relative h-full w-full"
      style={{ animationDuration: "7s" }}
    >
      <defs>
        {PETAL_COLORS.map((color, i) => (
          <linearGradient key={color} id={`p${i}${uid}`} x1="0.2" y1="0" x2="0.75" y2="1">
            <stop offset="0" stopColor={`color-mix(in srgb, var(${color}) 62%, #fff)`} />
            <stop offset="0.5" stopColor={`var(${color})`} />
            <stop offset="1" stopColor={`color-mix(in srgb, var(${color}) 72%, #3a0f2c)`} />
          </linearGradient>
        ))}
        <linearGradient id={`stem${uid}`}>
          <stop offset="0" stopColor="color-mix(in srgb, var(--leaf) 80%, #fff)" />
          <stop offset="1" stopColor="var(--leaf-deep)" />
        </linearGradient>
        <linearGradient id={`leaf${uid}`} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="color-mix(in srgb, var(--leaf) 66%, #eaffb0)" />
          <stop offset="0.55" stopColor="var(--leaf)" />
          <stop offset="1" stopColor="var(--leaf-deep)" />
        </linearGradient>
        <radialGradient id={`ring${uid}`} cx="0.36" cy="0.3" r="0.85">
          <stop offset="0" stopColor="color-mix(in srgb, var(--bloom-2) 45%, #fff)" />
          <stop offset="0.6" stopColor="var(--bloom-2)" />
          <stop offset="1" stopColor="color-mix(in srgb, var(--bloom-2) 68%, #7a3300)" />
        </radialGradient>
      </defs>
      <g>
        <path d="M115 320C124 270 107 230 116 150H124C117 230 135 270 126 320Z" fill={paint("stem")} />
        <path d="M121 276C152 272 176 248 182 216 150 220 126 242 121 276Z" fill={paint("leaf")} />
        <path d="M121 276C140 262 160 244 182 216M133 262 140 243M146 250 157 229M137 260 156 257M150 247 170 241" fill="none" stroke="var(--leaf-deep)" strokeOpacity="0.55" strokeWidth="1.6" />
        <path d="M118 298C90 292 68 272 62 242 92 246 114 266 118 298Z" fill={paint("leaf")} />
        <path d="M118 298C102 282 84 264 62 242M107 286 101 267M95 274 87 254M104 283 85 280M91 270 74 265" fill="none" stroke="var(--leaf-deep)" strokeOpacity="0.55" strokeWidth="1.6" />

        <g transform="translate(120 112)">
          {Array.from({ length: petals }, (_, i) => {
            const isOpen = i < open;
            return (
              <g key={i} transform={`rotate(${(360 / petals) * i})`}>
                <path
                  className="petal-in"
                  d="M0-26C-26-44-27-86 0-104 27-86 26-44 0-26Z"
                  fill={isOpen ? paint(`p${i % 4}`) : "color-mix(in srgb, var(--bg-surface) 70%, var(--sky-3))"}
                  stroke={isOpen ? "rgba(255,255,255,0.65)" : "var(--border-strong)"}
                  strokeWidth="2.5"
                  strokeDasharray={isOpen ? undefined : "5 5"}
                  style={{
                    transform: `scale(${isOpen ? 1 : 0.84})`,
                    transitionDelay: `${i * 45}ms`,
                  }}
                />
                {isOpen && (
                  <g fill="none" strokeLinecap="round">
                    <path d="M0-46V-92M-6-46C-13-60-14-74-9-86M6-46C13-60 14-74 9-86" stroke="#5b1236" strokeOpacity="0.16" strokeWidth="1.5" />
                    <path d="M-15-54C-19-70-16-86-6-95" stroke="#fff" strokeOpacity="0.6" strokeWidth="3" />
                  </g>
                )}
              </g>
            );
          })}
          <circle r="46" cy="3" fill="#2b0f2e" fillOpacity="0.16" />
          <circle r="45" fill={paint("ring")} />
          {Array.from({ length: 24 }, (_, i) => (
            <circle key={i} cy="-41.5" r="1.7" fill="#fff" fillOpacity={i % 2 ? 0.7 : 0.35} transform={`rotate(${i * 15})`} />
          ))}
          <circle r="38" fill="var(--bg-surface)" />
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
    </div>
  );
}
