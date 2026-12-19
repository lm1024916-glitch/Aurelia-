"use client";

import React from "react";
import type { TreeSpecies, TreeStage } from "@/lib/forest";

interface ForestTreeArtworkProps {
  stage: TreeStage;
  species?: TreeSpecies;
  size?: number;
  className?: string;
}

const SPECIES_ACCENT: Record<
  TreeSpecies,
  { primary: string; secondary: string; highlight: string }
> = {
  pine: {
    primary: "#4C735B",
    secondary: "#6E937B",
    highlight: "#A3C2AD",
  },
  olive: {
    primary: "#5F856D",
    secondary: "#7FA18B",
    highlight: "#C4D6C8",
  },
  cypress: {
    primary: "#3E6B56",
    secondary: "#5B8B73",
    highlight: "#9CC2AE",
  },
  cedar: {
    primary: "#6E8776",
    secondary: "#8FA896",
    highlight: "#D7B474",
  },
  sakura: {
    primary: "#5F856D",
    secondary: "#C46D53",
    highlight: "#E6A895",
  },
};

/**
 * Artisanal editorial SVG tree renderer whose visual maturity reflects real daily consistency.
 */
export function ForestTreeArtwork({
  stage,
  species = "olive",
  size = 112,
  className = "",
}: ForestTreeArtworkProps) {
  const palette = SPECIES_ACCENT[species];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Subtle sun halo for Flourishing / Golden Bloom */}
      {stage >= 3 && (
        <circle
          cx="60"
          cy="52"
          r={stage === 4 ? 42 : 34}
          fill={stage === 4 ? "#D7B474" : palette.highlight}
          fillOpacity={stage === 4 ? 0.16 : 0.14}
        />
      )}

      {/* Ground Mound */}
      <ellipse
        cx="60"
        cy="104"
        rx="32"
        ry="5.5"
        fill="var(--border-strong)"
        fillOpacity="0.45"
      />

      {/* Stage 0: Resting Seed */}
      {stage === 0 && (
        <g>
          <path
            d="M55 96C55 90.5 60 85 60 85C60 85 65 90.5 65 96C65 99.5 62.8 102 60 102C57.2 102 55 99.5 55 96Z"
            fill="var(--accent-primary)"
            fillOpacity="0.72"
          />
          <path
            d="M60 89V99"
            stroke="var(--bg-canvas)"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeOpacity="0.55"
          />
        </g>
      )}

      {/* Stage 1: First Sprout */}
      {stage === 1 && (
        <g>
          <path
            d="M60 103V74"
            stroke="#7A5E48"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M60 84C52 84 46 78 46 71C53 71 59 76 60 84Z"
            fill={palette.secondary}
          />
          <path
            d="M60 77C68 77 74 71 74 64C67 64 61 69 60 77Z"
            fill={palette.primary}
          />
        </g>
      )}

      {/* Stage 2: Steady Sapling */}
      {stage === 2 && (
        <g>
          <path
            d="M60 103V56"
            stroke="#7A5E48"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M60 76L49 68"
            stroke="#7A5E48"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M60 69L70 61"
            stroke="#7A5E48"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="48" cy="64" r="11" fill={palette.secondary} />
          <circle cx="71" cy="58" r="10" fill={palette.secondary} />
          <circle cx="60" cy="49" r="14" fill={palette.primary} />
        </g>
      )}

      {/* Stage 3 & 4: Full Canopy & Golden Bloom */}
      {stage >= 3 && (
        <g>
          {/* Trunk & Branches */}
          <path
            d="M57.5 103L59 60H61L62.5 103H57.5Z"
            fill="#6E523E"
          />
          <path
            d="M60 74L46 61M60 68L74 56"
            stroke="#6E523E"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Layered Canopy */}
          {species === "pine" || species === "cypress" ? (
            <>
              <path
                d="M60 18L84 52H36L60 18Z"
                fill={palette.primary}
              />
              <path
                d="M60 34L88 68H32L60 34Z"
                fill={palette.secondary}
              />
              <path
                d="M60 50L92 84H28L60 50Z"
                fill={palette.primary}
                fillOpacity="0.92"
              />
            </>
          ) : (
            <>
              <circle cx="42" cy="59" r="16" fill={palette.secondary} />
              <circle cx="78" cy="58" r="16" fill={palette.secondary} />
              <circle cx="60" cy="44" r="22" fill={palette.primary} />
              <circle
                cx="53"
                cy="39"
                r="13"
                fill={palette.highlight}
                fillOpacity="0.35"
              />
              <circle cx="60" cy="60" r="16" fill={palette.primary} />
            </>
          )}

          {/* Golden Bloom / Blossom Accents at Stage 4 */}
          {stage === 4 && (
            <g>
              <circle cx="47" cy="45" r="2.6" fill="#F3D38C" />
              <circle cx="67" cy="36" r="3" fill="#F3D38C" />
              <circle cx="75" cy="57" r="2.4" fill="#F3D38C" />
              <circle cx="42" cy="62" r="2.2" fill="#F3D38C" />
              <circle cx="61" cy="54" r="2.5" fill="#F3D38C" />
              {/* Floating calm pollen sparks */}
              <circle cx="30" cy="34" r="1.6" fill="#D7B474" fillOpacity="0.8" />
              <circle cx="90" cy="38" r="1.8" fill="#D7B474" fillOpacity="0.8" />
              <circle cx="60" cy="14" r="1.5" fill="#D7B474" fillOpacity="0.7" />
            </g>
          )}
        </g>
      )}
    </svg>
  );
}
