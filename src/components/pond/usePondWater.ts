"use client";

import { useEffect, useRef } from "react";
import { useScene, watchTheme } from "@/lib/gl/useScene";
import type { PondScene } from "@/components/pond/pondScene";
import type { ColorLabel } from "@/types/aurelia";

export interface PondHabit {
  id: number;
  color: ColorLabel;
  open: boolean;
}

/**
 * Draws the water, fish and flowers behind the real buttons, and keeps every
 * flower exactly where its button is.
 */
export function usePondWater(pond: React.RefObject<HTMLDivElement | null>, habits: PondHabit[]) {
  const { state, scene, refresh } = useScene<PondScene>(pond, async () => {
    const [{ makePond }, { PondLife }] = await Promise.all([
      import("@/components/pond/pondScene"),
      import("@/components/pond/pondLife"),
    ]);
    return (gl, canvas) => {
      const drawn = makePond(gl);
      drawn.setLife(new PondLife(canvas.parentElement as HTMLElement, drawn.touch));
      return drawn;
    };
  });
  const latest = useRef(habits);
  const key = habits.map((h) => `${h.id}:${h.color}:${h.open}`).join("|");

  useEffect(() => {
    latest.current = habits;
  });

  useEffect(() => {
    if (state !== "on") return;
    return watchTheme((theme) => {
      scene.current?.setTheme(theme);
      refresh();
    });
  }, [refresh, scene, state]);

  useEffect(() => {
    const box = pond.current;
    if (state !== "on" || !box) return;
    const place = () => {
      const from = box.getBoundingClientRect();
      scene.current?.setPads(
        latest.current.flatMap((habit, i) => {
          const spot = box.querySelector(`[data-pad="${habit.id}"]`)?.getBoundingClientRect();
          if (!spot) return [];
          return {
            id: habit.id,
            x: spot.left - from.left + spot.width / 2,
            y: spot.top - from.top + spot.height / 2,
            r: spot.width / 2,
            open: habit.open,
            color: habit.color,
            turn: i * 1.17 + 0.4,
          };
        })
      );
      refresh();
    };
    place();
    // Long names, a new font or a turned phone all move the pads.
    const sizes = new ResizeObserver(place);
    sizes.observe(box);
    for (const el of box.querySelectorAll("li")) sizes.observe(el);
    return () => sizes.disconnect();
  }, [key, pond, refresh, scene, state]);

  return state;
}
