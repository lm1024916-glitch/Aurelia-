"use client";

import { useEffect, useRef, useState } from "react";
import { openStage, shelve, takeShelved, takeTurn, type Kept } from "@/lib/gl/open";
import type { Scene } from "@/lib/gl/kit";
import type { SceneName } from "@/lib/gl/scenes";
import type { Stage, StageNews, StageView } from "@/lib/gl/stage";

/** wait: not decided yet. on: drawing. off: this browser cannot, use the simple picture. */
export type SceneState = "wait" | "on" | "off";

/** What the page may ask of a scene. Answers never come back, so nothing has to wait. */
export type Remote<T extends Scene> = {
  [K in Exclude<keyof T, keyof Scene> as T[K] extends (...args: never[]) => void ? K : never]: T[K];
};

const remote = <T extends Scene>(stage: Stage) =>
  new Proxy({} as Remote<T>, {
    get: (_, method) => (...args: unknown[]) => stage.call(String(method), args),
  });

/** A device that could not keep up once is not asked again until the app is next opened. */
const SLOW = "aurelia-simple-pictures";
/** Its glass stops blurring too, which costs a slow graphics chip the most. */
const plainGlass = () => document.documentElement.setAttribute("data-plain", "");
function isSlow() {
  try {
    const slow = sessionStorage.getItem(SLOW) !== null;
    if (slow) plainGlass();
    return slow;
  } catch {
    return false;
  }
}
function rememberSlow() {
  plainGlass();
  try {
    sessionStorage.setItem(SLOW, "1");
  } catch {
    // Private windows may refuse. Then every picture finds out for itself.
  }
}

/** Phones have tiny dots and small graphics chips: a little softer looks the same. */
function startingSharpness() {
  const dots = Math.max(1, window.devicePixelRatio || 1);
  if (!window.matchMedia("(pointer: coarse)").matches) return Math.min(2, dots);
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const modest = memory <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
  return Math.min(modest ? 1 : 1.5, dots);
}

/**
 * Puts a living picture inside `host`, behind everything else in it. Its code is
 * only fetched when the place it goes is about to come into view. With
 * `letGo`, a picture far off the screen gives its memory back. With `reuse`, the
 * next page takes over this picture instead of preparing its own.
 */
export function useScene<T extends Scene>(
  host: React.RefObject<HTMLElement | null>,
  name: SceneName,
  {
    alpha = false,
    letGo = false,
    reuse = false,
    skip = false,
    onOpen,
  }: {
    alpha?: boolean;
    letGo?: boolean;
    reuse?: boolean;
    skip?: boolean;
    /** Tells a new picture everything it should show, before anyone sees it. */
    onOpen?: (scene: Remote<T>) => void;
  } = {}
) {
  const [state, setState] = useState<SceneState>("wait");
  const scene = useRef<Remote<T> | null>(null);
  // Phones may take the graphics away from a page in the background. Start afresh.
  const [round, setRound] = useState(0);
  const losses = useRef(0);
  const greet = useRef(onOpen);
  useEffect(() => {
    greet.current = onOpen;
  });

  useEffect(() => {
    const box = host.current;
    if (!box || skip) return;
    let gone = false;
    let stage: Stage | null = null;
    let finish: (() => void) | null = null;
    let ready = false;
    // A fresh canvas each time: one that was handed over can never come back.
    let canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "scene-canvas";
    canvas.style.visibility = "hidden";
    let ear: Kept["ear"] = { hear: () => {} };

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const view: StageView = { w: 0, h: 0, sharp: startingSharpness(), seen: false, still: still.matches };
    const tellStage = (change: Partial<StageView>) => {
      Object.assign(view, change);
      stage?.view({ ...view });
    };
    let onScreen = false;
    const looked = () => tellStage({ seen: onScreen && !document.hidden, still: still.matches });

    const hear = (news: StageNews) => {
      finish?.();
      if (gone) return;
      ready = news === "ready";
      if (ready) {
        canvas.style.visibility = "";
        setState("on");
        return;
      }
      if (news === "slow") rememberSlow();
      if (news === "lost" && losses.current < 5) {
        losses.current++;
        setState("wait");
        setRound((n) => n + 1);
        return;
      }
      stage = null;
      scene.current = null;
      canvas.remove();
      setState("off");
    };

    const begin = async () => {
      if (isSlow()) return hear("failed");
      const kept = reuse ? takeShelved(name) : undefined;
      if (kept) {
        ({ canvas, stage, ear } = kept);
        ear.hear = hear;
        box.prepend(canvas);
        scene.current = remote<T>(stage);
        greet.current?.(scene.current);
        tellStage({ w: canvas.clientWidth, h: canvas.clientHeight });
        sizes.observe(canvas);
        // Two frames, so it is never seen at its old size.
        setTimeout(() => !gone && stage && ear.hear("ready"), 60);
        return;
      }
      finish = await takeTurn();
      if (gone) return finish();
      box.prepend(canvas);
      view.w = canvas.clientWidth;
      view.h = canvas.clientHeight;
      try {
        ear.hear = hear;
        const opened = await openStage(canvas, name, alpha, { ...view }, (news) => ear.hear(news));
        if (gone) return opened.stop();
        stage = opened;
        scene.current = remote<T>(opened);
        greet.current?.(scene.current);
        sizes.observe(canvas);
      } catch {
        hear("failed");
      }
    };

    const sizes = new ResizeObserver(() => {
      if (canvas.clientWidth === view.w && canvas.clientHeight === view.h) return;
      tellStage({ w: canvas.clientWidth, h: canvas.clientHeight });
    });
    let begun = false;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !begun) {
          begun = true;
          void begin();
        }
      },
      { rootMargin: "300px" }
    );
    const far = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting || !stage) return;
        setState("wait");
        setRound((n) => n + 1);
      },
      { rootMargin: "1400px" }
    );
    const views = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      looked();
    });
    near.observe(box);
    views.observe(box);
    if (letGo) far.observe(box);
    document.addEventListener("visibilitychange", looked);
    still.addEventListener("change", looked);
    return () => {
      gone = true;
      finish?.();
      for (const o of [near, far, views, sizes]) o.disconnect();
      document.removeEventListener("visibilitychange", looked);
      still.removeEventListener("change", looked);
      if (reuse && ready && stage) {
        tellStage({ seen: false });
        shelve(name, { canvas, stage, ear });
      } else {
        stage?.stop();
      }
      scene.current = null;
      canvas.style.visibility = "hidden";
      canvas.remove();
    };
  }, [alpha, host, letGo, name, reuse, round, skip]);

  return { state, scene };
}

/** The theme a thing stands in. Previews of other themes have their own. */
export function themeOf(el: Element | null) {
  const root = el?.closest("[data-theme]") ?? document.documentElement;
  return root.getAttribute("data-theme") ?? "warm-linen";
}

/** Calls back with the theme around `el` now, and again whenever it changes. */
export function watchTheme(el: Element | null, tell: (theme: string) => void) {
  const root = el?.closest("[data-theme]") ?? document.documentElement;
  const read = () => tell(themeOf(root));
  read();
  const watch = new MutationObserver(read);
  watch.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  return () => watch.disconnect();
}
