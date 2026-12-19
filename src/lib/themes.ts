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
    tagline: "Soft cream, espresso ink & terracotta",
    isDark: false,
    isPro: false,
    swatches: ["#FAF8F5", "#C46D53", "#6E8776"],
  },
  {
    id: "midnight-obsidian",
    name: "Midnight Obsidian",
    tagline: "Deep charcoal, frosted glass & champagne gold",
    isDark: true,
    isPro: true,
    swatches: ["#0F1115", "#D7B474", "#7FA898"],
  },
  {
    id: "botanical-mist",
    name: "Botanical Mist",
    tagline: "Pale eucalyptus, forest ink & soft clay",
    isDark: false,
    isPro: true,
    swatches: ["#EFF3EE", "#3E6B56", "#BA7A61"],
  },
  {
    id: "minimalist-snow",
    name: "Minimalist Snow",
    tagline: "Crisp white, cool slate & cobalt focus",
    isDark: false,
    isPro: false,
    swatches: ["#F7F9FC", "#2F5BEA", "#0EA5A4"],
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
    dot: "#C46D53",
    bg: "rgba(196, 109, 83, 0.12)",
    border: "rgba(196, 109, 83, 0.34)",
    text: "#B2583F",
  },
  sage: {
    id: "sage",
    label: "Sage",
    dot: "#5F856D",
    bg: "rgba(95, 133, 109, 0.13)",
    border: "rgba(95, 133, 109, 0.35)",
    text: "#4B7059",
  },
  cobalt: {
    id: "cobalt",
    label: "Cobalt",
    dot: "#3864E5",
    bg: "rgba(56, 100, 229, 0.12)",
    border: "rgba(56, 100, 229, 0.34)",
    text: "#2D52C4",
  },
  amber: {
    id: "amber",
    label: "Champagne",
    dot: "#C9933B",
    bg: "rgba(201, 147, 59, 0.14)",
    border: "rgba(201, 147, 59, 0.36)",
    text: "#A47527",
  },
  plum: {
    id: "plum",
    label: "Plum",
    dot: "#8B5E83",
    bg: "rgba(139, 94, 131, 0.13)",
    border: "rgba(139, 94, 131, 0.35)",
    text: "#764C6F",
  },
  slate: {
    id: "slate",
    label: "Slate",
    dot: "#64748B",
    bg: "rgba(100, 116, 139, 0.13)",
    border: "rgba(100, 116, 139, 0.35)",
    text: "#516075",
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
    pillClass: "bg-[rgba(56,100,229,0.11)] text-[#3864E5]",
  },
  high: {
    label: "High",
    rank: 3,
    pillClass: "bg-[rgba(201,147,59,0.15)] text-[#B87E21]",
  },
  urgent: {
    label: "Urgent",
    rank: 4,
    pillClass: "bg-[rgba(196,79,68,0.14)] text-[#C44F44]",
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
