import type { GL, Scene } from "@/lib/gl/kit";

/** Every living picture, fetched only when one is needed. */
export const SCENES = {
  land: async () => (await import("@/components/scenery/landScene")).makeLand,
  pond: async () => (await import("@/components/pond/pondScene")).makePond,
  glass: async () => (await import("@/components/care/glassScene")).makeGlass,
  sky: async () => (await import("@/components/care/skyScene")).makeSky,
} satisfies Record<string, () => Promise<(gl: GL) => Scene>>;

export type SceneName = keyof typeof SCENES;
