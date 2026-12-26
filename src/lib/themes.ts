import type { ColorLabel, TaskPriority, TaskStatus, ThemeId } from "@/types/aurelia";

export interface ThemePreset {
  id: ThemeId;
  name: string;
  tagline: string;
  isDark: boolean;
  isPro: boolean;
  swatches: [string, string, string];
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "warm-linen",
    name: "Warm Linen",
    tagline: "Poppy meadow at sunrise",
    isDark: false,
    isPro: false,
    swatches: ["#FFD6B0", "#DC4A2A", "#3F9A73"],
  },
  {
    id: "midnight-obsidian",
    name: "Midnight Obsidian",
    tagline: "Moonlit garden full of fireflies",
    isDark: true,
    isPro: true,
    swatches: ["#2C2A63", "#F4C66C", "#83D8BD"],
  },
  {
    id: "botanical-mist",
    name: "Botanical Mist",
    tagline: "Green valley after morning rain",
    isDark: false,
    isPro: true,
    swatches: ["#CDEED9", "#1C6747", "#F08AA9"],
  },
  {
    id: "minimalist-snow",
    name: "Minimalist Snow",
    tagline: "Snowy peaks under the northern lights",
    isDark: false,
    isPro: false,
    swatches: ["#C3D6FF", "#3143D6", "#FF8FB5"],
  },
];

export const THEME_MAP: Record<ThemeId, ThemePreset> = Object.fromEntries(
  THEME_PRESETS.map((preset) => [preset.id, preset])
) as Record<ThemeId, ThemePreset>;

export function resolveThemeId(value: string | null | undefined): ThemeId {
  if (value && value in THEME_MAP) {
    return value as ThemeId;
  }
  return "warm-linen";
}

export interface ColorLabelMeta {
  id: ColorLabel;
  label: string;
  dot: string;
  bg: string;
  border: string;
  text: string;
}

export const COLOR_LABELS: Record<ColorLabel, ColorLabelMeta> = {
  terracotta: {
    id: "terracotta",
    label: "Terracotta",
    dot: "#E0553A",
    bg: "rgba(196, 109, 83, 0.12)",
    border: "rgba(196, 109, 83, 0.34)",
    text: "var(--lbl-terracotta, #98402A)",
  },
  sage: {
    id: "sage",
    label: "Sage",
    dot: "#4C9A72",
    bg: "rgba(95, 133, 109, 0.13)",
    border: "rgba(95, 133, 109, 0.35)",
    text: "var(--lbl-sage, #35604A)",
  },
  cobalt: {
    id: "cobalt",
    label: "Cobalt",
    dot: "#3F6BF0",
    bg: "rgba(56, 100, 229, 0.12)",
    border: "rgba(56, 100, 229, 0.34)",
    text: "var(--lbl-cobalt, #2A4CBC)",
  },
  amber: {
    id: "amber",
    label: "Champagne",
    dot: "#E9A526",
    bg: "rgba(201, 147, 59, 0.14)",
    border: "rgba(201, 147, 59, 0.36)",
    text: "var(--lbl-amber, #7A5210)",
  },
  plum: {
    id: "plum",
    label: "Plum",
    dot: "#9A62C7",
    bg: "rgba(139, 94, 131, 0.13)",
    border: "rgba(139, 94, 131, 0.35)",
    text: "var(--lbl-plum, #6E3F8C)",
  },
  slate: {
    id: "slate",
    label: "Slate",
    dot: "#64748B",
    bg: "rgba(100, 116, 139, 0.13)",
    border: "rgba(100, 116, 139, 0.35)",
    text: "var(--lbl-slate, #475569)",
  },
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; rank: number; pillClass: string }
> = {
  low: {
    label: "Low",
    rank: 1,
    pillClass: "bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
  },
  medium: {
    label: "Medium",
    rank: 2,
    pillClass: "bg-[rgba(56,100,229,0.11)] text-[var(--lbl-cobalt,#2A4CBC)]",
  },
  high: {
    label: "High",
    rank: 3,
    pillClass: "bg-[rgba(201,147,59,0.15)] text-[var(--lbl-amber,#7A5210)]",
  },
  urgent: {
    label: "Urgent",
    rank: 4,
    pillClass: "bg-[var(--danger)]/14 text-[var(--danger)]",
  },
};

export const STATUS_META: Record<TaskStatus, { label: string }> = {
  scheduled: { label: "Scheduled" },
  in_progress: { label: "In Progress" },
  completed: { label: "Completed" },
  archived: { label: "Archived" },
};

export const DEFAULT_CATEGORIES = [
  "Work",
  "Personal",
  "Health",
  "Study",
  "Deep Focus",
  "Admin",
] as const;
