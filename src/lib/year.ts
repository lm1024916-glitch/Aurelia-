import type { Json } from "@/types/database";

export type VisionKind = "picture" | "sticker" | "word" | "note";

export interface VisionItem {
  id: string;
  kind: VisionKind;
  /** Which picture or sticker. Empty for words and notes. */
  look: string;
  text: string;
  /** Middle of the item, in percent of the board. */
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
  size: number;
}

export interface YearPlan {
  word: string;
  vision: VisionItem[];
  saving_for: string;
  saving_goal: number;
  saving_now: number;
  saving_currency: string;
}

export const MOST_ITEMS = 24;
export const MOST_MONEY = 1_000_000_000;
export const LONGEST_WORD = 24;
export const LONGEST_NOTE = 60;
export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "JPY", "AUD", "CAD", "AED"];

const KINDS: VisionKind[] = ["picture", "sticker", "word", "note"];

const within = (value: unknown, low: number, high: number, other: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(high, Math.max(low, Math.round(value * 100) / 100))
    : other;

/** Whatever is stored, only a board the app can draw comes out. */
export function readVision(raw: unknown): VisionItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const items: VisionItem[] = [];
  for (const entry of raw.slice(0, MOST_ITEMS)) {
    if (typeof entry !== "object" || entry === null) continue;
    const item = entry as Record<string, unknown>;
    const kind = KINDS.find((k) => k === item.kind);
    if (!kind || typeof item.id !== "string" || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push({
      id: item.id.slice(0, 24),
      kind,
      look: typeof item.look === "string" ? item.look.slice(0, 24) : "",
      text: typeof item.text === "string" ? item.text.slice(0, LONGEST_NOTE) : "",
      x: within(item.x, 4, 96, 50),
      y: within(item.y, 4, 96, 50),
      turn: within(item.turn, -180, 180, 0),
      size: within(item.size, 0.6, 1.8, 1),
    });
  }
  return items;
}

export const EMPTY_PLAN: YearPlan = {
  word: "",
  vision: [],
  saving_for: "",
  saving_goal: 0,
  saving_now: 0,
  saving_currency: "",
};

export function readPlan(row: Record<string, unknown>): YearPlan {
  return {
    word: String(row.word ?? ""),
    vision: readVision(row.vision),
    saving_for: String(row.saving_for ?? ""),
    saving_goal: within(row.saving_goal, 0, MOST_MONEY, 0),
    saving_now: within(row.saving_now, 0, MOST_MONEY, 0),
    saving_currency: /^[A-Z]{3}$/.test(String(row.saving_currency)) ? String(row.saving_currency) : "",
  };
}

export const visionToJson = (items: VisionItem[]) => items as unknown as Json;

export function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Three handy amounts to drop in the jar. */
export function handyAmounts(currency: string) {
  if (currency === "INR") return [100, 500, 1000];
  if (currency === "JPY") return [1000, 5000, 10000];
  return [10, 50, 100];
}
