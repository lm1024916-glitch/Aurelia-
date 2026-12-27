import { prepared, type GL, type Scene } from "@/lib/gl/kit";
import { SCENES, type SceneName } from "@/lib/gl/scenes";

/**
 * Runs one living picture. This file knows nothing about the page, so the same
 * code works in a worker (where it can never slow the app down) and, for older
 * browsers, next to the page.
 */
export interface StageView {
  w: number;
  h: number;
  /** The sharpness to start with. Slow devices are given less as they go. */
  sharp: number;
  /** On the screen, in a tab somebody is looking at. */
  seen: boolean;
  /** The person asked for less motion: show a still picture. */
  still: boolean;
}

/** slow: this device cannot keep up, so the simple picture serves it better. */
export type StageNews = "ready" | "failed" | "lost" | "slow";

export interface Stage {
  view(next: StageView): void;
  call(method: string, args: unknown[]): void;
  stop(): void;
}

const LEAST_SHARP = 0.6;
/** Screens can refresh 120 times a second. Sixty is smooth and kinder to the battery. */
const PACE = 1000 / 75;
const EASY_PACE = 1000 / 34;

export function startStage(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  name: SceneName,
  alpha: boolean,
  first: StageView,
  tell: (news: StageNews) => void
): Stage {
  let gl: GL | null = null;
  let scene: Scene | null = null;
  let view = first;
  let sharp = first.sharp;
  let id = 0;
  let last = 0;
  let beat = 0;
  let stopped = false;
  let easy = false;
  let tired = 0;
  let ready = false;
  let frames = 0;
  let spent = 0;
  const waiting: [string, unknown[]][] = [];

  const fit = () => {
    if (!scene || !view.w || !view.h) return;
    canvas.width = Math.max(1, Math.round(view.w * sharp));
    canvas.height = Math.max(1, Math.round(view.h * sharp));
    scene.resize(view.w, view.h, sharp);
  };

  /**
   * Too slow for this device? First draw less sharply, then half as often, and if
   * even that is too much, give up. A smooth app matters more than a pretty one.
   */
  const watch = (gap: number) => {
    // One long pause is the phone doing something else, not this picture.
    if (gap > 600) return;
    frames++;
    spent += gap;
    if (frames < 24 && spent < 700) return;
    const usual = spent / frames;
    frames = 0;
    spent = 0;
    if (easy) {
      if (usual < 60) tired = 0;
      else if (++tired > 2) {
        stop();
        tell("slow");
      }
    } else if (usual > 21) {
      if (sharp > LEAST_SHARP) {
        sharp = usual > 42 ? LEAST_SHARP : Math.max(LEAST_SHARP, sharp * 0.75);
        fit();
      } else {
        easy = true;
      }
    }
  };

  const tick = (now: number) => {
    id = requestAnimationFrame(tick);
    watch(now - beat);
    beat = now;
    if (stopped) return;
    const gap = now - last;
    if (gap < (easy ? EASY_PACE : PACE) - 1.5) return;
    last = now;
    scene?.frame(Math.min(0.05, gap / 1000));
  };

  let stillSoon: ReturnType<typeof setTimeout> | undefined;
  /** One settled picture, however many changes arrive together. */
  const drawStill = () => {
    if (stopped || !view.still) return;
    for (let i = 0; i < 50; i++) scene?.frame(0.05);
  };

  const wake = () => {
    cancelAnimationFrame(id);
    clearTimeout(stillSoon);
    if (stopped || !ready || !scene || !view.w) return;
    if (view.still) {
      stillSoon = setTimeout(drawStill, 0);
    } else if (view.seen) {
      last = beat = performance.now();
      frames = spent = 0;
      id = requestAnimationFrame(tick);
    }
  };

  const run = (method: string, args: unknown[]) => {
    const act = (scene as unknown as Record<string, unknown>)[method];
    if (typeof act === "function") act.apply(scene, args);
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(id);
    canvas.removeEventListener("webglcontextlost", onLost);
    scene?.dispose();
    scene = null;
    gl = null;
  };

  const onLost = (e: Event) => {
    e.preventDefault();
    if (stopped) return;
    stop();
    tell("lost");
  };

  const begin = async () => {
    const make = await SCENES[name]();
    if (stopped) return;
    gl = canvas.getContext("webgl2", {
      alpha,
      antialias: true,
      depth: true,
      premultipliedAlpha: true,
      powerPreference: "low-power",
      // Without a real graphics chip the processor would draw all this. Too slow.
      failIfMajorPerformanceCaveat: true,
    }) as GL | null;
    if (!gl) throw new Error("No WebGL 2");
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) {
      throw new Error("No float pictures");
    }
    scene = make(gl);
    while (gl && !prepared(gl)) await new Promise((next) => setTimeout(next, 30));
    if (stopped || !scene) return;
    for (const [method, args] of waiting.splice(0)) run(method, args);
    fit();
    scene.frame(0);
    canvas.addEventListener("webglcontextlost", onLost);
    ready = true;
    wake();
    tell("ready");
  };
  begin().catch(() => {
    if (stopped) return;
    stop();
    tell("failed");
  });

  return {
    view(next) {
      const sized = next.w !== view.w || next.h !== view.h;
      const changed = next.seen !== view.seen || next.still !== view.still;
      view = next;
      if (!ready || stopped) return;
      if (sized) {
        fit();
        scene?.frame(0);
      }
      if (changed || (sized && view.still)) wake();
    },
    call(method, args) {
      if (stopped) return;
      if (!ready) {
        waiting.push([method, args]);
        return;
      }
      run(method, args);
      if (view.still) wake();
    },
    stop,
  };
}
