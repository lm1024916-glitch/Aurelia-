"use client";

import { useCallback, useEffect, useRef } from "react";
import { themeOf, useScene, watchTheme } from "@/lib/gl/useScene";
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
  const latest = useRef(habits);
  const key = habits.map((h) => `${h.id}:${h.color}:${h.open}`).join("|");
  useEffect(() => {
    latest.current = habits;
  });

  /** Where every pad is right now. */
  const measure = useCallback(() => {
    const box = pond.current;
    if (!box) return [];
    const from = box.getBoundingClientRect();
    return latest.current.flatMap((habit, i) => {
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
    });
  }, [pond]);

  const { state, scene } = useScene<PondScene>(pond, "pond", {
    onOpen: (water) => {
      water.setTheme(themeOf(pond.current));
      water.setPads(measure());
    },
  });

  useEffect(() => {
    if (state === "off") return;
    return watchTheme(pond.current, (theme) => scene.current?.setTheme(theme));
  }, [pond, scene, state]);

  useEffect(() => {
    const box = pond.current;
    if (state === "off" || !box) return;
    const place = () => scene.current?.setPads(measure());
    place();
    // Long names, a new font or a turned phone all move the pads.
    const sizes = new ResizeObserver(place);
    sizes.observe(box);
    for (const el of box.querySelectorAll("li")) sizes.observe(el);
    return () => sizes.disconnect();
  }, [key, measure, pond, scene, state]);

  // The fish live with the water, so tell them what happens above it.
  useEffect(() => {
    const box = pond.current;
    if (state !== "on" || !box) return;
    const spot = (e: MouseEvent): [number, number] => {
      const from = box.getBoundingClientRect();
      return [e.clientX - from.left, e.clientY - from.top];
    };
    let last = 0;
    const move = (e: PointerEvent) => {
      if (e.timeStamp - last < 45) return;
      last = e.timeStamp;
      scene.current?.follow(...spot(e), e.pointerType === "mouse");
    };
    const leave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") scene.current?.leave();
    };
    const tap = (e: MouseEvent) => {
      if (!(e.target as Element).closest("button, a")) scene.current?.feed(...spot(e));
    };
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerleave", leave);
    box.addEventListener("click", tap);
    return () => {
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerleave", leave);
      box.removeEventListener("click", tap);
    };
  }, [pond, scene, state]);

  return state;
}
