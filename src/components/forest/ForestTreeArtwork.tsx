import React from "react";
import type { TreeSpecies, TreeStage } from "@/lib/forest";

interface ForestTreeArtworkProps {
  stage: TreeStage;
  species?: TreeSpecies;
  size?: number;
  className?: string;
}

/** Fixed colours, so a tree you grew looks the same in every theme. */
const SPECIES: Record<TreeSpecies, { deep: string; mid: string; light: string }> = {
  pine: { deep: "#1f6b52", mid: "#2f8d69", light: "#74c69a" },
  olive: { deep: "#4d8a4a", mid: "#74b05c", light: "#b9dc8b" },
  cypress: { deep: "#1c6f74", mid: "#2f9a98", light: "#83d3c4" },
  cedar: { deep: "#a2612a", mid: "#e08f35", light: "#ffc76a" },
  sakura: { deep: "#d65b87", mid: "#f48bad", light: "#ffc6d8" },
};

const TRUNK = "#80503f";

function Canopy({ species }: { species: TreeSpecies }) {
  const c = SPECIES[species];
  if (species === "pine") {
    return (
      <>
        <path d="M60 10 82 42H72L92 66H78L100 92H20L42 66H28L48 42H38Z" fill={c.deep} />
        <path d="M60 10 82 42H72L92 66H78L100 92H62Z" fill={c.mid} />
        <path d="M60 10 70 25 60 30 51 24Z" fill={c.light} />
      </>
    );
  }
  if (species === "cypress") {
    return (
      <>
        <path d="M60 8C84 36 90 66 80 88 74 97 46 97 40 88 30 66 36 36 60 8Z" fill={c.deep} />
        <path d="M60 8C84 36 90 66 80 88 76 94 68 96 60 96 72 70 72 36 60 8Z" fill={c.mid} />
        <path d="M52 40C46 54 45 68 48 80M64 32C68 48 69 62 66 78" stroke={c.light} strokeWidth="3" strokeLinecap="round" fill="none" />
      </>
    );
  }
  if (species === "cedar") {
    return (
      <>
        <ellipse cx="60" cy="80" rx="42" ry="13" fill={c.deep} />
        <ellipse cx="60" cy="60" rx="34" ry="13" fill={c.mid} />
        <ellipse cx="60" cy="40" rx="25" ry="12" fill={c.deep} />
        <ellipse cx="60" cy="23" rx="15" ry="10" fill={c.mid} />
        <path d="M36 57C46 51 58 50 68 52M44 38C50 33 60 32 68 34M52 20C56 17 62 17 66 19" stroke={c.light} strokeWidth="3" strokeLinecap="round" fill="none" />
      </>
    );
  }
  return (
    <>
      <circle cx="34" cy="64" r="20" fill={c.deep} />
      <circle cx="87" cy="63" r="20" fill={c.deep} />
      <circle cx="42" cy="42" r="21" fill={c.mid} />
      <circle cx="80" cy="42" r="20" fill={c.mid} />
      <circle cx="61" cy="30" r="20" fill={c.mid} />
      <circle cx="60" cy="62" r="23" fill={c.mid} />
      <circle cx="52" cy="27" r="9" fill={c.light} />
      <circle cx="35" cy="41" r="7" fill={c.light} />
      <circle cx="76" cy="38" r="6" fill={c.light} />
      <circle cx="58" cy="56" r="6" fill={c.light} />
    </>
  );
}

/** A tree whose size and bloom reflect how much of the day was tended. */
export function ForestTreeArtwork({
  stage,
  species = "olive",
  size = 112,
  className = "",
}: ForestTreeArtworkProps) {
  const c = SPECIES[species];
  const blossom = species === "sakura" ? "#fff4d6" : "#ffd257";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {stage === 4 && (
        <>
          <circle cx="60" cy="50" r="54" fill="#ffd257" fillOpacity="0.22" />
          <circle cx="60" cy="50" r="42" fill="#ffd257" fillOpacity="0.2" />
        </>
      )}

      <path d="M18 112C26 101 42 97 60 97S94 101 102 112Z" fill="#5a9c6c" />
      <path d="M30 108C40 102 50 101 60 101" stroke="#8fce95" strokeWidth="3" strokeLinecap="round" />

      {stage === 0 && (
        <g>
          <path d="M42 99C46 91 74 91 78 99Z" fill={TRUNK} />
          <path d="M60 70C70 76 71 90 60 96 49 90 50 76 60 70Z" fill="#e8a04a" />
          <path d="M57 77C53 82 54 88 57 91" stroke="#fff" strokeOpacity="0.6" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}

      {stage === 1 && (
        <g>
          <path d="M60 100C59 88 61 78 60 62" stroke="#3f8f5f" strokeWidth="5" strokeLinecap="round" />
          <path d="M60 76C44 76 33 66 32 50 49 50 60 60 60 76Z" fill="#5fb277" />
          <path d="M60 66C76 66 88 55 89 38 72 38 60 49 60 66Z" fill="#8bd08c" />
          <path d="M60 76C52 66 44 58 32 50M60 66C68 56 77 47 89 38" stroke="#3f8f5f" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {stage === 2 && (
        <g>
          <path d="M56 101 58 62H62L64 101Z" fill={TRUNK} />
          <path d="M60 80 46 68M60 74 74 62" stroke={TRUNK} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="44" cy="62" r="13" fill={c.deep} />
          <circle cx="76" cy="58" r="13" fill={c.deep} />
          <circle cx="60" cy="48" r="18" fill={c.mid} />
          <circle cx="54" cy="42" r="6" fill={c.light} />
        </g>
      )}

      {stage >= 3 && (
        <g>
          <path d="M53 102C57 92 57 80 58 66H62C63 80 63 92 67 102Z" fill={TRUNK} />
          <Canopy species={species} />
          {stage === 4 &&
            [[44, 40], [72, 32], [80, 56], [40, 66], [61, 58], [58, 82]].map(([x, y]) => (
              <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
                {[0, 72, 144, 216, 288].map((r) => (
                  <circle key={r} cy="-3.4" r="2.7" fill={blossom} transform={`rotate(${r})`} />
                ))}
                <circle r="1.9" fill="#e0553a" />
              </g>
            ))}
        </g>
      )}
    </svg>
  );
}
