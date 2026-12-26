import React from "react";

/**
 * The illustrated landscape behind Aurelia's headers.
 *
 * Every colour and every theme-specific layer (stars, aurora, peaks, petals…) is
 * driven by the CSS variables in globals.css, so a scene inside any element with
 * a `data-theme` attribute paints that theme. Purely decorative: aria-hidden.
 */
export type SceneProp =
  | "none"
  | "cottage"
  | "balloon"
  | "gate"
  | "flag"
  | "boats"
  | "lantern"
  | "kites";

export type SceneWeather = "clear" | "calm" | "breeze" | "mist" | "rain";

type FlowerKind = "poppy" | "daisy" | "tulip" | "lavender" | "grass";

interface Planting {
  kind: FlowerKind;
  x: number;
  y: number;
  s: number;
  c: 1 | 2 | 3 | 4;
}

const PLANTING: Planting[] = [
  { kind: "lavender", x: 26, y: 338, s: 1.3, c: 3 },
  { kind: "poppy", x: 78, y: 346, s: 1.35, c: 1 },
  { kind: "grass", x: 116, y: 344, s: 1.2, c: 1 },
  { kind: "daisy", x: 152, y: 342, s: 1.05, c: 3 },
  { kind: "tulip", x: 206, y: 350, s: 1.2, c: 4 },
  { kind: "poppy", x: 262, y: 338, s: 0.95, c: 2 },
  { kind: "grass", x: 300, y: 348, s: 1.1, c: 1 },
  { kind: "lavender", x: 330, y: 350, s: 1.15, c: 3 },
  { kind: "poppy", x: 386, y: 352, s: 1.4, c: 1 },
  { kind: "daisy", x: 436, y: 348, s: 0.95, c: 4 },
  { kind: "tulip", x: 486, y: 344, s: 1, c: 2 },
  { kind: "grass", x: 520, y: 348, s: 1.15, c: 1 },
  { kind: "poppy", x: 566, y: 352, s: 1.1, c: 4 },
  { kind: "lavender", x: 622, y: 344, s: 1.2, c: 3 },
  { kind: "daisy", x: 674, y: 350, s: 1.2, c: 2 },
  { kind: "poppy", x: 726, y: 344, s: 1.25, c: 1 },
  { kind: "grass", x: 764, y: 348, s: 1.1, c: 1 },
  { kind: "tulip", x: 806, y: 350, s: 1.25, c: 4 },
  { kind: "lavender", x: 856, y: 342, s: 1.05, c: 3 },
  { kind: "poppy", x: 912, y: 350, s: 1.35, c: 2 },
  { kind: "daisy", x: 966, y: 344, s: 1, c: 3 },
  { kind: "grass", x: 1006, y: 348, s: 1.25, c: 1 },
  { kind: "poppy", x: 1048, y: 348, s: 1.15, c: 1 },
  { kind: "tulip", x: 1104, y: 344, s: 1.05, c: 4 },
  { kind: "lavender", x: 1158, y: 348, s: 1.3, c: 3 },
];

const STARS: [number, number, number][] = [
  [60, 40, 1.6], [140, 92, 1.1], [218, 30, 1.3], [300, 74, 1], [372, 26, 1.7],
  [452, 96, 1.1], [520, 44, 1.4], [598, 78, 1], [664, 22, 1.5], [742, 66, 1.2],
  [842, 104, 1], [918, 24, 1.4], [980, 84, 1.7], [1052, 40, 1.1], [1130, 90, 1.5],
  [1176, 28, 1.2], [96, 134, 1], [420, 138, 1.2], [700, 132, 1], [1090, 140, 1.1],
];

