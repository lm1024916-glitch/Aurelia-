/// <reference lib="webworker" />
import { startStage, type Stage, type StageNews, type StageView } from "@/lib/gl/stage";
import type { SceneName } from "@/lib/gl/scenes";

export type ToWorker =
  | { do: "start"; id: number; canvas: OffscreenCanvas; name: SceneName; alpha: boolean; view: StageView }
  | { do: "view"; id: number; view: StageView }
  | { do: "call"; id: number; method: string; args: unknown[] }
  | { do: "stop"; id: number };

export type FromWorker = { id: number; news: StageNews };

const stages = new Map<number, Stage>();

self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if (data.do === "start") {
    const { id } = data;
    const tell = (news: StageNews) => self.postMessage({ id, news } satisfies FromWorker);
    stages.set(id, startStage(data.canvas, data.name, data.alpha, data.view, tell));
    return;
  }
  const stage = stages.get(data.id);
  if (data.do === "view") stage?.view(data.view);
  else if (data.do === "call") stage?.call(data.method, data.args);
  else {
    stage?.stop();
    stages.delete(data.id);
  }
};
