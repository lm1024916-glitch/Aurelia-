import React from "react";
import type { ThemeId } from "@/types/aurelia";

interface Picture {
  label: string;
  /** A place painted for one of the themes. */
  land?: ThemeId;
  sky?: string;
  art?: React.ReactNode;
}

/** Drawn on a 120 by 100 sheet. The sky behind them is the background. */
export const PICTURES: Record<string, Picture> = {
  sunrise: { label: "Golden mornings", land: "warm-linen" },
  stars: { label: "Under the stars", land: "midnight-obsidian" },
  snow: { label: "The mountains", land: "minimalist-snow" },
  home: {
    label: "My own home",
    sky: "linear-gradient(#bfe3f2, #fdf0d8 78%)",
    art: (
      <>
        <circle cx="96" cy="20" r="9" fill="#fff3c0" />
        <path d="M0 74Q34 60 64 70T120 66V100H0Z" fill="#9bc98f" />
        <path d="M0 84Q40 74 120 82V100H0Z" fill="#6fae74" />
        <path d="M34 48H82V82H34Z" fill="#fff7ea" />
        <path d="M34 48H82V54H34Z" fill="#d9c7b3" />
        <path d="M27 50 58 24 89 50Z" fill="#c9543f" />
        <path d="M27 50 58 24 60 26 34 50Z" fill="#e2745c" />
        <path d="M70 28H77V40L70 34Z" fill="#a9432f" />
        <path d="M53 62Q53 57 58 57T63 62V82H53Z" fill="#7b4a34" />
        <circle cx="61" cy="70" r="1" fill="#f6c667" />
        <path d="M39 59H48V69H39ZM68 59H77V69H68Z" fill="#8fd0e8" stroke="#fff" strokeWidth="1.6" />
        <path d="M43.5 59V69M39 64H48M72.5 59V69M68 64H77" stroke="#fff" strokeWidth="1.2" />
        <path d="M37 70H50V73H37ZM66 70H79V73H66Z" fill="#a9432f" />
        <circle cx="40" cy="69" r="2" fill="#f486ac" /><circle cx="44" cy="68.5" r="2" fill="#ffb02e" /><circle cx="48" cy="69" r="2" fill="#f486ac" />
        <circle cx="69" cy="69" r="2" fill="#ffb02e" /><circle cx="73" cy="68.5" r="2" fill="#f486ac" /><circle cx="77" cy="69" r="2" fill="#ffb02e" />
        <path d="M53 82H63L72 100H46Z" fill="#ead9bd" />
        <circle cx="100" cy="58" r="14" fill="#4f9a63" /><circle cx="94" cy="54" r="9" fill="#6db779" />
        <path d="M98 66H102V84H98Z" fill="#7b4a34" />
        <circle cx="14" cy="74" r="9" fill="#5aa56b" /><circle cx="22" cy="78" r="7" fill="#74bd80" />
      </>
    ),
  },
  sea: {
    label: "Feet in the sea",
    sky: "linear-gradient(#7cc7ea, #d9f1f4 52%)",
    art: (
      <>
        <circle cx="26" cy="22" r="10" fill="#fff6cf" />
        <path d="M0 46H120V80H0Z" fill="#2f9fbe" />
        <path d="M0 56H120V80H0Z" fill="#48b8c8" />
        <path d="M0 66Q20 61 40 66T80 66 120 65V84H0Z" fill="#8adbd8" />
        <path d="M0 73Q20 68 40 73T80 73 120 72V100H0Z" fill="#fff" />
        <path d="M0 76Q20 71 40 76T80 76 120 75V100H0Z" fill="#f6ddae" />
        <path d="M0 90Q50 84 120 92V100H0Z" fill="#eccb91" />
        <path d="M78 28V48H66Q70 36 78 28Z" fill="#fff" /><path d="M80 24V48H94Q91 33 80 24Z" fill="#ff8a6b" />
        <path d="M64 49H96L90 55H70Z" fill="#7b4a34" />
        <path d="M30 60 46 92" stroke="#fff" strokeWidth="2.4" />
        <path d="M8 66Q14 48 31 60 40 50 53 53 38 41 24 46 10 52 8 66Z" fill="#f0563c" />
        <path d="M16 56Q22 50 31 60 34 52 40 50 28 46 24 46 18 49 16 56Z" fill="#fff" />
        <path d="M54 90H80L84 94H58Z" fill="#4aa3c8" /><path d="M54 90H80L81 91H55Z" fill="#8fd0e8" />
        <circle cx="97" cy="88" r="4" fill="#ffb02e" /><path d="M93 88H101" stroke="#fff" strokeWidth="1.4" />
      </>
    ),
  },
  books: {
    label: "Read every night",
    sky: "linear-gradient(#5a4371, #8b5f7d)",
    art: (
      <>
        <circle cx="92" cy="30" r="34" fill="#ffd58a" fillOpacity="0.28" /><circle cx="92" cy="30" r="20" fill="#ffe3a6" fillOpacity="0.4" />
        <path d="M82 32 87 16H99L104 32Z" fill="#ffe9b8" /><path d="M91 32H95V72H91Z" fill="#d9a441" /><path d="M84 72H102V75H84Z" fill="#b98427" />
        <path d="M0 75H120V100H0Z" fill="#6b4031" /><path d="M0 75H120V79H0Z" fill="#8c5742" />
        <path d="M14 65H62V75H14Z" fill="#c9543f" /><path d="M18 67H62V73H18Z" fill="#fff3df" />
        <path d="M18 54H66V65H18Z" fill="#2f8f7a" /><path d="M22 56H66V63H22Z" fill="#fff3df" />
        <path d="M12 44H58V54H12Z" fill="#f0a53a" /><path d="M16 46H58V52H16Z" fill="#fff3df" />
        <path d="M37 42Q25 32 12 36V42Q25 38 37 45 49 38 62 42V36Q49 32 37 42Z" fill="#fffaf0" />
        <path d="M37 42V45" stroke="#d8c4a4" strokeWidth="1.2" />
        <path d="M68 62H82V72Q82 75 78 75H72Q68 75 68 72Z" fill="#f6f0ff" /><path d="M82 64Q88 64 87 68T82 71" fill="none" stroke="#f6f0ff" strokeWidth="2" />
        <path d="M72 58Q70 54 73 51M77 58Q75 54 78 50" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  travel: {
    label: "Somewhere new",
    sky: "linear-gradient(#5fa9e6, #cfe9fb)",
    art: (
      <>
        <g fill="#fff"><ellipse cx="22" cy="78" rx="26" ry="11" /><ellipse cx="46" cy="86" rx="26" ry="12" /><ellipse cx="88" cy="84" rx="30" ry="12" /><ellipse cx="112" cy="74" rx="18" ry="9" /><path d="M0 86H120V100H0Z" /></g>
        <g fill="#fff" fillOpacity="0.75"><ellipse cx="24" cy="24" rx="14" ry="5" /><ellipse cx="34" cy="21" rx="9" ry="5" /><ellipse cx="100" cy="60" rx="12" ry="4" /></g>
        <path d="M4 70Q34 66 52 52" stroke="#fff" strokeWidth="1.6" strokeDasharray="4 4" fill="none" />
        <g transform="rotate(-24 70 44)">
          <path d="M40 40Q38 28 44 27L54 39Z" fill="#c9543f" />
          <path d="M40 40H90Q104 41 104 46T90 51H50Q40 50 40 40Z" fill="#fffdf8" />
          <path d="M42 46H103Q101 51 90 51H50Q44 50 42 46Z" fill="#dfe7f1" />
          <path d="M66 47 54 68H62L82 48Z" fill="#c9543f" /><path d="M70 41 64 28H70L82 41Z" fill="#e2745c" />
          <path d="M92 42H98Q101 43 102 45H93Z" fill="#4a6c93" />
          <g fill="#4a6c93"><circle cx="60" cy="44" r="1.2" /><circle cx="66" cy="44" r="1.2" /><circle cx="72" cy="44" r="1.2" /><circle cx="78" cy="44" r="1.2" /><circle cx="84" cy="44" r="1.2" /></g>
        </g>
      </>
    ),
  },
  run: {
    label: "Feel strong",
    sky: "linear-gradient(#ffb58f, #ffe6bd 66%)",
    art: (
      <>
        <circle cx="60" cy="48" r="17" fill="#fff4cf" />
        <path d="M0 60 22 38 40 54 62 32 88 56 104 42 120 56V100H0Z" fill="#b783a6" fillOpacity="0.75" />
        <path d="M0 66Q40 54 120 66V100H0Z" fill="#79a878" />
        <path d="M54 64Q60 76 30 100H88Q74 78 62 64Z" fill="#e9c79c" /><path d="M58 66Q64 80 58 100" stroke="#fff" strokeWidth="1.6" strokeDasharray="5 5" fill="none" />
        <g fill="none" stroke="#2b1830" strokeLinecap="round" strokeLinejoin="round">
          <path d="M66 58 60 72" stroke="#dc4a2a" strokeWidth="7.5" />
          <path d="M60 73 69 79 65 90" strokeWidth="4.6" /><path d="M60 73 54 82 43 83" strokeWidth="4.6" />
          <path d="M66 60 74 66 80 61" stroke="#8a5540" strokeWidth="3.6" /><path d="M65 60 56 63 53 70" stroke="#8a5540" strokeWidth="3.6" />
          <path d="M65 90H70M43 83 41 79" stroke="#fff" strokeWidth="4" />
        </g>
        <circle cx="69" cy="49" r="5.6" fill="#8a5540" /><path d="M63.5 49Q62 42 69 42.5T74 47Q68 46 63.5 49L58 53Z" fill="#2b1830" />
        <circle cx="15" cy="66" r="9" fill="#4f8d5d" /><path d="M13.5 72H16.5V82H13.5Z" fill="#6b4031" />
        <circle cx="106" cy="64" r="11" fill="#5a9a66" /><path d="M104.5 72H107.5V84H104.5Z" fill="#6b4031" />
      </>
    ),
  },
  learn: {
    label: "Pass with pride",
    sky: "linear-gradient(#4b56a8, #9a8fd6)",
    art: (
      <>
        <g fill="#ffe08a"><circle cx="18" cy="20" r="2" /><circle cx="102" cy="16" r="2.4" /><circle cx="96" cy="58" r="1.8" /><circle cx="20" cy="56" r="1.8" /></g>
        <g fill="#ff9cc3"><path d="M30 12 34 14 31 17ZM88 28 92 27 91 31ZM12 38 16 38 14 41Z" /></g>
        <path d="M0 84H120V100H0Z" fill="#36397a" />
        <path d="M36 50V66Q60 78 84 66V50L60 60Z" fill="#23264f" />
        <path d="M60 24 106 43 60 62 14 43Z" fill="#2f3368" /><path d="M60 24 106 43 60 46 14 43Z" fill="#414788" />
        <path d="M60 43 92 50V66" stroke="#f6c667" strokeWidth="2" fill="none" /><circle cx="60" cy="43" r="2.4" fill="#f6c667" /><path d="M89 66H95L97 78H87Z" fill="#f6c667" />
        <path d="M28 78H74V89H28Z" fill="#fff8e8" /><ellipse cx="28" cy="83.5" rx="3" ry="5.5" fill="#e8d9ba" /><ellipse cx="74" cy="83.5" rx="3" ry="5.5" fill="#fff" />
        <path d="M48 77.5H55V89.5H48Z" fill="#dc4a2a" /><circle cx="51.5" cy="83" r="4.6" fill="#f0563c" /><path d="M48 87 46 96 51 92 56 96 54 87Z" fill="#dc4a2a" />
      </>
    ),
  },
  shop: {
    label: "My own shop",
    sky: "linear-gradient(#f7c9d2, #fff1df)",
    art: (
      <>
        <path d="M0 86H120V100H0Z" fill="#d9c3ae" /><path d="M16 34H104V88H16Z" fill="#fffaf2" /><path d="M12 28H108V36H12Z" fill="#7f5fc0" />
        <path d="M22 52H66V82H22Z" fill="#bfe6ec" stroke="#5d458f" strokeWidth="2" /><path d="M26 56 38 56 28 70Z" fill="#fff" fillOpacity="0.6" />
        <path d="M74 52H96V88H74Z" fill="#5d458f" /><path d="M78 56H92V74H78Z" fill="#bfe6ec" /><circle cx="78" cy="79" r="1.3" fill="#f6c667" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <path key={i} d={`M${12 + i * 12} 36H${24 + i * 12}V46A6 6 0 0 1 ${12 + i * 12} 46Z`} fill={i % 2 ? "#fff" : "#f0739b"} />
        ))}
        <path d="M28 74H36L35 82H29ZM42 74H50L49 82H43ZM55 74H63L62 82H56Z" fill="#c9764e" />
        <g><circle cx="32" cy="69" r="4.6" fill="#f0563c" /><circle cx="32" cy="69" r="1.6" fill="#ffe08a" /><circle cx="46" cy="68" r="5" fill="#ffb02e" /><circle cx="46" cy="68" r="1.7" fill="#fff" /><circle cx="59" cy="69" r="4.6" fill="#a07fe6" /><circle cx="59" cy="69" r="1.6" fill="#ffe08a" /></g>
        <circle cx="10" cy="76" r="9" fill="#5aa56b" /><path d="M5 82H15L14 92H6Z" fill="#c9764e" /><circle cx="110" cy="76" r="9" fill="#5aa56b" /><path d="M105 82H115L114 92H106Z" fill="#c9764e" />
      </>
    ),
  },
  friends: {
    label: "My people",
    sky: "linear-gradient(#ffd3a8, #f7a9a0)",
    art: (
      <>
        <path d="M0 14Q30 26 60 14T120 14" stroke="#7a3f4d" strokeWidth="1.2" fill="none" />
        {[10, 26, 43, 60, 77, 94, 110].map((x, i) => (
          <circle key={x} cx={x} cy={[17.6, 20.4, 18.6, 15.4, 18.6, 20.4, 17.6][i]} r="3" fill={i % 2 ? "#fff3c0" : "#ffe08a"} />
        ))}
        <circle cx="28" cy="48" r="8" fill="#8a5540" /><path d="M19 48Q18 37 28 37T37 48Q32 42 26 43 22 44 19 48Z" fill="#2b1830" /><path d="M14 78Q14 58 28 58T42 78Z" fill="#2f8f7a" />
        <circle cx="60" cy="44" r="8" fill="#f1c3a0" /><path d="M51 50Q48 34 60 34T69 50Q68 42 62 40 54 41 51 50Z" fill="#b5542f" /><path d="M46 78Q46 54 60 54T74 78Z" fill="#7f5fc0" />
        <circle cx="92" cy="48" r="8" fill="#c98a62" /><path d="M84 46Q84 38 92 38T100 46Q96 43 92 43T84 46Z" fill="#3b2230" /><path d="M78 78Q78 58 92 58T106 78Z" fill="#dc4a2a" />
        <g fill="none" stroke="#2b1830" strokeWidth="1.3" strokeLinecap="round"><path d="M25 50.5Q28 53.5 31 50.5M57 47Q60 50 63 47M89 50.5Q92 53.5 95 50.5" /></g>
        <path d="M0 76H120V100H0Z" fill="#a8623f" /><path d="M0 76H120V80H0Z" fill="#c67f55" />
        <ellipse cx="60" cy="80" rx="17" ry="4.6" fill="#fffaf2" /><path d="M46 78Q60 64 74 78Z" fill="#f0a53a" /><path d="M46 78Q60 74 74 78L73 80H47Z" fill="#c9543f" />
        <path d="M24 70H34L33 81H25ZM86 70H96L95 81H87Z" fill="#fffaf2" /><path d="M25 73H33L32.4 80H25.6ZM87 73H95L94.4 80H87.6Z" fill="#c9764e" />
      </>
    ),
  },
  rest: {
    label: "Slow Sundays",
    sky: "linear-gradient(#cfe8dc, #f6f3df)",
    art: (
      <>
        <path d="M66 10H112V58H66Z" fill="#fff" /><path d="M69 13H109V55H69Z" fill="#9fd6ea" /><path d="M69 42Q84 34 109 44V55H69Z" fill="#7fbf84" /><circle cx="98" cy="23" r="5" fill="#fff3c0" /><path d="M88 13H90V55H88Z" fill="#fff" />
        <path d="M0 78H120V100H0Z" fill="#dcbf9c" /><ellipse cx="58" cy="90" rx="52" ry="7" fill="#f0739b" fillOpacity="0.45" />
        <path d="M14 42Q14 34 24 34H64Q74 34 74 42V70H14Z" fill="#e8894f" /><path d="M8 54Q8 48 14 48T20 54V66H70V54Q70 48 76 48T82 54V80H8Z" fill="#d6703a" /><path d="M20 62H70V72H20Z" fill="#f2a06a" />
        <path d="M14 80H19V88H14ZM71 80H76V88H71Z" fill="#7b4a34" /><path d="M26 46 40 43 43 58 29 61Z" fill="#fff3df" /><path d="M50 44 64 47 61 62 48 59Z" fill="#2f8f7a" />
        <path d="M96 66H108L106 86H98Z" fill="#fffaf2" /><g fill="#4f9a63"><path d="M102 68Q90 60 90 44 102 50 102 68ZM102 68Q114 60 114 46 103 50 102 68ZM102 68Q97 52 102 38 108 52 102 68Z" /></g>
      </>
    ),
  },
};