function Flower({ kind, c, bloom }: { kind: FlowerKind; c: number; bloom: number }) {
  const petal = `var(--bloom-${c})`;
  const headScale = 0.55 + bloom * 0.45;
  if (kind === "grass") {
    return (
      <g fill="none" stroke="var(--leaf)" strokeWidth="3" strokeLinecap="round">
        <path d="M0 0C-2-14-8-22-14-28" />
        <path d="M2 0C2-16 4-26 2-36" />
        <path d="M4 0C8-12 13-18 19-23" />
      </g>
    );
  }
  if (kind === "lavender") {
    return (
      <g>
        <path d="M0 0C1-16-2-30 0-50" stroke="var(--leaf)" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M0-8C-9-10-13-17-14-24-6-22-1-17 0-8Z" fill="var(--leaf)" />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} fill={petal}>
            <ellipse cx={-4} cy={-30 - i * 7} rx={4.6 - i * 0.5} ry="4.6" />
            <ellipse cx={4} cy={-33 - i * 7} rx={4.6 - i * 0.5} ry="4.6" />
          </g>
        ))}
      </g>
    );
  }
  return (
    <g>
      <path d="M0 0C3-14-3-26 0-42" stroke="var(--leaf)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M0-10C10-12 15-19 16-27 7-25 1-19 0-10Z" fill="var(--leaf)" />
      <path d="M0-16C-9-18-13-24-14-31-6-29-1-24 0-16Z" fill="var(--leaf-deep)" />
      <g transform={`translate(0 -44) scale(${headScale})`}>
        {kind === "daisy" ? (
          <>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((r) => (
              <ellipse key={r} cx="0" cy="-9.5" rx="4.6" ry="8" fill={petal} transform={`rotate(${r})`} />
            ))}
            <circle r="5.6" fill="var(--bloom-2)" />
            <circle r="5.6" fill="#7a3b12" fillOpacity="0.18" />
          </>
        ) : kind === "tulip" ? (
          <>
            <path d="M-12-14C-13 2-7 9 0 9S13 2 12-14C7-13 4-10 0-18-4-10-7-13-12-14Z" fill={petal} />
            <path d="M0-18C5-10 6 0 0 9-6 0-5-10 0-18Z" fill="#fff" fillOpacity="0.3" />
          </>
        ) : (
          <>
            <circle cx="-8" cy="-4" r="10.5" fill={petal} />
            <circle cx="8" cy="-4" r="10.5" fill={petal} />
            <circle cx="0" cy="5" r="10.5" fill={petal} />
            <circle cx="0" cy="-10" r="10.5" fill={petal} />
            <circle cx="0" cy="-9" r="7" fill="#fff" fillOpacity="0.2" />
            <circle r="5" fill="#3b1530" fillOpacity="0.78" />
            <circle r="2" fill="var(--bloom-2)" />
          </>
        )}
      </g>
    </g>
  );
}

function Pine({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-2.5" y="-8" width="5" height="10" fill="var(--tree-1)" />
      <path d="M0-62 13-40H7L18-23H10L22-6H-22L-10-23H-18L-7-40H-13Z" fill="var(--tree-1)" />
      <path d="M0-62 13-40H7L18-23H10L22-6H2Z" fill="var(--tree-2)" fillOpacity="0.55" />
    </g>
  );
}

function RoundTree({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-2 2 0-26 2 2Z" fill="#6b3f3a" />
      <circle cx="-9" cy="-28" r="12" fill="var(--tree-1)" />
      <circle cx="10" cy="-29" r="12" fill="var(--tree-1)" />
      <circle cx="0" cy="-40" r="15" fill="var(--tree-2)" />
      <circle cx="-5" cy="-44" r="3" fill="var(--bloom-4)" />
      <circle cx="7" cy="-36" r="2.6" fill="var(--bloom-2)" />
      <circle cx="-10" cy="-30" r="2.6" fill="var(--bloom-4)" />
    </g>
  );
}

function Cloud({ x, y, s, delay }: { x: number; y: number; s: number; delay: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="cloud-drift" style={{ animationDelay: `${delay}s` }}>
        <path
          d="M-62 14C-78 14-80-8-60-9-60-28-32-34-22-20-12-40 24-38 28-16 44-26 64-14 58 0 72 2 70 14 58 14Z"
          fill="var(--cloud)"
          fillOpacity="0.86"
        />
      </g>
    </g>
  );
}

