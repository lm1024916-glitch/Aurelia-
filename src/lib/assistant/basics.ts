import type {
  CreateTaskInput,
  DailyCheckinPatch,
  UpdateTaskInput,
} from "@/components/providers/AureliaProvider";
import type { Offer } from "@/lib/assistant/spread";
import { daysBetween, formatEditorialDate, formatTime, parseDateKey, timeToMinutes } from "@/lib/date";
import { parseNaturalTaskInput } from "@/lib/naturalLanguage";
import type {
  DailyCheckinRecord,
  HabitRecord,
  TaskPriority,
  TaskRecord,
  ThemeId,
  TimeFormat,
} from "@/types/aurelia";

/** What the parts of the assistant share: what it knows, what it can do, and small words. */

export interface World {
  today: string;
  /** Minutes since midnight. */
  now: number;
  timeFormat: TimeFormat;
  tasks: TaskRecord[];
  habits: HabitRecord[];
  /** Habits that are ticked today. */
  habitsDone: Set<number>;
  checkin: DailyCheckinRecord | null;
  goalsOn: boolean;
  /** Without this no reminder rings. */
  remindersOn: boolean;
  themes: { id: ThemeId; name: string; allowed: boolean }[];
  theme: ThemeId;
  /** What the person is called. */
  name?: string;
}

export type Action =
  | { do: "add"; task: CreateTaskInput }
  | { do: "change"; id: number; patch: UpdateTaskInput }
  | { do: "delete"; id: number }
  | { do: "add-habit"; title: string; perWeek: number }
  | { do: "tick-habit"; id: number }
  | { do: "delete-habit"; id: number }
  | { do: "add-goal"; title: string; date: string | null }
  | { do: "delete-goal"; id: number }
  | { do: "checkin"; patch: DailyCheckinPatch }
  | { do: "theme"; id: ThemeId }
  | { do: "open"; href: string }
  | { do: "focus" };

/** Where a task goes: a new day, a new time, or a step from where it is. */
export interface Target {
  date?: string;
  start?: string;
  end?: string | null;
  days?: number;
  minutes?: number;
}

export type Job =
  | { kind: "done" | "reopen" | "delete" | "when" }
  | { kind: "move"; to: Target | null }
  | { kind: "rename"; title: string }
  | { kind: "priority"; level: TaskPriority }
  | { kind: "remind"; minutes: number }
  | { kind: "note"; text: string };

/** One thing in a planned day. Without `at` it goes where there is room. */
export interface PlanItem {
  title: string;
  length: number;
  at: number | null;
  study: boolean;
}

/** A suggested day. It is kept while the person thinks about it, so "start at 5" can change it. */
export interface DayPlan {
  /** "days" is one session a day, until the exam. */
  kind: "study" | "steps" | "things" | "days";
  date: string;
  /** "maths exam" or "science project". With "days" it is what to do: "Study". */
  name: string;
  subjects: string[];
  /** Minutes of one session, and of all together when that was said. */
  length: number;
  minutes: number | null;
  many: number | null;
  from: number | null;
  until: number | null;
  exam: { title: string; day: string; known: boolean } | null;
  items: PlanItem[];
}

export type Waiting =
  | { for: "title"; date: string | null; start: string | null; end: string | null }
  | { for: "day"; tasks: CreateTaskInput[] }
  | { for: "target"; ids: number[] }
  | { for: "pick"; ids: number[]; job: Job }
  /** What to do on a given day. Everything in the answer becomes a task. */
  | { for: "things"; date: string; /** Asked in passing, so the answer may be about anything. */ soft?: boolean }
  /** The day of an exam or another big day, to plan towards. */
  | { for: "goal-day"; doing: string; name: string }
  /** The day of a trip or a party, to plan the steps before it. */
  | { for: "event-day"; name: string }
  /** `or` holds the other buttons, and what each of them does. */
  | { for: "yes"; actions: Action[]; reply: string; no: string; or?: Record<string, { actions: Action[]; reply: string }>; plan?: DayPlan; offer?: Offer };

