/** The colours of each theme's landscape, shared by the painted art and the shaders. */
export interface LandLook {
  sky: [string, string, string];
  sun: string;
  glow: string;
  cloudLit: string;
  cloudDark: string;
  haze: string;
  /** Mountains, far to near: shaded side and sunny side. */
  ranges: [string, string][];
  /** Hills, far to near: shaded and sunny. */
  hills: [string, string][];
  lake: string;
  blooms: [string, string, string, string];
  leaf: [string, string, string];
  bark: string;
  /** Light falling on everything painted. */
  light: [number, number, number];
  night: number;
  snow: number;
  cloud: number;
  rays: number;
  aurora: number;
  drift: "petals" | "fireflies" | "snow";
  birds: boolean;
  butterflies: boolean;
}

export const LAND_LOOKS: Record<string, LandLook> = {
  // A poppy meadow at sunrise: rose, apricot and gold.
  "warm-linen": {
    sky: ["#f8b4b0", "#ffcaa0", "#fff0cf"],
    sun: "#fff3c4",
    glow: "#ff9d54",
    cloudLit: "#fff6ea",
    cloudDark: "#eda3a8",
    haze: "#ffdcbb",
    ranges: [["#dba3bb", "#f8c4b6"], ["#b57fae", "#eaa7a6"], ["#855f95", "#cf8b98"]],
    hills: [["#5f8f6a", "#c6c878"], ["#3f8058", "#a8c65e"], ["#24603f", "#74a94a"]],
    lake: "#e79a94",
    blooms: ["#ee4b2f", "#ffb02e", "#9d78ea", "#f77fa9"],
    leaf: ["#1f5c3c", "#3f9158", "#a5cf6b"],
    bark: "#5d3a35",
    light: [1.03, 0.98, 0.92],
    night: 0, snow: 0, cloud: 0.9, rays: 0.55, aurora: 0,
    drift: "petals", birds: true, butterflies: true,
  },
  // A moonlit garden: deep indigo with a glow of teal.
  "midnight-obsidian": {
    sky: ["#0f1232", "#232660", "#54488f"],
    sun: "#fff3d2",
    glow: "#8f86e8",
    cloudLit: "#7a74bd",
    cloudDark: "#2c2c62",
    haze: "#4c4890",
    ranges: [["#38397a", "#5d5ba6"], ["#292c64", "#474a92"], ["#1c2150", "#353b7c"]],
    hills: [["#16244c", "#2f4a78"], ["#102043", "#25506a"], ["#0a1733", "#1b4757"]],
    lake: "#2a2f70",
    blooms: ["#ff8fbd", "#f8cf78", "#b196ff", "#74dcec"],
    leaf: ["#12363f", "#24685f", "#5fb79a"],
    bark: "#1d1f3f",
    light: [0.62, 0.68, 0.95],
    night: 1, snow: 0, cloud: 0.4, rays: 0, aurora: 0.32,
    drift: "fireflies", birds: false, butterflies: false,
  },
  // A green valley after morning rain, with gold light through the mist.
  "botanical-mist": {
    sky: ["#9fdac6", "#c9eed8", "#fbf6cf"],
    sun: "#fffbd6",
    glow: "#ffe27a",
    cloudLit: "#fbfff7",
    cloudDark: "#a4d3c0",
    haze: "#e2f3da",
    ranges: [["#9accb8", "#c6e6cd"], ["#6fae98", "#a5d2ab"], ["#4a8f79", "#82ba8a"]],
    hills: [["#3c8a66", "#a3cf7c"], ["#2a7552", "#83bd62"], ["#165039", "#4f9a50"]],
    lake: "#8fcdb6",
    blooms: ["#f284a6", "#fbca3f", "#fffaf0", "#ee7d53"],
    leaf: ["#154a33", "#2f8557", "#9ccf6d"],
    bark: "#4a3b2c",
    light: [0.98, 1.02, 0.95],
    night: 0, snow: 0, cloud: 0.7, rays: 0.8, aurora: 0,
    drift: "petals", birds: true, butterflies: true,
  },
  // Snowy peaks at first light, under pastel northern lights.
  "minimalist-snow": {
    sky: ["#93b2fb", "#c0d2ff", "#ffeaf0"],
    sun: "#fffaf0",
    glow: "#ffc3d4",
    cloudLit: "#ffffff",
    cloudDark: "#b7c8f4",
    haze: "#e6ecff",
    ranges: [["#9fb4ec", "#e9edff"], ["#7f97dd", "#dfe7ff"], ["#6680cc", "#d3defc"]],
    hills: [["#a9bff0", "#f3f7ff"], ["#b9ccf6", "#fbfcff"], ["#c5d5f9", "#ffffff"]],
    lake: "#a8c6f6",
    blooms: ["#7a5cf5", "#ffc94d", "#ffffff", "#ff8fb5"],
    leaf: ["#1f4a63", "#3a7787", "#8fc4c4"],
    bark: "#4b4668",
    light: [0.98, 1, 1.05],
    night: 0, snow: 1, cloud: 0.6, rays: 0.25, aurora: 0.55,
    drift: "snow", birds: true, butterflies: false,
  },
};