function Prop({ prop }: { prop: SceneProp }) {
  switch (prop) {
    case "cottage":
      return (
        <g transform="translate(700 268)">
          <path d="M-30 0V-30H30V0Z" fill="#fff4e6" />
          <path d="M-38-28 0-58 38-28Z" fill="var(--bloom-1)" />
          <path d="M14-50V-64H23V-43Z" fill="#8a4a4a" />
          <rect x="-7" y="-20" width="14" height="20" rx="7" fill="#7b4a3a" />
          <rect x="-24" y="-22" width="11" height="11" rx="2" fill="#ffd66b" />
          <rect x="13" y="-22" width="11" height="11" rx="2" fill="#ffd66b" />
          <g className="bob" fill="var(--cloud)" fillOpacity="0.8">
            <circle cx="20" cy="-76" r="6" />
            <circle cx="29" cy="-90" r="8" />
          </g>
        </g>
      );
    case "balloon":
      return (
        <g transform="translate(770 96)">
          <g className="bob">
            <path d="M0-48C32-48 42-20 32 2 24 20 12 28 8 36H-8C-12 28-24 20-32 2-42-20-32-48 0-48Z" fill="var(--bloom-1)" />
            <path d="M0-48C14-44 18-20 14 4 11 20 6 28 4 36H-4C-6 28-11 20-14 4-18-20-14-44 0-48Z" fill="var(--bloom-2)" />
            <path d="M-7 36-5 48H5L7 36" fill="none" stroke="#6b3f3a" strokeWidth="1.6" />
            <rect x="-7" y="48" width="14" height="11" rx="3" fill="#8a5a44" />
          </g>
        </g>
      );
    case "gate":
      return (
        <g transform="translate(742 300)">
          {[-104, -82, -60, 60, 82, 104].map((x) => (
            <path key={x} d={`M${x - 6} 0V-30L${x}-38 ${x + 6}-30V0Z`} fill="#fff7ee" />
          ))}
          <path d="M-114-24H-50M-114-10H-50M50-24H114M50-10H114" stroke="#fff7ee" strokeWidth="5" />
          <path d="M-46 0V-44C-46-86 46-86 46-44V0" fill="none" stroke="var(--leaf)" strokeWidth="11" />
          {[[-46, -30, 1], [-42, -56, 4], [-22, -74, 2], [2, -77, 1], [26, -72, 4], [43, -52, 2], [46, -26, 1]].map(([x, y, c]) => (
            <circle key={`${x}`} cx={x} cy={y} r="7" fill={`var(--bloom-${c})`} />
          ))}
        </g>
      );
    case "flag":
      return (
        <g transform="translate(806 160)">
          <path d="M-104 74C-60 30-34-8 0-26 30-10 70 34 116 78Z" fill="var(--hill-2)" />
          <path d="M0-26C14-18 26-6 38 6 26 4 18 14 8 8-2 16-14 4-26 6-18-6-8-20 0-26Z" fill="#fff" fillOpacity="0.8" />
          <path d="M0-24V-66" stroke="#6b3f3a" strokeWidth="3" strokeLinecap="round" />
          <path className="bob" d="M1-66C14-72 22-60 36-66V-46C22-40 14-52 1-46Z" fill="var(--bloom-1)" />
        </g>
      );
    case "boats":
      return (
        <g transform="translate(742 296)">
          <ellipse cx="0" cy="6" rx="190" ry="17" fill="var(--sky-1)" />
          <ellipse cx="-20" cy="4" rx="140" ry="9" fill="#fff" fillOpacity="0.32" />
          {[[-88, 0, 0.9], [6, 4, 1.15], [104, 0, 0.8]].map(([x, y, s], i) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <g className="bob" style={{ animationDelay: `${i * -2}s` }}>
                <path d="M-26-10H26L16 4H-16Z" fill="#fffaf3" />
                <path d="M0-36 18-11H-18Z" fill={`var(--bloom-${i + 1})`} />
                <path d="M0-36V-11H-18Z" fill="#fff" fillOpacity="0.35" />
              </g>
            </g>
          ))}
        </g>
      );
    case "lantern":
      return (
        <g>
          {[[690, 92, 1, 0], [790, 58, 0.75, -2], [860, 118, 0.9, -4]].map(([x, y, s, d], i) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <g className="bob" style={{ animationDelay: `${d}s` }}>
                <circle r="38" fill="var(--orb-halo)" />
                <path d="M-15-20H15C22-6 20 10 12 20H-12C-20 10-22-6-15-20Z" fill={`var(--bloom-${[2, 1, 4][i]})`} />
                <path d="M-6-20C-10-4-9 10-5 20H5C9 10 10-4 6-20Z" fill="#fff" fillOpacity="0.4" />
                <path d="M-11-24H11M-9 24H9" stroke="#6b3f3a" strokeWidth="4" strokeLinecap="round" />
              </g>
            </g>
          ))}
        </g>
      );
    case "kites":
      return (
        <g>
          {[[700, 88, 1, 1, 0], [828, 56, 0.8, 3, -3]].map(([x, y, s, c, d]) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
              <g className="bob" style={{ animationDelay: `${d}s` }}>
                <path d="M0-34 24 0 0 36-24 0Z" fill={`var(--bloom-${c})`} />
                <path d="M0-34 24 0H0ZM0 36-24 0H0Z" fill="#fff" fillOpacity="0.32" />
                <path d="M0 36C14 58-14 74 6 100" fill="none" stroke="var(--text-primary)" strokeOpacity="0.45" strokeWidth="2" />
                <circle cx="5" cy="60" r="4" fill="var(--bloom-2)" />
                <circle cx="-3" cy="78" r="4" fill="var(--bloom-4)" />
              </g>
            </g>
          ))}
        </g>
      );
    default:
      return null;
  }
}