export function VisionPicture({ look }: { look: string }) {
  const picture = PICTURES[look] ?? PICTURES.sunrise;
  if (picture.land) {
    return (
      <span
        aria-hidden
        data-theme={picture.land}
        className="relative block aspect-[6/5] w-full overflow-hidden"
        style={{ background: "linear-gradient(var(--sky-1), var(--sky-2) 45%, var(--sky-3) 74%)" }}
      >
        <span className="absolute left-[56%] top-[24%] aspect-square w-[20%] rounded-full bg-[var(--sun)] shadow-[0_0_18px_6px_var(--orb-halo)]" />
        <span
          className="absolute inset-x-0 bottom-0 h-[68%]"
          style={{ background: "var(--land) 34% 100% / auto 100% no-repeat, var(--land-soft) 34% 100% / auto 100% no-repeat" }}
        />
      </span>
    );
  }
  return (
    <span aria-hidden className="block aspect-[6/5] w-full overflow-hidden" style={{ background: picture.sky }}>
      <svg viewBox="0 0 120 100" className="block h-full w-full">{picture.art}</svg>
    </span>
  );
}

const petals = (count: number, d: string, fill: string) =>
  Array.from({ length: count }, (_, i) => <path key={i} d={d} fill={fill} transform={`rotate(${(i * 360) / count} 30 30)`} />);

