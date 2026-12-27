"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { runScene, type GL, type Scene } from "@/lib/gl/kit";

/** wait: not decided yet. on: drawing. off: this browser cannot, use the simple picture. */
export type SceneState = "wait" | "on" | "off";

/**
 * Puts a living picture inside `host`, behind everything else in it. Its code is
 * only fetched when the place it goes is about to come into view.
 */
export function useScene<T extends Scene>(
  host: React.RefObject<HTMLElement | null>,
  load: () => Promise<(gl: GL, canvas: HTMLCanvasElement) => T>,
  alpha = false
) {
  const [state, setState] = useState<SceneState>("wait");
  const scene = useRef<T | null>(null);
  const redraw = useRef<(() => void) | null>(null);
  const loader = useRef(load);
  // Phones may take the graphics away from a page in the background. Start afresh.
  const [round, setRound] = useState(0);

  useEffect(() => {
    const box = host.current;
    if (!box) return;
    let gone = false;
    let run: Awaited<ReturnType<typeof runScene>> = null;
    // A fresh canvas each time: one that lost its context can never draw again.
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "scene-canvas";
    canvas.style.visibility = "hidden";

    const fail = () => {
      scene.current = null;
      canvas.remove();
      if (!gone) setState("off");
    };
    const lost = () => {
      if (gone || round >= 5) return fail();
      setState("wait");
      setRound(round + 1);
    };
    const begin = async () => {
      try {
        const make = await loader.current();
        if (gone) return;
        box.prepend(canvas);
        let made: T | null = null;
        const started = await runScene(canvas, (gl) => (made = make(gl, canvas)), { alpha, onLost: lost });
        if (gone) {
          started?.stop();
          return;
        }
        if (!started) return fail();
        run = started;
        scene.current = made;
        redraw.current = run.refresh;
        canvas.style.visibility = "";
        setState("on");
      } catch {
        fail();
      }
    };
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        void begin();
      },
      { rootMargin: "500px" }
    );
    near.observe(box);
    return () => {
      gone = true;
      near.disconnect();
      run?.stop();
      scene.current = null;
      redraw.current = null;
      canvas.remove();
    };
  }, [alpha, host, round]);

  const refresh = useCallback(() => redraw.current?.(), []);
  return { state, scene, refresh };
}

/** Calls back with the theme now, and again whenever it changes. */
export function watchTheme(tell: (theme: string) => void) {
  const root = document.documentElement;
  const read = () => tell(root.getAttribute("data-theme") ?? "warm-linen");
  read();
  const watch = new MutationObserver(read);
  watch.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  return () => watch.disconnect();
}
