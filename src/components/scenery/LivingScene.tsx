"use client";

import React, { memo, useEffect, useRef, useState } from "react";
import type { LandScene } from "@/components/scenery/landScene";
import { Wildlife } from "@/components/scenery/Wildlife";
import { themeOf, useScene, watchTheme } from "@/lib/gl/useScene";

/**
 * The landscape behind Aurelia's headers.
 *
 * A still picture of it shows at once. When the page has settled, landScene.ts
 * draws the living one over it: moving light, clouds, water, grass and weather.
 * Browsers that cannot do that keep the still picture, with gentle CSS creatures.
 *
 * The theme comes from the nearest `data-theme`, so a scene inside a preview
 * shows that theme. Purely decorative: aria-hidden.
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

function LivingSceneBase({
  rise = 0.7,
  bloom = 1,
  prop = "none",
  weather = "calm",
  height,
  orbX = 880,
  simple = false,
  className = "",
}: {
  /** 0 = sun on the horizon, 1 = high in the sky. */
  rise?: number;
  /** 0 = flowers in bud, 1 = all flowers open. */
  bloom?: number;
  prop?: SceneProp;
  weather?: SceneWeather;
  /** Height of the painted land, any CSS length. */
  height?: string;
  /** Horizontal place of the sun or moon, from 0 to 1200. */
  orbX?: number;
  /** A still picture only, for thumbnails. */
  simple?: boolean;
  className?: string;
}) {
  const sun = Math.min(1, Math.max(0, rise));
  const ref = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  const mood = () => ({
    rise: sun,
    bloom,
    prop,
    weather,
    orbX,
    strip: strip.current?.clientHeight || 240,
  });
  const { state, scene } = useScene<LandScene>(ref, "land", {
    letGo: true,
    reuse: true,
    skip: simple,
    onOpen: (land) => {
      land.setTheme(themeOf(ref.current));
      land.setMood(mood());
    },
  });

  useEffect(() => {
    if (state !== "on") return;
    return watchTheme(ref.current, (theme) => scene.current?.setTheme(theme));
  }, [scene, state]);

  const latest = useRef(mood);
  useEffect(() => {
    latest.current = mood;
  });
  useEffect(() => {
    scene.current?.setMood(latest.current());
  }, [bloom, orbX, prop, scene, sun, weather]);
  useEffect(() => {
    const land = strip.current;
    if (state !== "on" || !land) return;
    const sizes = new ResizeObserver(() => scene.current?.setMood(latest.current()));
    sizes.observe(land);
    return () => sizes.disconnect();
  }, [scene, state]);

  // The still picture leaves once the living one has faded in behind it.
  const [gone, setGone] = useState(false);
  if (gone && state !== "on") setGone(false);

  return (
    <div
      ref={ref}
      aria-hidden
      className={`scene ${className}`}
      style={height ? ({ "--scene-h": height } as React.CSSProperties) : undefined}
    >
      <div ref={strip} className="scene-strip">
        {!gone && (
          <div
            className="scene-still"
            data-leaving={state === "on" || undefined}
            onTransitionEnd={() => state === "on" && setGone(true)}
          >
            <span
              className="scene-sun"
              style={{ left: `${orbX / 12}%`, top: `${(198 - sun * 132) / 3.6}%` }}
            />
            <span className="scene-photo" />
          </div>
        )}
      </div>
      {state === "off" && !simple && (
        <>
          <span className="shooting-star show-stars" />
          <Wildlife calm={weather === "rain" || weather === "mist"} />
        </>
      )}
    </div>
  );
}

/** Memoised: a page re-rendering must not touch its landscape. */
export const LivingScene = memo(LivingSceneBase);