export interface Memory {
  /** The tasks talked about last, so "move it to Friday" works. */
  about?: number[];
  /** What takes back the last change. */
  undo?: Action[];
  waiting?: Waiting;
  /** It just read out a list, so "and tomorrow?" asks for another one. */
  listed?: boolean;
}

export interface Turn {
  reply: string;
  /** What to read aloud, when that needs more than the words on the screen. */
  speech?: string;
  actions?: Action[];
  /** Tasks to show under the reply. Tasks that were just added are shown too. */
  show?: number[];
  choices?: string[];
  link?: { label: string; href: string };
  /** Shows the voice settings. */
  panel?: "voice";
  /** It only guesses what is meant. */
  unsure?: boolean;
  memory: Memory;
}

export const UNDO = "Undo";
export const TOMORROW = "Move it to tomorrow";
export const YES = "Yes";
export const NO = "No, leave it";

// --- Words -------------------------------------------------------------------

export const clean = (text: string) =>
  text.replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').replace(/[^\S\n]+/g, " ").trim();
export const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const list = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
export const isOpen = (task: TaskRecord) => task.status === "scheduled" || task.status === "in_progress";

export function dayName(key: string, today: string): string {
  const away = daysBetween(today, key);
  if (away === 0) return "today";
  const date = formatEditorialDate(key);
  if (away === 1) return `tomorrow, ${date}`;
  if (away === -1) return `yesterday, ${date}`;
  return Math.abs(away) > 300 ? `${date}, ${key.slice(0, 4)}` : date;
}
/** A day for small places: "today", "tomorrow" or "Tue, Jan 5". */
export function shortDay(key: string, today: string): string {
  const away = daysBetween(today, key);
  if (Math.abs(away) < 2) return away ? (away > 0 ? "tomorrow" : "yesterday") : "today";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(Math.abs(away) > 300 ? { year: "numeric" } : {}),
  }).format(parseDateKey(key));
}

export const onDay = (key: string, today: string) => `for ${dayName(key, today)}`;
export const atTime = (start: string | null | undefined, world: World) =>
  start ? ` at ${formatTime(start, world.timeFormat)}` : "";
export const describe = (task: TaskRecord, world: World) =>
  `"${task.title}" (${dayName(task.scheduled_date, world.today)}${atTime(task.start_time, world)})`;

export const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
export const DAY_END = 23 * 60 + 59;

export const read = (text: string, world: World) => parseNaturalTaskInput(text, world.today, world.now);

/** Words a task to do starts with. */
export const DOING =
  "attend|book|bring|buy|call|check|clean|collect|complete|cook|do|draft|drive|drop|eat|email|exercise|feed|file|finalise|finalize|finish|fix|get|give|go|iron|join|learn|make|meet|message|order|organise|organize|pack|paint|pay|pick|plan|plant|play(?! (?:(?:some|the|a|calm|soft|rain) )*(?:rain|music|songs?|sounds?|lo-?fi))|practice|practise|prepare|print|read|renew|repair|reply|research|return|revise|ring|run|sell|send|ship|shop|sort|stretch|study|submit|take|talk|text|tidy|train|try|update|visit|wake|walk|wash|watch|water|work|write";

// --- Finding things by name --------------------------------------------------

export const FILLER = new Set(
  "the a an my our this that to for of on at in with and task tasks todo to-do reminder item entry called named one from it its please i have thing about some".split(" ")
);
/** Words many tasks share. They count for less than the word that tells them apart. */
export const COMMON = new Set("appointment meeting class call work session time exam test lesson event practice visit".split(" "));

export const stem = (word: string) =>
  word.length > 5 && word.endsWith("ing") ? word.slice(0, -3) : word.length > 3 ? word.replace(/(?:es|s|e)$/, "") : word;