/** Drawn on a 60 by 60 sheet, cut out with a white edge like real stickers. */
export const STICKERS: Record<string, { label: string; art: React.ReactNode }> = {
  flower: { label: "Flower", art: <>{petals(6, "M30 30C20 22 21 7 30 5 39 7 40 22 30 30Z", "#f486ac")}<circle cx="30" cy="30" r="7" fill="#ffb02e" /></> },
  heart: { label: "Heart", art: <><path d="M30 52C10 38 5 28 8 18 12 7 25 7 30 18 35 7 48 7 52 18 55 28 50 38 30 52Z" fill="#f0563c" /><path d="M14 22Q15 14 22 14" stroke="#fff" strokeOpacity="0.7" strokeWidth="3.5" strokeLinecap="round" fill="none" /></> },
  star: { label: "Star", art: <><path d="M30 5 37.5 21.5 55 23.5 42 36 45.5 54 30 45 14.5 54 18 36 5 23.5 22.5 21.5Z" fill="#ffc23d" stroke="#ffc23d" strokeWidth="3" strokeLinejoin="round" /><path d="M30 12 34 23" stroke="#fff" strokeOpacity="0.7" strokeWidth="3" strokeLinecap="round" /></> },
  sun: { label: "Sun", art: <>{petals(10, "M27 13 30 3 33 13Z", "#ffb02e")}<circle cx="30" cy="30" r="15" fill="#ffc94d" /><path d="M24 31Q30 38 36 31" stroke="#9a5a12" strokeWidth="2.2" strokeLinecap="round" fill="none" /><circle cx="25" cy="26" r="1.8" fill="#9a5a12" /><circle cx="35" cy="26" r="1.8" fill="#9a5a12" /></> },
  moon: { label: "Moon", art: <><path d="M38 6A25 25 0 1 0 54 40 21 21 0 0 1 38 6Z" fill="#a992f0" /><circle cx="22" cy="28" r="3" fill="#8a70dc" /><circle cx="28" cy="42" r="4" fill="#8a70dc" /></> },
  butterfly: { label: "Butterfly", art: <><path d="M30 28C20 8 4 8 6 22 7 32 20 34 30 32 40 34 53 32 54 22 56 8 40 8 30 28Z" fill="#6aa6ee" /><path d="M30 32C18 34 10 40 14 48 19 55 28 46 30 36 32 46 41 55 46 48 50 40 42 34 30 32Z" fill="#a07fe6" /><path d="M30 22V44" stroke="#2b1830" strokeWidth="3" strokeLinecap="round" /><circle cx="16" cy="21" r="3.5" fill="#fff" fillOpacity="0.8" /><circle cx="44" cy="21" r="3.5" fill="#fff" fillOpacity="0.8" /></> },
  leaf: { label: "Leaf", art: <><path d="M10 50C4 24 24 6 52 8 54 36 36 56 10 50Z" fill="#4fae7d" /><path d="M10 50Q26 34 42 19M22 38V27M31 30V20M24 37H35M32 29H42" stroke="#1f6b4c" strokeWidth="2.2" strokeLinecap="round" fill="none" /></> },
  rainbow: { label: "Rainbow", art: <><g fill="none" strokeWidth="5.5"><path d="M7 44A23 23 0 0 1 53 44" stroke="#f0563c" /><path d="M12.5 44A17.5 17.5 0 0 1 47.5 44" stroke="#ffb02e" /><path d="M18 44A12 12 0 0 1 42 44" stroke="#6aa6ee" /></g><g fill="#fff" stroke="#dfe6f3"><circle cx="11" cy="45" r="7" /><circle cx="18" cy="46" r="6" /><circle cx="49" cy="45" r="7" /><circle cx="42" cy="46" r="6" /></g></> },
};

export function Sticker({ look }: { look: string }) {
  return (
    <svg viewBox="0 0 60 60" aria-hidden className="sticker block w-full overflow-visible">
      {(STICKERS[look] ?? STICKERS.flower).art}
    </svg>
  );
}
