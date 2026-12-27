import type { FromWorker, ToWorker } from "@/lib/gl/worker";
import type { SceneName } from "@/lib/gl/scenes";
import type { Stage, StageNews, StageView } from "@/lib/gl/stage";

/**
 * Opens living pictures, one at a time and never while the app is still
 * opening. They are drawn by a worker, so however hard a picture is to prepare,
 * buttons and scrolling stay quick.
 */
let worker: Worker | null | undefined;
let nextId = 1;
const listeners = new Map<number, (news: StageNews) => void>();

function getWorker() {
  if (worker !== undefined) return worker;
  try {
    if (typeof Worker === "undefined" || !("transferControlToOffscreen" in HTMLCanvasElement.prototype)) {
      return (worker = null);
    }
    const made = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    made.onmessage = ({ data }: MessageEvent<FromWorker>) => listeners.get(data.id)?.(data.news);
    // If the worker itself cannot start, pictures move next to the page instead.
    made.onerror = () => {
      made.terminate();
      worker = null;
      const all = [...listeners.values()];
      listeners.clear();
      for (const tell of all) tell("lost");
    };
    worker = made;
  } catch {
    worker = null;
  }
  return worker;
}

/** Resolves when the page has settled and has a free moment. */
const settled = () =>
  new Promise<void>((done) => {
    const rest = () =>
      "requestIdleCallback" in window
        ? window.requestIdleCallback(() => done(), { timeout: 1200 })
        : setTimeout(done, 200);
    if (document.readyState === "complete") rest();
    else window.addEventListener("load", rest, { once: true });
  });

let line: Promise<unknown> = Promise.resolve();

/** Waits for a turn, so two pictures are never prepared together. `done` lets the next one go. */
export function takeTurn(): Promise<() => void> {
  let done = () => {};
  const mine = new Promise<void>((next) => (done = next));
  const before = line;
  line = mine;
  return before.then(settled).then(() => done);
}

/** A finished picture taken off one page, ready to be hung on the next. */
export interface Kept {
  canvas: HTMLCanvasElement;
  stage: Stage;
  /** Who hears the news now. Changes hands together with the picture. */
  ear: { hear: (news: StageNews) => void };
}

const shelf = new Map<SceneName, { kept: Kept; timer: ReturnType<typeof setTimeout> }>();

/** Keeps one picture for a moment, so moving between pages never starts from nothing. */
export function shelve(name: SceneName, kept: Kept) {
  const old = takeShelved(name);
  old?.stage.stop();
  kept.ear.hear = () => {
    takeShelved(name)?.stage.stop();
  };
  shelf.set(name, { kept, timer: setTimeout(() => takeShelved(name)?.stage.stop(), 20_000) });
}

export function takeShelved(name: SceneName): Kept | undefined {
  const found = shelf.get(name);
  if (!found) return undefined;
  clearTimeout(found.timer);
  shelf.delete(name);
  return found.kept;
}

export async function openStage(
  canvas: HTMLCanvasElement,
  name: SceneName,
  alpha: boolean,
  view: StageView,
  tell: (news: StageNews) => void
): Promise<Stage> {
  const w = getWorker();
  if (!w) {
    const { startStage } = await import("@/lib/gl/stage");
    return startStage(canvas, name, alpha, view, tell);
  }
  const id = nextId++;
  const say = (message: ToWorker, move: Transferable[] = []) => w.postMessage(message, move);
  listeners.set(id, tell);
  const off = canvas.transferControlToOffscreen();
  say({ do: "start", id, canvas: off, name, alpha, view }, [off]);
  return {
    view: (next) => say({ do: "view", id, view: next }),
    call: (method, args) => say({ do: "call", id, method, args }),
    stop: () => {
      listeners.delete(id);
      say({ do: "stop", id });
    },
  };
}