export const words = (text: string) =>
  (text.toLowerCase().replace(/'s\b/g, "").match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter((w) => !FILLER.has(w));

export function near(a: string, b: string): boolean {
  if (a === b) return true;
  const [x, y] = [stem(a), stem(b)];
  if (x === y) return true;
  if (x.length < 4 || y.length < 4) return false;
  if (x.startsWith(y) || y.startsWith(x)) return true;
  if (x[0] !== y[0] || Math.abs(x.length - y.length) > 1) return false;
  // One letter different, missing or swapped.
  let i = 0;
  while (i < x.length && x[i] === y[i]) i++;
  return (
    x.slice(i + 1) === y.slice(i + 1) ||
    x.slice(i + 1) === y.slice(i) ||
    x.slice(i) === y.slice(i + 1) ||
    (x[i] === y[i + 1] && x[i + 1] === y[i] && x.slice(i + 2) === y.slice(i + 2))
  );
}

/** How well a title fits what was said, from 0 to 1. */
export function fit(said: string[], title: string): number {
  const own = words(title);
  let total = 0;
  let found = 0;
  for (const word of said) {
    const weight = COMMON.has(stem(word)) || COMMON.has(word) ? 0.5 : 1;
    total += weight;
    if (own.some((w) => near(word, w))) found += weight;
  }
  return total ? found / total : 0;
}

export function best<T extends { title: string }>(said: string[], items: T[]): T[] {
  const scored = items.map((item) => ({ item, score: fit(said, item.title) }));
  const top = Math.max(0, ...scored.map((s) => s.score));
  if (top < 0.6) return [];
  const found = scored.filter((s) => s.score > top - 0.05).map((s) => s.item);
  const whole = found.filter((item) => words(item.title).length === said.length);
  return whole.length ? whole : found;
}

/** Soonest first: what is still to come, then what was missed. */
export const inOrder = (world: World) => (a: TaskRecord, b: TaskRecord) => {
  const late = (t: TaskRecord) => (t.scheduled_date < world.today ? 1 : 0);
  return (
    late(a) - late(b) ||
    (late(a) ? -1 : 1) * a.scheduled_date.localeCompare(b.scheduled_date) ||
    (timeToMinutes(a.start_time) ?? DAY_END) - (timeToMinutes(b.start_time) ?? DAY_END) ||
    a.id - b.id
  );
};

// --- Numbers and lists -------------------------------------------------------

export const SMALL = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
export const amount = (word: string | undefined): number | null => {
  if (!word) return null;
  const text = word.toLowerCase().replace(/,/g, "").trim();
  if (/^(?:a|an|another|one more)$/.test(text)) return 1;
  if (/^(?:some|a few|a couple(?: of)?)$/.test(text)) return null;
  const small = SMALL.indexOf(text);
  if (small >= 0) return small;
  const k = text.match(/^(\d+(?:\.\d+)?)\s*(?:k|thousand)$/);
  const n = k ? Number(k[1]) * 1000 : Number(text);
  return Number.isFinite(n) ? n : null;
};
export const sleepWords = (minutes: number) => {
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return [h ? count(h, "hour") : "", m ? count(m, "minute") : ""].filter(Boolean).join(" ");
};
export function listing(tasks: TaskRecord[], world: World, lead: string, withDay = false): Turn {
  const some = tasks.slice(0, 12);
  const more = tasks.length - some.length;
  return {
    reply: `${lead}${more ? ` Here are the first ${some.length}.` : ""}`,
    speech: `${lead} ${some.slice(0, 6).map((t) => `${t.title}${withDay ? ` ${onDay(t.scheduled_date, world.today)}` : ""}${atTime(t.start_time, world)}.`).join(" ")}${tasks.length > 6 ? " The rest is on the screen." : ""}`,
    show: some.map((t) => t.id),
    link: more ? { label: "Open All Tasks Hub", href: "/tasks" } : undefined,
    memory: { about: some.length === 1 ? [some[0].id] : [], listed: true },
  };
}