export function LivingScene({
  rise = 0.7,
  bloom = 1,
  prop = "none",
  weather = "calm",
  height,
  orbX = 880,
  simple = false,
  className = "",
}: {
  /** 0 = sun on the horizon, 1 = sun high in the sky. */
  rise?: number;
  /** 0 = flowers in bud, 1 = flowers wide open. */
  bloom?: number;
  prop?: SceneProp;
  weather?: SceneWeather;
  /** CSS height of the landscape strip at the bottom of the sky. */
  height?: string;
  /** Horizontal place of the sun or moon, 0 to 1200. */
  orbX?: number;
  /** Fewer details, for thumbnails. */
  simple?: boolean;
  className?: string;
}) {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const p = Math.min(1, Math.max(0, rise));
  const orbY = 205 - p * 128;
  const planting = simple ? PLANTING.filter((_, i) => i % 2 === 0) : PLANTING;

  return (
    <div
      aria-hidden="true"
      className={`scene ${className}`}
      style={height ? ({ "--scene-h": height } as React.CSSProperties) : undefined}
    >
      <svg className="scene-land" viewBox="0 0 1200 360" preserveAspectRatio="xMidYMax slice" overflow="visible">
        <defs>
          <linearGradient id={`au${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7ff0dc" stopOpacity="0" />
            <stop offset="0.45" stopColor="#8ff2e0" stopOpacity="0.62" />
            <stop offset="1" stopColor="#c9a4ff" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g style={{ opacity: "var(--sc-stars)" }} fill="#fff">
          {STARS.map(([x, y, r], i) => (
            <circle key={x} className="twinkle" cx={x} cy={y} r={r} style={{ animationDelay: `${-(i % 7) * 0.9}s` }} />
          ))}
        </g>

        <g style={{ opacity: "var(--sc-aurora)" }} fill={`url(#au${uid})`}>
          <path className="aurora-wave" d="M-40 10C240 60 400-30 620 30S1000 60 1240 0V110C1000 160 800 90 620 130S240 160-40 110Z" />
          <path className="aurora-wave" style={{ animationDelay: "-4s" }} d="M-40-10C200 40 500-40 800 14S1120 30 1240 4V84C1120 110 960 80 800 96S200 110-40 80Z" />
        </g>

        <g className="scene-orb" style={{ transform: `translate(${orbX}px, ${orbY}px)` }}>
          <circle r="92" fill="var(--orb-halo)" fillOpacity="0.5" />
          <circle r="66" fill="var(--orb-halo)" />
          <circle r="42" fill="var(--orb)" />
          <g style={{ opacity: "var(--sc-moon)" }}>
            <circle cx="-13" cy="-9" r="8" fill="#d9c58f" fillOpacity="0.5" />
            <circle cx="13" cy="11" r="10" fill="#d9c58f" fillOpacity="0.42" />
            <circle cx="14" cy="-17" r="4.5" fill="#d9c58f" fillOpacity="0.45" />
          </g>
        </g>

        <Cloud x={560} y={64} s={1.05} delay={-8} />
        <Cloud x={1050} y={96} s={0.85} delay={-26} />
        {weather !== "clear" && <Cloud x={250} y={104} s={0.8} delay={-40} />}
        {weather === "rain" && (
          <>
            <Cloud x={740} y={70} s={1.35} delay={-14} />
            <Cloud x={900} y={48} s={1.2} delay={-30} />
          </>
        )}

        {/* Far range: soft hills, or snow-capped peaks */}
        <g style={{ opacity: "var(--sc-hills)" }}>
          <path d="M0 206C150 140 270 196 410 166S650 104 810 158 1070 116 1200 168V360H0Z" fill="var(--hill-1)" />
        </g>
        <g style={{ opacity: "var(--sc-peaks)" }}>
          <path d="M-20 260 130 118 214 190 330 84 470 214 590 126 700 206 850 92 980 206 1080 130 1220 250V360H-20Z" fill="var(--hill-1)" />
          <path d="M130 118 172 154 150 160 134 148 112 164 92 154ZM330 84 384 134 356 140 334 122 306 144 280 130ZM590 126 628 154 604 162 588 150 566 160 552 153ZM850 92 904 140 876 146 854 128 824 150 804 136ZM1080 130 1118 160 1096 164 1080 154 1058 164 1048 154Z" fill="#fff" />
        </g>

        {prop === "flag" && <Prop prop="flag" />}

        <path d="M0 246C160 198 320 252 480 214S800 188 940 226 1120 204 1200 226V360H0Z" fill="var(--hill-2)" />
        <path d="M0 262C160 214 320 268 480 230S800 204 940 242 1120 220 1200 242" fill="none" stroke="var(--hill-line)" strokeWidth="3" />

        <g style={{ opacity: "var(--sc-pines)" }}>
          {[[90, 236, 0.8], [128, 232, 1.05], [166, 236, 0.7], [452, 232, 0.8], [484, 230, 1.05], [1000, 236, 0.85], [1036, 232, 1.15], [1076, 232, 0.8]].map(([x, y, s]) => (
            <Pine key={x} x={x} y={y} s={s} />
          ))}
        </g>
        <g style={{ opacity: "var(--sc-rounds)" }}>
          {[[206, 234, 0.85], [248, 242, 1.1], [560, 220, 0.9], [604, 218, 0.7], [1124, 224, 1.05], [1164, 226, 0.8]].map(([x, y, s]) => (
            <RoundTree key={x} x={x} y={y} s={s} />
          ))}
        </g>

        <path d="M0 288C200 238 390 300 600 262S950 248 1200 284V360H0Z" fill="var(--hill-3)" />
        <path d="M0 304C200 254 390 316 600 278S950 264 1200 300" fill="none" stroke="var(--hill-line)" strokeWidth="3" />
        {prop !== "flag" && prop !== "none" && <Prop prop={prop} />}
        <path d="M0 326C220 288 420 338 640 308S1000 298 1200 326V360H0Z" fill="var(--hill-4)" />
        <path d="M0 342C220 304 420 354 640 324S1000 314 1200 342" fill="none" stroke="var(--hill-line)" strokeWidth="3" />

        {weather === "mist" && (
          <g fill="var(--cloud)" fillOpacity="0.42" className="cloud-drift">
            <ellipse cx="300" cy="250" rx="320" ry="17" />
            <ellipse cx="820" cy="222" rx="360" ry="20" />
            <ellipse cx="600" cy="292" rx="420" ry="15" />
          </g>
        )}
        {weather === "rain" && (
          <g className="rain" stroke="var(--cloud)" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.8">
            {Array.from({ length: 20 }, (_, i) => (
              <path key={i} d={`M${640 + i * 18} ${118 + ((i * 53) % 90)}l-5 18`} />
            ))}
          </g>
        )}

        {planting.map((f, i) => (
          <g key={f.x} transform={`translate(${f.x} ${f.y}) scale(${f.s})`}>
            <g className="sway" style={{ animationDelay: `${-(i % 6) * 1.1}s`, animationDuration: `${4.6 + (i % 5) * 0.7}s` }}>
              <Flower kind={f.kind} c={f.c} bloom={bloom} />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
