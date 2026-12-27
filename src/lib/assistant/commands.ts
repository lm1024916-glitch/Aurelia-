import type {
  CreateTaskInput,
  DailyCheckinPatch,
  UpdateTaskInput,
} from "@/components/providers/AureliaProvider";
import { inDanger } from "@/lib/assistant/safety";
import {
  addDays,
  daysBetween,
  formatEditorialDate,
  formatTime,
  getDurationMinutes,
  getWeekDates,
  normalizeTimeString,
  parseDateKey,
  timeToMinutes,
} from "@/lib/date";
import { parseNaturalTaskInput, type ParsedNaturalTask } from "@/lib/naturalLanguage";
import type {
  DailyCheckinRecord,
  HabitRecord,
  TaskPriority,
  TaskRecord,
  ThemeId,
  TimeFormat,
} from "@/types/aurelia";

/**
 * The part of the assistant that does things: it reads a plain sentence and says which
 * tasks, habits or settings to change. It runs on the person's own device, with the
 * tasks that are already loaded there, so it answers at once and nothing of it is kept
 * in the support chat. Anything it doesn't recognise returns null and goes to the
 * support assistant on the server.
 */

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
interface Target {
  date?: string;
  start?: string;
  end?: string | null;
  days?: number;
  minutes?: number;
}

type Job =
  | { kind: "done" | "reopen" | "delete" | "when" }
  | { kind: "move"; to: Target | null }
  | { kind: "rename"; title: string }
  | { kind: "priority"; level: TaskPriority }
  | { kind: "remind"; minutes: number }
  | { kind: "note"; text: string };

type Waiting =
  | { for: "title"; date: string | null; start: string | null; end: string | null }
  | { for: "day"; tasks: CreateTaskInput[] }
  | { for: "target"; ids: number[] }
  | { for: "pick"; ids: number[]; job: Job }
  | { for: "yes"; actions: Action[]; reply: string; no: string; or?: Record<string, Action[]> };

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
  memory: Memory;
}

export const DO_CHOICES = ["What do I have today?", "Add a task", "What did I miss?", "What can you do?"];
const UNDO = "Undo";
const TOMORROW = "Move it to tomorrow";
const YES = "Yes";
const NO = "No, leave it";

const EXAMPLES = `Just say or write it in your own words. For example:
• "Dentist on 5 January at 4"
• "Gym at 6 and call Mom at 8 tomorrow"
• "What do I have on Friday?"
• "Move the dentist to Monday"
• "I finished my homework"
• "Remind me 10 minutes before yoga"
• "I drank 2 glasses of water"
• "Delete the yoga class"
You can always say "undo".`;

// --- Words -------------------------------------------------------------------

const POLITE =
  /^(?:(?:hey|hi|hello|ok(?:ay)?|alright|so|well|now|and|also|then|please|pls|plz|kindly|just|aurelia|assistant|umm?|uhh?|yes|yeah|actually|sorry|wait|oh|no(?=,? (?:make|move|change|put|delete|add|mark|undo)\b))\b[\s,!.]*|(?:can|could|would|will) (?:you|u) (?:please |kindly |also |just )*(?:help me (?:to )?)?|i(?:'d| would)? (?:want|need|like) (?:you|u) to |i want (?:that )?(?:you|u) (?=\w))/i;
const VERB =
  "add|create|schedule|set|put|insert|enter|make|delete|remove|erase|cancel|clear|move|reschedule|postpone|delay|push|shift|change|rename|mark|tick|check|complete|finish|show|see|know|list|open|start|note|book|plan|remind|log|switch";
const WANT = new RegExp(`^(?:i(?:'d| would) like to|(?:i )?(?:want|need|have|wanna)(?: to)?|let me|let's|help me(?: to)?|we need to) (?=(?:${VERB})\\b)`, "i");
/** How a sentence starts when it asks for an explanation. */
const QUESTION =
  /^(?:how\b|why\b|where\b|who\b|whose\b|can (?:i|we|it)\b|could i\b|may i\b|should i\b|is (?:it|there a way|the|this|my|aurelia)\b|are (?:you|there|my|the)\b|does\b|do (?:you|i need|i have to)\b|did\b|will (?:it|the|my|i)\b|when (?:will|do|does|can|should)\b|what\b|which\b|tell me\b|explain\b)/i;
/** Something is not working: that is for the support assistant. */
const TROUBLE =
  /\b(can'?t|cannot|can not|couldn'?t|won'?t|doesn'?t|don'?t work|didn'?t (?:work|ring|save|show|open|load|come|get)|isn'?t|not (?:working|able|showing|saving|opening|loading|ringing)|unable|error|bug|broken|crash\w*|glitch\w*|stuck|frozen|keeps?|disappear\w*|vanish\w*|wrong)\b/i;
/** The person's account or the app itself, which this part never touches. */
const ACCOUNT =
  /\b(account|subscription|subscribe|refund|pro (?:plan|version)|aurelia pro|membership|password|log ?in|sign ?in|sign ?up|e-?mail address|my e-?mail|my name|profile|my (?:data|details|age|phone number)|charged?(?: me)?|debited|premium|(?<!ipad |macbook |iphone )pro|(?:my )?money (?:back|again)|(?:give|return|refund) my money|contact details|parent'?s? e-?mail|about me|the app|this app|aurelia|website|support team|to the team$|a person|a human|someone|customer (?:care|service))\b/i;
/** Words a task to do starts with. */
const DOING =
  "attend|book|bring|buy|call|check|clean|collect|complete|cook|do|draft|drive|drop|email|exercise|feed|file|finalise|finalize|finish|fix|get|give|go|iron|join|learn|make|meet|message|order|organise|organize|pack|paint|pay|pick|plan|plant|practice|practise|prepare|print|read|renew|repair|reply|research|return|revise|ring|run|sell|send|ship|shop|sort|stretch|study|submit|take|talk|text|tidy|train|try|update|visit|wake|walk|wash|watch|water|work|write";

const DOING_FIRST = new RegExp(`^(?:${DOING})\\b`, "i");

/** Parts of the app itself. "Sort tasks by priority" is a question about it, not a plan. */
const APP_THINGS =
  /\b(?:tasks?|to-?dos?|reminders?|alerts?|notifications?|habits?|goals?|vision board|themes?|calendar|streaks?|trees?|forest|reels?|shorts?|tiktok|feeds?|blockers?|limits?|timer|settings?|widgets?|apps?|focus (?:mode|studio|lock)|boundar(?:y|ies)|not[ -]to[ -]do)\b/i;
/** Things kept in other places of the app, so not the name of a task. */
const OTHER_THINGS =
  /^(?:(?:a|an|my|the|some|new|more)\s+)*(?:steps?|water|sleep|workouts?|photos?|pictures?|songs?|music|friends?|widgets?|rules?|boundar(?:y|ies)|trees?|limits?|apps?|reels?|shorts?|feeds?|e-?mails?|phone number|address|cards?|payments?|images?|quotes?|moods?|(?:not[ -]to[ -]do|boundary) (?:rule|item|list))$/i;

/** What people tell the support assistant they have. */
const FOR_SUPPORT = /\b(?:idea|question|problem|issue|suggestion|complaint|feedback|doubt|query|trouble|request|help)\b/i;

const LISTISH = /\b(tasks?|to-?dos?|plans?|schedule|agenda|appointments?|meetings?|events?|day|calendar|things|anything|something|work|list|reminders?)\b/i;

const clean = (text: string) =>
  text.replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').replace(/[^\S\n]+/g, " ").trim();
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const isOpen = (task: TaskRecord) => task.status === "scheduled" || task.status === "in_progress";

const MISSPELT: Record<string, string> = {
  cre: "create", cra: "create", she: "schedule", sch: "schedule", sce: "schedule",
  rem: "remind", del: "delete", dle: "delete", res: "reschedule",
};

/** Takes "please", "can you" and the like off the front, and thanks off the end. */
function plainly(message: string): string {
  let text = clean(message)
    .replace(/^((?:\S+ ){0,6}?)(creat|cretae|creaet|craete|shedule|schedul|scedule|shedul|remaind|remined|remid|delet|delte|dlete|reschedule|reshedule)(?= )/i, (_, lead, verb) => lead + MISSPELT[verb.toLowerCase().slice(0, 3)])
    .replace(/\b(?:taks|tsak|tast|taske)(s?)\b/gi, "task$1")
    .replace(/[\s,]*(?:\b(?:please|pls|plz|for me|thanks|thank you|okay\??|ok\??)\b[\s.!]*)+$/i, "")
    .replace(/[\s.!]+$/, "");
  for (let before = ""; before !== text; ) {
    before = text;
    text = text.replace(POLITE, "").replace(WANT, "");
  }
  return text;
}

// --- Dates and times in words ------------------------------------------------

function dayName(key: string, today: string): string {
  const away = daysBetween(today, key);
  if (away === 0) return "today";
  const date = formatEditorialDate(key);
  if (away === 1) return `tomorrow, ${date}`;
  if (away === -1) return `yesterday, ${date}`;
  return Math.abs(away) > 300 ? `${date}, ${key.slice(0, 4)}` : date;
}
const onDay = (key: string, today: string) => `for ${dayName(key, today)}`;
const atTime = (start: string | null | undefined, world: World) =>
  start ? ` at ${formatTime(start, world.timeFormat)}` : "";
const describe = (task: TaskRecord, world: World) =>
  `"${task.title}" (${dayName(task.scheduled_date, world.today)}${atTime(task.start_time, world)})`;

const ALERTS = { label: "Open reminder settings", href: "/settings?open=alerts" };
const ring = (world: World) =>
  world.remindersOn
    ? " Keep Aurelia open so it can ring."
    : " But your reminders are switched off, so it can't ring yet. You can turn them on in Settings.";

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const DAY_END = 23 * 60 + 59;

const read = (text: string, world: World) => parseNaturalTaskInput(text, world.today, world.now);

function toTarget(parsed: ParsedNaturalTask): Target | null {
  if (parsed.badDate || (!parsed.hasDate && !parsed.startTime)) return null;
  return {
    ...(parsed.hasDate ? { date: parsed.scheduledDate } : {}),
    ...(parsed.startTime
      ? { start: parsed.startTime, end: parsed.durationMinutes ? parsed.endTime : null }
      : {}),
  };
}

/** Reads text that is only a day or a time, like "Friday at 6" or "6 pm instead". */
function onlyWhen(text: string, world: World): Target | null {
  const parsed = read(
    text.replace(/^(?:make it|change it to|move it to|no,? )\s*/i, "").replace(/\b(?:instead|then|please|is (?:fine|good|okay|ok))\b/gi, ""),
    world
  );
  return parsed.hasTitle && !/^\d{1,2}$/.test(parsed.title) ? null : toTarget(parsed) ?? bareHour(text, world);
}

/** "6" as the answer to "when?" */
function bareHour(text: string, world: World): Target | null {
  const hour = text.match(/^(?:at )?(\d{1,2})(?:[:.](\d{2}))?$/);
  return hour ? toTarget(read(`at ${hour[1]}${hour[2] ? `:${hour[2]}` : ""}`, world)) : null;
}

// --- Finding a task ----------------------------------------------------------

const FILLER = new Set(
  "the a an my our this that to for of on at in with and task tasks todo to-do reminder item entry called named one from it its please i have thing about some".split(" ")
);
/** Words many tasks share. They count for less than the word that tells them apart. */
const COMMON = new Set("appointment meeting class call work session time exam test lesson event practice visit".split(" "));

const stem = (word: string) =>
  word.length > 5 && word.endsWith("ing") ? word.slice(0, -3) : word.length > 3 ? word.replace(/(?:es|s|e)$/, "") : word;
const words = (text: string) =>
  (text.toLowerCase().replace(/'s\b/g, "").match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter((w) => !FILLER.has(w));

function near(a: string, b: string): boolean {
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
function fit(said: string[], title: string): number {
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

function best<T extends { title: string }>(said: string[], items: T[]): T[] {
  const scored = items.map((item) => ({ item, score: fit(said, item.title) }));
  const top = Math.max(0, ...scored.map((s) => s.score));
  if (top < 0.6) return [];
  const found = scored.filter((s) => s.score > top - 0.05).map((s) => s.item);
  const whole = found.filter((item) => words(item.title).length === said.length);
  return whole.length ? whole : found;
}

/** Soonest first: what is still to come, then what was missed. */
const inOrder = (world: World) => (a: TaskRecord, b: TaskRecord) => {
  const late = (t: TaskRecord) => (t.scheduled_date < world.today ? 1 : 0);
  return (
    late(a) - late(b) ||
    (late(a) ? -1 : 1) * a.scheduled_date.localeCompare(b.scheduled_date) ||
    (timeToMinutes(a.start_time) ?? DAY_END) - (timeToMinutes(b.start_time) ?? DAY_END) ||
    a.id - b.id
  );
};

interface Found {
  tasks: TaskRecord[];
  /** The words that name the task. Empty for "a task" or "it". */
  said: string[];
}

function findTasks(text: string, world: World, memory: Memory, finished = false): Found {
  const pool = world.tasks
    .filter((t) => (finished ? t.status === "completed" : isOpen(t)))
    .sort(inOrder(world));
  const pointing = /^(?:it|that|this|them|those|these|(?:that|this|the) (?:one|task|last one|last task))$/i;
  if (pointing.test(text.trim())) {
    return { said: ["it"], tasks: world.tasks.filter((t) => memory.about?.includes(t.id)) };
  }
  // "The yoga class" may hold a day or a time: "my 5 pm meeting on Friday".
  const parsed = read(text, world);
  const said = words(parsed.hasTitle ? parsed.title : "");
  const all = words(text);
  let tasks = said.length ? best(said, pool) : pool;
  // "Finish the Monday report" is a name, not a day.
  if (!tasks.length && all.length > said.length) tasks = best(all, pool);
  if (parsed.hasDate && !parsed.badDate) {
    const thatDay = tasks.filter((t) => t.scheduled_date === parsed.scheduledDate);
    if (thatDay.length || !said.length) tasks = thatDay;
  }
  if (parsed.startTime && tasks.length > 1) {
    const then = tasks.filter((t) => normalizeTimeString(t.start_time) === parsed.startTime);
    if (then.length) tasks = then;
  }
  return { tasks, said };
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

function labels(tasks: TaskRecord[], world: World): string[] {
  const seen = new Map<string, number>();
  return tasks.map((task) => {
    const day = shortDay(task.scheduled_date, world.today);
    const title = task.title.length > 40 ? `${task.title.slice(0, 38)}…` : task.title;
    const label = `${title}, ${day}${atTime(task.start_time, world)}`;
    const again = (seen.get(label) ?? 0) + 1;
    seen.set(label, again);
    return again > 1 ? `${label} (${again})` : label;
  });
}

// --- Replies -----------------------------------------------------------------

const MOST_CHOICES = 6;

function ask(tasks: TaskRecord[], job: Job, world: World, lead = "Which one do you mean?"): Turn {
  const some = tasks.slice(0, MOST_CHOICES);
  const names = labels(some, world);
  return {
    reply: lead,
    speech: `${lead} ${names.map((name, i) => `${i + 1}: ${name}.`).join(" ")}`,
    choices: names,
    memory: { waiting: { for: "pick", ids: some.map((t) => t.id), job } },
  };
}

function target(task: TaskRecord, to: Target): UpdateTaskInput | null {
  const patch: UpdateTaskInput = {};
  const length = getDurationMinutes(task.start_time, task.end_time) ?? 60;
  let date = to.date ?? (to.days ? addDays(task.scheduled_date, to.days) : task.scheduled_date);
  if (to.start) {
    const start = timeToMinutes(to.start) ?? 0;
    patch.start_time = to.start;
    patch.end_time = to.end ?? clock(Math.min(DAY_END, start + length));
    if (!task.start_time) patch.reminder_minutes_before = task.reminder_minutes_before ?? 0;
  } else if (to.minutes) {
    const start = timeToMinutes(task.start_time);
    if (start === null) return null;
    const next = start + to.minutes;
    date = addDays(date, Math.floor(next / 1440));
    const at = ((next % 1440) + 1440) % 1440;
    patch.start_time = clock(at);
    patch.end_time = clock(Math.min(DAY_END, at + length));
  }
  if (date !== task.scheduled_date) patch.scheduled_date = date;
  return patch;
}

/** Does a job on the tasks it was meant for. */
function work(job: Job, tasks: TaskRecord[], world: World): Turn {
  const about = tasks.map((t) => t.id);
  const [task] = tasks;
  const many = tasks.length > 1;
  const names = many ? count(tasks.length, "task") : `"${task.title}"`;
  const all = (patch: (task: TaskRecord) => UpdateTaskInput): Action[] =>
    tasks.map((t) => ({ do: "change", id: t.id, patch: patch(t) }));

  switch (job.kind) {
    case "done":
      return {
        reply: many ? `Well done! I marked ${names} as done.` : `Well done! ${names} is done.`,
        actions: all(() => ({ status: "completed" })),
        choices: [UNDO, "What's next?"],
        memory: { about },
      };
    case "reopen":
      return {
        reply: `${names} ${many ? "are" : "is"} open again.`,
        actions: all(() => ({ status: "scheduled" })),
        show: about,
        choices: [UNDO],
        memory: { about },
      };
    case "delete":
      return {
        reply: many ? `Delete these ${names}?` : `Delete ${describe(task, world)}?`,
        show: many ? about : undefined,
        choices: ["Yes, delete", NO],
        memory: {
          about,
          waiting: {
            for: "yes",
            actions: tasks.map((t) => ({ do: "delete", id: t.id })),
            reply: `I deleted ${names}.`,
            no: many ? "Okay, I kept them." : "Okay, I kept it.",
          },
        },
      };
    case "when":
      return {
        reply: `${upper(names)} is ${onDay(task.scheduled_date, world.today).replace(/^for (?=today|tomorrow|yesterday)/, "").replace(/^for /, "on ")}${atTime(task.start_time, world)}.`,
        show: about,
        memory: { about },
      };
    case "move": {
      if (!job.to) {
        return {
          reply: many ? "To which day or time?" : `Where should ${names} go? Tell me a day or a time.`,
          choices: ["Tomorrow", "Next week"],
          memory: { about, waiting: { for: "target", ids: about } },
        };
      }
      const to = job.to;
      const patches = tasks.map((t) => target(t, to));
      if (patches.includes(null)) {
        return {
          reply: `${upper(names)} has no time yet. What time should it be?`,
          memory: { about, waiting: { for: "target", ids: about } },
        };
      }
      const first = { ...task, ...patches[0] };
      const past = first.scheduled_date < world.today;
      if (past) {
        return {
          reply: `${upper(dayName(first.scheduled_date, world.today))} has passed. Which day should I use?`,
          memory: { about, waiting: { for: "target", ids: about } },
        };
      }
      if (patches.every((p) => !Object.keys(p!).length)) {
        return { reply: `${names} is already there.`, show: about, memory: { about } };
      }
      const clash = many ? "" : overlap(first, world);
      return {
        reply: many
          ? `I moved ${names} to ${dayName(first.scheduled_date, world.today)}.`
          : `I moved ${names} to ${dayName(first.scheduled_date, world.today)}${atTime(first.start_time, world)}.${clash}`,
        actions: tasks.map((t, i) => ({ do: "change", id: t.id, patch: patches[i]! })),
        show: about,
        choices: [UNDO],
        memory: { about },
      };
    }
    case "rename":
      return {
        reply: `I renamed ${names} to "${job.title}".`,
        actions: all(() => ({ title: job.title })),
        show: about,
        choices: [UNDO],
        memory: { about },
      };
    case "priority":
      return {
        reply: `${names} ${many ? "have" : "has"} ${job.level} priority now.`,
        actions: all(() => ({ priority: job.level })),
        show: about,
        choices: [UNDO],
        memory: { about },
      };
    case "remind": {
      if (!task.start_time) {
        return {
          reply: `${names} has no time yet, so I can't remind you before it. What time should it be?`,
          memory: { about, waiting: { for: "target", ids: about } },
        };
      }
      return {
        reply: `I'll remind you ${job.minutes ? `${count(job.minutes, "minute")} before` : "at the start of"} ${names}, at ${formatTime(clock(Math.max(0, (timeToMinutes(task.start_time) ?? 0) - job.minutes)), world.timeFormat)}.${ring(world)}`,
        actions: all(() => ({ reminder_minutes_before: job.minutes })),
        show: about,
        choices: [UNDO],
        link: world.remindersOn ? undefined : ALERTS,
        memory: { about },
      };
    }
    case "note":
      return {
        reply: `I added your note to ${names}.`,
        actions: all((t) => ({ content: [t.content, job.text].filter(Boolean).join("\n").slice(0, 10000) })),
        show: about,
        choices: [UNDO],
        memory: { about },
      };
  }
}

function overlap(
  task: Pick<CreateTaskInput, "scheduled_date" | "start_time" | "end_time"> & { id?: number },
  world: World
): string {
  const start = timeToMinutes(task.start_time);
  if (start === null) return "";
  const end = timeToMinutes(task.end_time) ?? start + 60;
  const other = world.tasks.find((t) => {
    if (t.id === task.id || !isOpen(t) || t.scheduled_date !== task.scheduled_date) return false;
    const from = timeToMinutes(t.start_time);
    return from !== null && from < end && (timeToMinutes(t.end_time) ?? from + 60) > start;
  });
  return other ? ` It is at the same time as "${other.title}"${atTime(other.start_time, world)}.` : "";
}

/** Finds the tasks for a job, and asks when it isn't clear which one is meant. */
function doJob(text: string, job: Job, world: World, memory: Memory, loose = false): Turn | null {
  const everything = text.match(
    /^(?:all|every|everything|each)\b(?: (?:of )?(?:my|the|these|those))?\s*(missed|overdue|left-?out|unfinished|late|completed|finished|done)?\s*(?:tasks?|things?|to-?dos?|plans?|appointments?|meetings?|events?|one)?\s*(.*)$/i
  );
  if (everything) {
    const state = (everything[1] ?? "").toLowerCase();
    const rest = everything[2].replace(/^(?:from|on|for|of|that|which|i have)\s+/i, "").trim();
    const parsed = rest ? read(rest, world) : null;
    if (parsed?.hasTitle || (!state && !parsed?.hasDate && job.kind !== "done")) {
      // "Delete everything" is too much to guess at.
      if (!parsed?.hasTitle && job.kind === "delete") {
        return {
          reply: "I don't delete all tasks at once. Tell me a day, like \"delete everything on Friday\", or name the task.",
          memory: {},
        };
      }
      if (parsed?.hasTitle) return doJob(rest, job, world, memory, loose);
    }
    const day = parsed?.hasDate ? parsed.scheduledDate : null;
    const late = /miss|overdue|left|unfin|late/.test(state);
    const finished = /complet|finish|done/.test(state) || job.kind === "reopen";
    const tasks = world.tasks
      .filter((t) => (finished ? t.status === "completed" : isOpen(t)))
      .filter((t) => (late ? t.scheduled_date < world.today : t.scheduled_date === (day ?? world.today)))
      .sort(inOrder(world));
    if (!tasks.length) {
      return { reply: late ? "You have no missed tasks. Nice!" : `There are no ${finished ? "finished" : "open"} tasks ${onDay(day ?? world.today, world.today)}.`, memory: {} };
    }
    const turn = work(job, tasks, world);
    if (tasks.length === 1 || !turn.actions) return turn;
    return {
      reply: `That changes ${count(tasks.length, "task")}. Shall I do it?`,
      show: tasks.map((t) => t.id),
      choices: [YES, NO],
      memory: { waiting: { for: "yes", actions: turn.actions, reply: turn.reply, no: "Okay, I left them as they are." } },
    };
  }

  if (/^(?:(?:an?|my|the|one|some) )*(?:old|missed|overdue|left[ -]?out|unfinished) (?:tasks?|one)$/i.test(text)) {
    const late = world.tasks.filter((t) => isOpen(t) && t.scheduled_date < world.today).sort(inOrder(world));
    if (!late.length) return { reply: "You have no missed tasks. Nice!", memory: {} };
    return late.length === 1 ? work(job, late, world) : ask(late, job, world, "Which task?");
  }

  const { tasks, said } = findTasks(text, world, memory, job.kind === "reopen");
  if (!tasks.length) {
    if (loose) return null;
    return {
      reply: said.length && said[0] !== "it"
        ? `I couldn't find ${job.kind === "reopen" ? "a finished" : "an open"} task called "${upper(text.replace(/^(?:the|my|a|an)\s+/i, ""))}".`
        : "I'm not sure which task you mean. Tell me its name.",
      choices: ["What do I have today?", "What do I have this week?"],
      memory: {},
    };
  }
  if (tasks.length === 1) return work(job, tasks, world);
  if (said[0] === "it") return work(job, tasks, world);
  // Something you just did was planned for today or earlier, not for next week.
  if (job.kind === "done" && said.length) {
    const due = tasks.filter((t) => t.scheduled_date <= world.today);
    if (due.length === 1) return work(job, due, world);
  }
  if (job.kind === "when") return work(job, [tasks[0]], world);
  if (loose && !said.length) return null;
  return ask(tasks, job, world, said.length ? undefined : "Which task?");
}

// --- Adding ------------------------------------------------------------------

/** Names that say nothing, so the assistant asks what the task is. */
const NAMELESS =
  /^(?:(?:a|an|the|my|one|some|new|another|this|that)\s+)*(?:task|tasks|todo|to-do|to do|event|reminder|alarm|something|thing|things|entry|item|it|this|that|work|plan|day|list)?$/i;

function tidyTitle(title: string): string {
  let text = title.replace(/^["']|["']$/g, "");
  for (let before = ""; before !== text; ) {
    before = text;
    text = text
      .replace(/^[\s,;:.–—-]+|[\s,;:–—-]+$/g, "")
      .replace(/\s+(?:to|in|on|into) (?:my|the) (?:to-?do list|task list|tasks?|list|calendar|schedule|planner|plan|plans|diary|agenda|day)$/i, "")
      // "Some work, I have to submit the file"
      .replace(/^(?:(?:a|one|some|this|the|lots? of|a lot of) )*(?:work|tasks?|things?|something)(?: to do)?[\s,:-]+(?:and |that |because )?(?=(?:i|we)(?:'| )\S)/i, "")
      .replace(/^(?:that|so|then|and|also|to|for|about|of|is|there(?:'s| is| will be)|it(?:'s| is)|remember to|don'?t forget to)\s+(?=\S)/i, "")
      .replace(/^(?:i|we)(?:'ve| have|'ll| will|'d| would| need| want| should| must| gotta| am| was|'m)?(?: (?:got|have|need|want|like|going|supposed|planning))*(?: to(?= \w))?\s+(?=\S)(?:(?:a|an|the|some)\s+(?=\S))?/i, (all) => (/^(?:i|we)\s+$/i.test(all) ? all : ""))
      .replace(/^(?:a|an|one|some|new|the|my)?\s*(?:new )?(?:task|to-?do|event|reminder|alarm|entry|item)s?\s*(?:called|named|titled|saying|that says|to|for|about|of|that|:|-|,)\s+/i, "")
      .replace(/^(?:a|an)\s+(?=\S)/i, "")
      .replace(/\s*,?\s*(?:so\s+)?(?:please\s+)?(?:add|put|save|note|write|schedule|set) (?:it|this|that)(?: down| up)?(?: (?:in|on|to|into|as) .*)?$/i, "")
      .replace(/\s+(?:and|on|at|for|to|in|is|are|will be)$/i, "");
  }
  return upper(text.slice(0, 300).trim());
}

/** Splits "gym at 6 and call Mom at 8" but keeps "bread, eggs and milk" together. */
function separate(text: string, world: World): string[] {
  const pieces = text.split(/(\n+|;|,? and then |,? then |, and |, | and | & )/i);
  const doing = new RegExp(`^(?:to )?(?:${DOING})\\b`, "i");
  const parts: string[] = [pieces[0]];
  for (let i = 1; i < pieces.length; i += 2) {
    const [joint, next] = [pieces[i], pieces[i + 1].trim()];
    const last = parts[parts.length - 1];
    const [a, b] = [read(last, world), read(next, world)];
    const names = (p: ParsedNaturalTask) => p.hasTitle && !NAMELESS.test(tidyTitle(p.title));
    const starts = (part: string) => doing.test(plainly(part)) && words(part).length > 1;
    const apart =
      names(b) &&
      names(a) &&
      !/\b(?:it|them|him|her)\b/i.test(b.title) &&
      (/[\n;]|then/i.test(joint) ||
        // Each has its own time or day, or each is something to do.
        ((a.startTime || a.hasDate) && (b.startTime || b.hasDate)) ||
        (starts(next) && (starts(last) || (a.startTime && joint !== ", "))));
    if (apart) parts.push(next);
    else parts[parts.length - 1] = last + joint + next;
  }
  const kept = parts.map((p) => p.trim()).filter(Boolean);
  return kept.length ? kept : [""];
}

const WEEKDAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const EVERY = new RegExp(
  `\\b(?:every\\s*(?:single )?day|each day|daily|every (morning|afternoon|evening|night)|(?:every|on all|each) (?:weekdays?|working days?)|on weekdays|(?:every|each) (${WEEKDAY_NAMES.join("|")})s?|on (${WEEKDAY_NAMES.join("|")})s)\\b`,
  "i"
);

/** The coming days for "every Monday" and "every day". */
function repeats(match: RegExpMatchArray, from: string): string[] {
  const named = (match[2] ?? match[3])?.toLowerCase();
  const working = /weekday|working/i.test(match[0]);
  const days: string[] = [];
  const most = named ? 4 : working ? 5 : 7;
  for (let i = 0; days.length < most; i++) {
    const key = addDays(from, i);
    const day = parseDateKey(key).getDay();
    if (named ? WEEKDAY_NAMES[day] === named : !working || (day > 0 && day < 6)) days.push(key);
  }
  return days;
}

function toTask(parsed: ParsedNaturalTask, date: string): CreateTaskInput {
  return {
    title: tidyTitle(parsed.title),
    scheduled_date: date,
    start_time: parsed.startTime,
    end_time: parsed.endTime,
    category: parsed.category,
    color_label: parsed.colorLabel,
    priority: parsed.priority,
    is_milestone: parsed.isMilestone,
    ...(parsed.startTime && parsed.reminderMinutes !== null
      ? { reminder_minutes_before: parsed.reminderMinutes }
      : {}),
  };
}

function added(tasks: CreateTaskInput[], world: World, extra: { notes?: string; choices?: string[] } = {}): Turn {
  const [task] = tasks;
  const sameDay = tasks.every((t) => t.scheduled_date === task.scheduled_date);
  const reply =
    tasks.length === 1
      ? `Done! "${task.title}" is planned ${onDay(task.scheduled_date, world.today)}${atTime(task.start_time, world)}.`
      : `Done! I added ${count(tasks.length, "task")}${sameDay ? ` ${onDay(task.scheduled_date, world.today)}` : ""}.`;
  return {
    reply: reply + (extra.notes ?? ""),
    speech:
      tasks.length === 1
        ? undefined
        : `${reply} ${tasks.map((t) => `${t.title}${sameDay ? "" : ` ${onDay(t.scheduled_date, world.today)}`}${atTime(t.start_time, world)}.`).join(" ")}`,
    actions: tasks.map((t) => ({ do: "add", task: t })),
    choices: [UNDO, ...(extra.choices ?? [])],
    memory: {},
  };
}

function add(text: string, world: World, reminding: boolean): Turn {
  const repeat = text.match(EVERY);
  if (repeat) {
    const part = repeat[1] ? ` in the ${repeat[1]}` : "";
    const once = read(text.replace(repeat[0], part), world);
    const title = tidyTitle(once.title);
    if (once.hasTitle && !once.hasDate && !NAMELESS.test(title)) {
      const passed = once.startTime !== null && (timeToMinutes(once.startTime) ?? 0) <= world.now;
      const days = repeats(repeat, passed ? addDays(world.today, 1) : world.today);
      const tasks = days.map((day) => toTask(once, day));
      const next = `Add the next ${days.length}`;
      const habit = "Make it a habit";
      const single = "Just once";
      const canHabit = world.goalsOn && days.length === 7;
      return {
        reply: `Tasks don't repeat on their own yet. I can add "${title}" for the next ${days.length} ${days.length === 7 ? "days" : days.length === 5 ? "weekdays" : `${upper((repeat[2] ?? repeat[3]).toLowerCase())}s`}${atTime(once.startTime, world)}${canHabit ? ", or make it a daily habit" : ""}. What do you want?`,
        choices: [next, ...(canHabit ? [habit] : []), single, NO],
        memory: {
          waiting: {
            for: "yes",
            actions: tasks.map((task) => ({ do: "add", task })),
            reply: `Done! "${title}" is planned for ${count(days.length, "day")}, starting ${dayName(days[0], world.today)}.`,
            no: "Okay, I didn't add anything.",
            or: {
              [next]: tasks.map((task) => ({ do: "add", task })),
              ...(canHabit ? { [habit]: [{ do: "add-habit", title, perWeek: 7 }] } : {}),
              [single]: [{ do: "add", task: tasks[0] }],
            },
          },
        },
      };
    }
  }

  const parts = separate(text, world).map((part) => read(plainly(part), world));
  const dated = parts.filter((p) => p.hasDate);
  // "Gym at 6 and call Mom at 8 tomorrow" means tomorrow for both.
  let day: string | null = dated.length === 1 && !parts[0].hasDate ? dated[0].scheduledDate : null;
  let movedOn = false;
  let undated = false;
  const tasks: CreateTaskInput[] = [];
  for (const part of parts) {
    if (part.hasDate) day = part.scheduledDate;
    let date = day ?? world.today;
    if (!day) {
      undated = true;
      const start = timeToMinutes(part.startTime);
      if (start !== null && start <= world.now) {
        date = addDays(world.today, 1);
        movedOn = true;
      }
    }
    tasks.push(toTask(part, date));
  }

  const [first] = parts;
  if (parts.some((p) => p.badDate)) {
    return {
      reply: "That day isn't in the calendar. Which day do you mean?",
      choices: ["Today", "Tomorrow"],
      memory: { waiting: { for: "day", tasks } },
    };
  }
  if (tasks.length === 1 && (!first.hasTitle || NAMELESS.test(tasks[0].title))) {
    const when = first.hasDate || first.startTime;
    return {
      reply: when ? `What should I plan ${onDay(tasks[0].scheduled_date, world.today)}${atTime(first.startTime, world)}?` : reminding ? "What should I remind you about, and when?" : "What is the task, and when? You can say it in one go, like \"Dentist on Friday at 4\".",
      memory: {
        waiting: {
          for: "title",
          date: first.hasDate || first.startTime ? tasks[0].scheduled_date : null,
          start: first.startTime,
          end: first.endTime,
        },
      },
    };
  }
  if (tasks.some((t) => t.scheduled_date < world.today)) {
    return {
      reply: `${upper(dayName(tasks.find((t) => t.scheduled_date < world.today)!.scheduled_date, world.today))} has passed. Which day should I use?`,
      choices: ["Today", "Tomorrow"],
      memory: { waiting: { for: "day", tasks } },
    };
  }

  const twin = tasks.length === 1 && world.tasks.find(
    (t) => isOpen(t) && t.title.toLowerCase() === tasks[0].title.toLowerCase() && t.scheduled_date === tasks[0].scheduled_date && normalizeTimeString(t.start_time) === (tasks[0].start_time ?? null)
  );
  if (twin) {
    return {
      reply: `You already have ${describe(twin, world)}. Add it again?`,
      choices: ["Yes, add it", NO],
      memory: {
        about: [twin.id],
        waiting: { for: "yes", actions: [{ do: "add", task: tasks[0] }], reply: `Done! I added "${tasks[0].title}" again.`, no: "Okay, I left it as it is." },
      },
    };
  }

  let notes = "";
  const choices: string[] = [];
  if (tasks.length === 1) {
    if (movedOn) notes += " That time has passed today, so I chose tomorrow.";
    else if (undated && !first.startTime) {
      notes += " You didn't say a day, so I chose today.";
      choices.push(TOMORROW);
    }
    notes += overlap(tasks[0], world);
    if (first.guessedTime && first.startTime) {
      const other = ((timeToMinutes(first.startTime) ?? 0) + 720) % 1440;
      choices.push(`Make it ${formatTime(clock(other), world.timeFormat)}`);
    }
  }
  const silent = reminding && !world.remindersOn && tasks.every((t) => t.start_time);
  if (reminding) {
    notes += tasks.every((t) => t.start_time)
      ? ` I'll remind you then.${ring(world)}`
      : " Tell me a time if you want a reminder.";
  }
  const turn = added(tasks, world, { notes, choices });
  return silent ? { ...turn, link: ALERTS } : turn;
}

// --- Lists -------------------------------------------------------------------

function listing(tasks: TaskRecord[], world: World, lead: string, withDay = false): Turn {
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

function lists(text: string, world: World, memory: Memory): Turn | null {
  const open = world.tasks.filter(isOpen).sort(inOrder(world));
  const mine = /\b(i|my|me|we|our)\b/i.test(text);

  if ((mine || /^(?:show|list|any|see)\b|^what(?:'s| is) (?:overdue|missed|late|left(?: out)?)$/i.test(text)) && /^(?:what(?:'s| is| are|'re)?|show(?: me)?|list|do i have|tell me|any|see|which|how many|did i)\b.*\b(?:miss(?:ed)?|overdue|left[ -]?out|late|unfinished|forg[eo]t(?:ten)?)\b/i.test(text)) {
    const late = open.filter((t) => t.scheduled_date < world.today);
    if (!late.length) return { reply: "You have no missed tasks. Nice!", memory: {} };
    return { ...listing(late, world, `You missed ${count(late.length, "task")}.`, true), choices: ["Move all missed tasks to today"] };
  }
  if (/^(?:what(?:'s| is| are)|show(?: me)?|tell me) (?:my |the )?(?:next(?: (?:task|up|thing|one|appointment|meeting|event))?|coming up|up next)(?: for me| today| on my list)?\??$|^(?:what (?:should|do) i (?:do|have)(?: to do)? (?:next|now))\??$|^next(?: task)?\??$/i.test(text)) {
    const next = open.find((t) => t.scheduled_date > world.today || (t.scheduled_date === world.today && (timeToMinutes(t.start_time) ?? DAY_END) >= world.now));
    if (!next) return { reply: "Nothing is planned after this. Enjoy the free time!", choices: ["Add a task"], memory: {} };
    return {
      reply: `Next is "${next.title}", ${dayName(next.scheduled_date, world.today)}${atTime(next.start_time, world)}.`,
      show: [next.id],
      memory: { about: [next.id] },
    };
  }

  const free = text.match(/^(?:am i|are we|do i have (?:any )?(?:free )?time|is my (?:day|calendar|schedule)) ?(?:free|busy|available|open|clear|empty)?\b(.*)$/i);
  if (free && /\b(?:free|busy|available|time|clear|empty)\b/i.test(text)) {
    const when = read(free[1] || "today", world);
    const date = when.scheduledDate;
    const thatDay = open.filter((t) => t.scheduled_date === date);
    const start = timeToMinutes(when.startTime);
    if (start !== null) {
      const at = thatDay.find((t) => {
        const from = timeToMinutes(t.start_time);
        return from !== null && from <= start && (timeToMinutes(t.end_time) ?? from + 60) > start;
      });
      return at
        ? { reply: `No, you have "${at.title}"${atTime(at.start_time, world)}.`, show: [at.id], memory: { about: [at.id] } }
        : { reply: `Yes, nothing is planned ${onDay(date, world.today)}${atTime(when.startTime, world)}.`, memory: {} };
    }
    return thatDay.length
      ? listing(thatDay, world, `You have ${count(thatDay.length, "task")} ${onDay(date, world.today)}.`)
      : { reply: `Yes, nothing is planned ${onDay(date, world.today)}.`, memory: {} };
  }

  const when = text.match(/^(?:when(?:'s| is| are| do i have| am i (?:having|going to))|what time(?:'s| is| do i have)|at what time is|which day is) (?:my |the |our )?(.+?)\??$/i);
  if (when) return doJob(when[1], { kind: "when" }, world, memory, true);

  if (/^(?:what|which|show|list|how many|tell me|do i have)\b.*\bhabits?\b/i.test(text) && world.habits.length) {
    const left = world.habits.filter((h) => !world.habitsDone.has(h.id));
    return {
      reply: left.length ? `Still to do today: ${list(left.map((h) => h.title))}.` : "You did all your habits today. Wonderful!",
      memory: {},
    };
  }
  if (/^how (?:much|many)\b.*\b(?:water|glasses|sleep|slept|steps|walk(?:ed)?)\b|^how long did i sleep/i.test(text) && mine) {
    const c = world.checkin;
    if (/water|glass/i.test(text)) return { reply: c?.water_glasses ? `${count(c.water_glasses, "glass", "glasses")} of water today.` : "None yet today. A glass of water now would be a good start.", memory: {} };
    if (/sle[ep]/i.test(text)) return { reply: c?.sleep_minutes ? `You slept ${sleepWords(c.sleep_minutes)}.` : "You haven't told me yet. Say \"I slept 7 hours\".", memory: {} };
    return { reply: c?.steps ? `${c.steps.toLocaleString("en-US")} steps today.` : "No steps yet today. Say \"I walked 5000 steps\".", memory: {} };
  }

  // "What do I have on Friday?", "my tasks for tomorrow", "show my week"
  const asks =
    /^(?:what(?:'s| is| are|'re|s)?|which|show(?: me)?|list|read(?: me| out)?|tell me|give me|see|check|view|how many|how (?:is|does)|do i have|have i got|is there|are there|any(?:thing)?|my|today'?s?|tomorrow'?s?|open)\b/i.test(text) &&
    !/^(?:my|today|tomorrow)\b.*\b(?:is|was|are|at \d)\b/i.test(text);
  if (!asks) return null;
  const span = /\b(?:this|the|my|next)? ?(week|weekend)\b/i.exec(text);
  const parsed = read(text, world);
  if (/^what happen/i.test(text)) return null;
  const about = LISTISH.test(text) || (span && mine) || /\b(?:do i have|have i got|is on|on (?:today|tomorrow)|to do|what'?s (?:on|up|for)|planned|happening|look(?:s|ing)?(?: like)?)\b/i.test(text);
  if (!about || ACCOUNT.test(text) || TROUBLE.test(text)) return null;
  if (!parsed.hasDate && !span) {
    // "What is my plan" may be about paying. With a day it is about the day.
    if (!/\b(?:tasks?|to-?dos?|schedule|agenda|appointments?|meetings?|my day|to do|planned)\b|^what(?: all)? do i have$/i.test(text)) return null;
    // "What are left-out tasks" asks what the words mean.
    if (/^(?:what|which|how)\b/i.test(text) && !mine && !/\b(?:pending|open|remaining|left|due)$/i.test(text)) return null;
  }
  if (/\bhow (?:do|to|can)\b/i.test(text)) return null;

  if (span && /week$/i.test(span[1])) {
    const later = /\bnext week\b/i.test(text);
    const week = getWeekDates(addDays(world.today, later ? 7 : 0));
    const tasks = open.filter((t) => t.scheduled_date >= (later ? week[0] : world.today) && t.scheduled_date <= week[6]);
    const name = later ? "next week" : "this week";
    return tasks.length
      ? listing(tasks, world, `You have ${count(tasks.length, "task")} ${name}.`, true)
      : { reply: `Nothing is planned for ${name}.`, choices: ["Add a task"], memory: {} };
  }
  if (parsed.badDate) return null;
  if (/\b(?:done|completed|finished)\b/i.test(text)) {
    const done = world.tasks.filter((t) => t.status === "completed" && t.scheduled_date === parsed.scheduledDate);
    return done.length
      ? listing(done, world, `You finished ${count(done.length, "task")} ${onDay(parsed.scheduledDate, world.today)}.`)
      : { reply: `No finished tasks ${onDay(parsed.scheduledDate, world.today)} yet.`, memory: {} };
  }
  if (!parsed.hasDate && /\ball\b/i.test(text)) {
    const coming = open.filter((t) => t.scheduled_date >= world.today);
    return coming.length
      ? listing(coming, world, `You have ${count(coming.length, "task")} coming up.`, true)
      : { reply: "Nothing is planned yet.", choices: ["Add a task"], memory: {} };
  }
  const day = parsed.scheduledDate;
  const tasks = open.filter((t) => t.scheduled_date === day);
  if (tasks.length) return listing(tasks, world, `You have ${count(tasks.length, "task")} ${onDay(day, world.today)}.`);
  const late = day === world.today ? open.filter((t) => t.scheduled_date < day).length : 0;
  return {
    reply: `Nothing is planned ${onDay(day, world.today)}.${late ? ` You have ${count(late, "missed task")}.` : ""}`,
    choices: ["Add a task", ...(late ? ["What did I miss?"] : [])],
    memory: { listed: true },
  };
}

// --- Habits, goals, water, sleep and steps -----------------------------------

const sleepWords = (minutes: number) => {
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return [h ? count(h, "hour") : "", m ? count(m, "minute") : ""].filter(Boolean).join(" ");
};
const SMALL = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
const amount = (word: string | undefined): number | null => {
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
const N = `\\d[\\d,]*(?:\\.\\d+)?(?:\\s*(?:k|thousand)\\b)?|${SMALL.join("|")}|another|an?`;

function care(text: string, world: World): Turn | null {
  const past = "(?:i(?:'ve| have| just|'ve just| have just)? (?:drank|drunk|had|finished)|i drink|add|log|record|drank|had)";
  const water = text.match(new RegExp(`^${past} (?:(${N}) )?(?:more )?(?:(?:(?:big |full )?(?:glass(?:es)?|cups?|bottles?)(?: of)?(?: water)?)|water)(?: today| now| just now)?$`, "i"));
  if (water && /water|glass/i.test(text)) {
    const more = amount(water[1]) ?? 1;
    const total = Math.min(30, (world.checkin?.water_glasses ?? 0) + Math.round(more));
    return {
      reply: `Good! That makes ${count(total, "glass", "glasses")} of water today.`,
      actions: [{ do: "checkin", patch: { water_glasses: total } }],
      choices: [UNDO],
      memory: {},
    };
  }
  const slept = text.match(new RegExp(`^(?:i(?:'ve| have)? (?:slept|got|had)|log|add|record|slept)(?: for| about)? (${N})(?: and a (half))? ?(?:hours?|hrs?|h)(?: and (?:a )?(half|\\d{1,2})(?: ?(?:minutes?|mins?|m))?| (\\d{1,2}) ?(?:minutes?|mins?|m))?(?: of sleep| sleep)?(?: last night| today| tonight)?$`, "i"));
  if (slept && /sle[ep]/i.test(text)) {
    const extra = slept[2] || slept[3] === "half" ? 30 : Number(slept[3] ?? slept[4] ?? 0);
    const minutes = Math.round((amount(slept[1]) ?? 0) * 60) + extra;
    if (minutes < 1 || minutes > 1440) return { reply: "That doesn't look right. How many hours did you sleep?", memory: {} };
    return {
      reply: `Saved: you slept ${sleepWords(minutes)}.`,
      actions: [{ do: "checkin", patch: { sleep_minutes: minutes } }],
      choices: [UNDO],
      memory: {},
    };
  }
  const steps = text.match(new RegExp(`^(?:i(?:'ve| have)? (?:walked|did|took|made|have|got|done)|log|add|record|walked) (?:about |around )?(${N}) (more )?steps?(?: today| so far| now)*$`, "i"));
  if (steps) {
    const said = amount(steps[1]) ?? 0;
    const total = Math.min(100000, Math.round(steps[2] ? (world.checkin?.steps ?? 0) + said : said));
    return {
      reply: `Saved: ${total.toLocaleString("en-US")} steps today.`,
      actions: [{ do: "checkin", patch: { steps: total } }],
      choices: [UNDO],
      memory: {},
    };
  }
  return null;
}

function habitsAndGoals(text: string, world: World): Turn | null {
  const made = text.match(/^(?:add|create|start|make|set|track|new|plant|build)(?: up)? ?(?:a |an |my |the )?(?:new |daily |weekly )*(habit|goal)\b\s*(?:of|to|for|called|named|:|-|,)?\s*(.*)$/i);
  if (!made) return null;
  const goal = made[1].toLowerCase() === "goal";
  if (!world.goalsOn) return null;
  if (!made[2]) {
    return { reply: goal ? "What is the goal? For example, say \"add a goal to learn guitar by June\"." : "Which habit? For example, say \"add a habit to read 10 minutes\".", memory: {} };
  }
  if (goal) {
    const parsed = read(made[2], world);
    const by = /\bby\b/i.test(made[2]) && parsed.hasDate && !parsed.badDate && parsed.scheduledDate >= world.today;
    const title = tidyTitle(by ? parsed.title : made[2]);
    return {
      reply: `Your goal "${title}" is planted${by ? `, to reach by ${formatEditorialDate(parsed.scheduledDate)}` : ""}.`,
      actions: [{ do: "add-goal", title, date: by ? parsed.scheduledDate : null }],
      choices: [UNDO],
      link: { label: "Open Goals & Forest", href: "/goals" },
      memory: {},
    };
  }
  const often = made[2].match(/\b(\d|once|twice|one|two|three|four|five|six|seven) ?(?:times|days|x)? (?:a|per|every|each) week\b/i);
  const perWeek = often ? Math.min(7, Math.max(1, { once: 1, twice: 2 }[often[1].toLowerCase()] ?? amount(often[1]) ?? 7)) : 7;
  const title = tidyTitle(made[2].replace(often?.[0] ?? "\u0000", " ").replace(/\b(?:every ?day|daily|each day)\b/gi, " ").replace(/\s+/g, " "));
  if (!title) return null;
  if (world.habits.some((h) => h.title.toLowerCase() === title.toLowerCase())) {
    return { reply: `You already have the habit "${title}".`, link: { label: "Open Goals & Forest", href: "/goals" }, memory: {} };
  }
  return {
    reply: `Your habit "${title}" is added, ${perWeek === 7 ? "for every day" : `${count(perWeek, "time")} a week`}.`,
    actions: [{ do: "add-habit", title, perWeek }],
    choices: [UNDO],
    link: { label: "Open Goals & Forest", href: "/goals" },
    memory: {},
  };
}

function tickHabit(text: string, world: World): Turn | null {
  const said = words(text.replace(/\bhabits?\b/gi, ""));
  const [habit] = said.length ? best(said, world.habits) : [];
  if (!habit) return null;
  if (world.habitsDone.has(habit.id)) return { reply: `"${habit.title}" is already ticked for today.`, memory: {} };
  return {
    reply: `Well done! I ticked "${habit.title}" for today.`,
    actions: [{ do: "tick-habit", id: habit.id }],
    choices: [UNDO],
    memory: {},
  };
}

// --- Pages and themes --------------------------------------------------------

const PAGES: [RegExp, string, string][] = [
  [/^(?:today|today'?s focus|home(?: page)?|my day)$/i, "/today", "Today"],
  [/^calendar$/i, "/calendar", "Calendar"],
  [/^(?:digital )?well-?being$/i, "/wellbeing", "Digital Wellbeing"],
  [/^(?:goals?|forest|goals (?:&|and) forest|habits?|(?:my )?(?:goals|habits))$/i, "/goals", "Goals & Forest"],
  [/^(?:my )?year$|^vision board$/i, "/my-year", "My Year"],
  [/^(?:left[ -]?out|missed)(?: tasks)?$/i, "/left-out", "Left-Out Tasks"],
  [/^(?:not[ -]to[ -]do(?: list)?|boundaries|rules)$/i, "/boundaries", "Not-To-Do List"],
  [/^(?:all (?:my )?tasks(?: hub)?|tasks(?: hub)?|task list)$/i, "/tasks", "All Tasks Hub"],
  [/^(?:support|help)$/i, "/support", "Support"],
  [/^(?:settings|preferences|options)$/i, "/settings", "Settings"],
  [/^(?:my )?profile$/i, "/settings?open=profile", "your profile"],
];

function places(text: string, world: World): Turn | null {
  const theme =
    text.match(/^(?:change|switch|set|use|turn on|put|make|go|enable|activate|try|give me|i want)\b(?: (?:the|a|my|it|to|on|into|app))*(?: (?:theme|look|colou?rs?|mode|view)(?: to)?)?(?: to)? ?(.*?)(?: (?:theme|mode|look|view))?$/i);
  if (theme && (/\b(?:theme|mode|look)\b/i.test(text) || world.themes.some((t) => text.toLowerCase().includes(t.name.toLowerCase())))) {
    const said = theme[1].toLowerCase();
    const wanted =
      world.themes.find((t) => said && t.name.toLowerCase().split(/\s+/).some((w) => w.length > 3 && said.includes(w))) ??
      world.themes.find((t) =>
        /\b(?:dark|night|black)\b/.test(said) ? t.id === "midnight-obsidian" : /\b(?:light|white|bright)\b/.test(said) ? t.id === "minimalist-snow" : /\b(?:green|nature)\b/.test(said) ? t.id === "botanical-mist" : /\b(?:warm|cream|beige)\b/.test(said) ? t.id === "warm-linen" : false
      );
    if (wanted) {
      if (wanted.id === world.theme) return { reply: `You are already using ${wanted.name}.`, memory: {} };
      if (!wanted.allowed) return { reply: `${wanted.name} is part of Pro, so I can't switch to it on your plan.`, link: { label: "Open Settings", href: "/settings" }, memory: {} };
      return { reply: `The theme is ${wanted.name} now.`, actions: [{ do: "theme", id: wanted.id }], choices: [UNDO], memory: {} };
    }
    if (/\btheme\b/i.test(text)) {
      return { reply: "Which theme?", choices: world.themes.map((t) => `Switch to ${t.name}`), memory: {} };
    }
  }
  if (/^(?:start|open|begin|run|launch)(?: (?:a|the|my))? (?:focus(?: (?:timer|session|studio|mode))?|timer|pomodoro)\b/i.test(text)) {
    return { reply: "Here is Focus Studio. Choose the time and press start.", actions: [{ do: "focus" }], memory: {} };
  }
  const open = text.match(/^(?:open|go to|take me to|show me|bring me to|navigate to|visit)(?: (?:the|my))? (.+?)(?: page| screen| section| tab)?$/i);
  const page = open && PAGES.find(([name]) => name.test(open[1].trim()));
  if (page) return { reply: `Opening ${page[2]}.`, actions: [{ do: "open", href: page[1] }], memory: {} };
  return null;
}

// --- Changing ----------------------------------------------------------------

const SHIFT = /\s*\b(?:(?:back|forward|ahead|out) )?(?:by |for )?(an?|\d{1,3}|one|two|three|four|five|six|seven|ten|fifteen|twenty|thirty|half an) ?(hours?|hrs?|minutes?|mins?|days?|weeks?)(?: (later|earlier|back|forward|ahead|more))?$/i;
const TENS: Record<string, number> = { fifteen: 15, twenty: 20, thirty: 30 };

function shift(text: string, sooner: boolean): { rest: string; to: Target } | null {
  const m = text.match(SHIFT);
  if (!m || (!m[3] && !/^\s*(?:by|for|back|forward|ahead|out)\b/i.test(m[0]))) return null;
  const half = /^half/i.test(m[1]);
  const n = half ? 30 : (TENS[m[1].toLowerCase()] ?? amount(m[1]) ?? 0);
  const sign = sooner || /earlier|forward|ahead/i.test(m[3] ?? "") ? -1 : 1;
  const unit = m[2].toLowerCase();
  const to: Target = /^d/.test(unit)
    ? { days: sign * n }
    : /^w/.test(unit)
      ? { days: sign * n * 7 }
      : { minutes: sign * n * (/^h/.test(unit) && !half ? 60 : 1) };
  return n ? { rest: text.slice(0, m.index).trim(), to } : null;
}

function changes(text: string, world: World, memory: Memory): Turn | null {
  let m: RegExpMatchArray | null;

  // "Remind me 10 minutes before yoga"
  if ((m = text.match(/^(?:remind me|set (?:a |the )?(?:reminder|alarm)(?: for)?|(?:give|send) me a reminder|alert me) (?:for )?(an?|half an|\d{1,3}|five|ten|fifteen|twenty|thirty) ?(hours?|minutes?|mins?|m) (?:before|ahead of) (?:the |my )?(.+)$/i))) {
    const n = /^half/i.test(m[1]) ? 30 : (TENS[m[1].toLowerCase()] ?? amount(m[1]) ?? 0) * (/^h/i.test(m[2]) ? 60 : 1);
    if (n > 120) return { reply: "The earliest reminder is 2 hours before.", memory: {} };
    return doJob(m[3], { kind: "remind", minutes: n }, world, memory);
  }
  if ((m = text.match(/^remind me (?:for )?(an?|half an|\d{1,3}|five|ten|fifteen|twenty|thirty) ?(hours?|minutes?|mins?|m) (?:before|earlier|early)(?: (?:it|that|this))?$/i))) {
    const n = /^half/i.test(m[1]) ? 30 : (TENS[m[1].toLowerCase()] ?? amount(m[1]) ?? 0) * (/^h/i.test(m[2]) ? 60 : 1);
    return memory.about?.length && n <= 120 ? doJob("it", { kind: "remind", minutes: n }, world, memory, true) : null;
  }
  // "Mark yoga as done", "yoga is done"
  if (
    (m = text.match(/^(?:mark|set|tick|check)(?: off)? (.+?) (?:as |to |is )?(?:not done|undone|incomplete|not (?:completed|finished)|open(?: again)?)$/i)) ||
    (m = text.match(/^(?:reopen|re-open|untick|uncheck|unmark|bring back) (.+)$/i))
  ) {
    return doJob(m[1], { kind: "reopen" }, world, memory);
  }
  if (
    (m = text.match(/^(?:mark|set|tick|check)(?: off)? (.+?)(?: off)? (?:as |to )?(?:a )?(?:done|completed?|finished|over)$/i)) ||
    (m = text.match(/^(?:tick|check|cross)(?: off)? (.+?)(?: off(?: my list)?)?$/i)) ||
    (m = text.match(/^(?:complete|finish) (.+)$/i))
  ) {
    const name = m[1];
    const explicit = !/^(?:complete|finish|check)\b/i.test(text) || /\btask\b/i.test(name);
    const turn = doJob(name, { kind: "done" }, world, memory, true) ?? tickHabit(name, world);
    if (turn || !explicit) return turn;
    return doJob(name, { kind: "done" }, world, memory);
  }
  if (
    (m = text.match(/^(?:i(?:'m| am)? |i(?:'ve| have) |we |just )*(?:just |already )*(?:finished|completed|done|did|done with|finished with)(?: with| doing)? (.+?)(?: (?:just now|already|today))?$/i)) ||
    (m = text.match(/^(.+?) (?:is|are|was|has been|have been)(?: now| already| all)* (?:done|completed?|finished|over)$/i))
  ) {
    const name = m[1].replace(/^my (?=.)/i, "");
    return tickOrTask(name, world, memory);
  }

  // "I called Grandma", "I bought the groceries"
  if ((m = text.match(DID))) {
    const { tasks, said } = findTasks(m[1], world, memory);
    const due = said.length ? tasks.filter((t) => t.scheduled_date <= world.today) : [];
    if (due.length === 1) return work({ kind: "done" }, due, world);
    if (due.length) return ask(due, { kind: "done" }, world);
    const habit = tickHabit(m[1], world);
    if (habit || tasks.length !== 1 || !said.length) return habit;
    const done = work({ kind: "done" }, tasks, world);
    return {
      reply: `${describe(tasks[0], world)} is still to come. Mark it as done already?`,
      choices: [YES, NO],
      memory: {
        about: done.memory.about,
        waiting: { for: "yes", actions: done.actions!, reply: done.reply, no: "Okay, I left it as it is." },
      },
    };
  }

  if ((m = text.match(/^(?:rename|call) (.+?) (?:to|as|into) ["']?(.+?)["']?$/i) ?? text.match(/^change (?:the )?(?:name|title) of (.+?) to ["']?(.+?)["']?$/i)) && !/^call\b/i.test(text)) {
    return doJob(m[1], { kind: "rename", title: upper(m[2].slice(0, 300)) }, world, memory);
  }
  if ((m = text.match(/^add (?:a |this )?note (?:to|for|on) (.+?)\s*(?::|,| that | saying )\s*(.+)$/i))) {
    return doJob(m[1], { kind: "note", text: upper(m[2]) }, world, memory);
  }
  if ((m = text.match(/^(?:make|mark|set) (.+?) (?:as |to |a )?(?:an? )?(urgent|important|high|medium|low|normal)(?:[ -]priority)?$/i))) {
    const word = m[2].toLowerCase();
    const level: TaskPriority = word === "important" ? "high" : word === "normal" ? "medium" : (word as TaskPriority);
    return doJob(m[1], { kind: "priority", level }, world, memory);
  }

  if ((m = text.match(/^(?:delete|remove|erase|clear|cancel|drop|get rid of|take off)\b(?: out)? ?(.*)$/i))) {
    const name = m[1].replace(/\s+(?:from|in|on|off) (?:my |the )?(?:list|calendar|schedule|planner|day|tasks?|to-?do list)$/i, "").trim();
    if (!name || ACCOUNT.test(name) || OTHER_THINGS.test(name) || /\b(?:data|plan|pro|habit|goal|history|chat|cache|photo|picture|theme|reminder song)\b/i.test(name)) return null;
    // "Cancel" and "clear" are also said about other things.
    return doJob(name, { kind: "delete" }, world, memory, !/^(?:delete|remove|erase)\b/i.test(text));
  }

  if ((m = text.match(/^(move|reschedule|postpone|delay|push|shift|change|bring|update|edit|make|set|switch)\b(?: back| forward| out)? ?(.*)$/i))) {
    const verb = m[1].toLowerCase();
    const strong = /^(?:move|reschedule|postpone|delay|push|shift)$/.test(verb);
    const body = m[2]
      .replace(/^(?:the )?(?:time|date|day|start(?: time)?|timing) (?:of|for) /i, "")
      .replace(/(?:'s)? (?:time|date|day|start time|timing) (?=(?:to|from)\b)/i, " ")
      .replace(/ (?:to|for|on) (?:another|a different|some other|a new|the next) (?:day|date|time)$/i, "")
      .trim();
    if (!strong && (ACCOUNT.test(body) || /\b(?:theme|language|song|sound|email|name|photo|picture|setting|settings|limit|pin)\b/i.test(body))) return null;
    if (!body) return doJob("task", { kind: "move", to: null }, world, memory);
    const step = shift(body, /\b(?:forward|bring)\b/i.test(text));
    if (step) return doJob(step.rest || "it", { kind: "move", to: step.to }, world, memory, !strong);
    // "Move the dentist on Friday to Monday at 3": what comes after the last "to" is the new time.
    const joints = [...body.matchAll(/\s+(?:to|until|till|for|on|at|from)\s+|\s+(?=(?:today|tomorrow|tonight|next)\b)/gi)];
    const split = [
      ...joints.filter((j) => /\bto|until|till/i.test(j[0])).reverse(),
      ...joints.filter((j) => !/\bto|until|till/i.test(j[0])),
    ];
    for (const joint of split) {
      const right = body.slice(joint.index + joint[0].length);
      const to = onlyWhen(/\b(?:on|at|from)\b/i.test(joint[0]) ? `${joint[0].trim()} ${right}` : right, world);
      if (to) return doJob(body.slice(0, joint.index).trim(), { kind: "move", to }, world, memory, !strong);
    }
    if (strong && !read(body, world).badDate) return doJob(body, { kind: "move", to: null }, world, memory);
    if (/^(?:change|edit|update)$/.test(verb) && /\btasks?\b/i.test(body)) return doJob(body, { kind: "move", to: null }, world, memory);
    if (strong) return { reply: "That day isn't in the calendar. Which day do you mean?", memory: {} };
  }
  if ((m = text.match(/^(.+?) (?:should|must|needs to|has to|will) (?:be|start|happen|move)(?: moved)?((?: to| on| at)? .+)$/i))) {
    const to = onlyWhen(m[2].trim(), world);
    if (to) return doJob(m[1], { kind: "move", to }, world, memory, true);
  }
  return null;
}

/** Something the person already did. */
const DID =
  /^i(?:'ve| have)?(?: just| already)? (?:\w{2,}ed|bought|paid|sent|went|met|wrote|read|took|made|got|did|swam|ran|ate|drove|gave|taught|cut|had)(?: up| out| off| back| with| to)? (.+?)(?: (?:today|just now|already|this (?:morning|afternoon|evening)))?$/i;

function tickOrTask(name: string, world: World, memory: Memory): Turn | null {
  if (/^(?:it|that|this)$/i.test(name) && !memory.about?.length) return null;
  const habit = /\bhabit\b/i.test(name) ? tickHabit(name, world) : null;
  return habit ?? doJob(name, { kind: "done" }, world, memory, true) ?? tickHabit(name, world);
}

// --- Answers to its own questions --------------------------------------------

const YES_SAID = /^(?:yes|yeah|yep|yup|ya|sure|try again|ok(?:ay)?|do it|go ahead|please do|correct|right|confirm|of course|absolutely)\b[\s,.!]*(?:please|do it|add it|add them|delete|delete it|delete them|go ahead|do that|sure|thanks?|thank you)?[.!]*$/i;
const NO_SAID = /^(?:no|nope|nah|don'?t|do not|never ?mind|forget (?:it|about it)|cancel|stop|leave it|keep it|keep them|not now|nothing)\b.{0,20}$/i;
const COUNTED = ["first", "second", "third", "fourth", "fifth", "sixth"];

function answer(text: string, waiting: Waiting, world: World, memory: Memory): Turn | null {
  if (waiting.for === "yes") {
    const other = Object.entries(waiting.or ?? {}).find(([label]) => label.toLowerCase() === text.toLowerCase());
    if (other) return { reply: waiting.reply.replace(/ is planned for \d+ days, starting .*/, other[1].length > 1 ? "$&" : other[1][0].do === "add-habit" ? " is a daily habit now." : " is planned."), actions: other[1], choices: [UNDO], memory: {} };
    if (YES_SAID.test(text) || (/^(?:delete|add)(?: (?:it|them|that))?$/i.test(text))) return { reply: waiting.reply, actions: waiting.actions, choices: [UNDO], memory: {} };
    if (NO_SAID.test(text)) return { reply: waiting.no, memory: { about: memory.about } };
    return null;
  }
  if (NO_SAID.test(text)) return { reply: "Okay, I changed nothing.", memory: { about: memory.about } };

  if (waiting.for === "pick") {
    const tasks = waiting.ids.map((id) => world.tasks.find((t) => t.id === id)).filter((t): t is TaskRecord => Boolean(t));
    const names = labels(tasks, world);
    if (/^(?:all|both|every one|everything)\b/i.test(text)) return work(waiting.job, tasks, world);
    const label = names.findIndex((name) => name.toLowerCase() === text.toLowerCase());
    if (label >= 0) return work(waiting.job, [tasks[label]], world);
    const plain = text.replace(/^(?:the |number |option |no\.? )+/i, "").replace(/ (?:one|task)$/i, "").toLowerCase();
    const nth = /^last$/.test(plain) ? tasks.length - 1 : COUNTED.indexOf(plain) >= 0 ? COUNTED.indexOf(plain) : (amount(plain) ?? 0) - 1;
    if (tasks[nth]) return work(waiting.job, [tasks[nth]], world);
    const { tasks: found } = findTasks(text, { ...world, tasks }, memory, waiting.job.kind === "reopen");
    if (found.length === 1) return work(waiting.job, found, world);
    if (found.length > 1 && found.length < tasks.length) return ask(found, waiting.job, world);
    return null;
  }
  if (waiting.for === "target") {
    const step = shift(` ${text}`, false);
    const to = (step && !step.rest ? step.to : null) ?? onlyWhen(text.replace(/^(?:to|move it to|at)\s+/i, ""), world) ?? onlyWhen(text, world);
    const tasks = world.tasks.filter((t) => waiting.ids.includes(t.id));
    return to && tasks.length ? work({ kind: "move", to }, tasks, world) : null;
  }
  if (waiting.for === "day") {
    const to = onlyWhen(text, world);
    if (!to?.date) return null;
    if (to.date < world.today) return { reply: "That day has passed too. Which day should I use?", memory };
    return added(waiting.tasks.map((t) => ({ ...t, scheduled_date: to.date!, ...(to.start ? { start_time: to.start, end_time: to.end ?? clock(Math.min(DAY_END, timeToMinutes(to.start)! + 60)) } : {}) })), world);
  }
  // The name of a new task, with a day or a time if those are new.
  const parsed = read(text, world);
  if (!parsed.hasTitle) {
    const to = toTarget(parsed) ?? bareHour(text, world);
    if (!to) return null;
    const date = to.date ?? waiting.date;
    const start = to.start ?? waiting.start;
    return { reply: `Okay${date ? `, ${dayName(date, world.today)}` : ""}${atTime(start, world)}. What is the task?`, memory: { waiting: { ...waiting, date, start, end: to.start ? null : waiting.end } } };
  }
  const extra = [
    !parsed.hasDate && waiting.date ? ` on ${waiting.date}` : "",
    !parsed.startTime && waiting.start ? ` at ${waiting.start}${waiting.end ? `-${waiting.end}` : ""}` : "",
  ].join("");
  return add(text + extra, world, false);
}

// --- Reading a message -------------------------------------------------------

/**
 * @param strict The support assistant is waiting for details, so only a sentence that
 *   can't be anything else counts as a command.
 */
export function readCommand(message: string, memory: Memory, world: World, strict = false): Turn | null {
  if (inDanger(message)) return null;
  const said = clean(message);
  const bare = said.replace(/[.!?]+$/, "");
  const text = plainly(message);

  // A new command or question may come instead of the answer that was asked for.
  const fresh = QUESTION.test(text) || new RegExp(`^(?:${VERB})\\b`, "i").test(text);
  if (memory.waiting) {
    const reply = answer(bare, memory.waiting, world, memory) ?? (text !== bare ? answer(text, memory.waiting, world, memory) : null);
    // "Add milk" is a new command. "Book flights" may be the name it asked for.
    const command = memory.waiting.for === "title" && fresh ? readCommand(message, { ...memory, waiting: undefined }, world, true) : null;
    if (command) return command;
    if (reply && !(memory.waiting.for === "title" && QUESTION.test(text))) return reply;
  }

  if (/^(?:undo|revert|go back)(?: (?:that|it|this|the last one|last change|please))*$|^(?:take|put) (?:that|it) back$|^no,? undo\b.*$|^(?:that'?s|this is|it'?s) (?:wrong|not right|not what i (?:said|meant|asked|wanted))$/i.test(text)) {
    return memory.undo?.length
      ? { reply: "Okay, I took that back.", actions: memory.undo, memory: {} }
      : /^(?:undo|revert|take|put)/i.test(text)
        ? { reply: "There is nothing to undo.", memory: { about: memory.about } }
        : null;
  }
  if (/^(?:what (?:all )?(?:can|do) (?:you|u|i) (?:do|say|ask)(?: (?:for me|here|to you))?|what are you able to do|(?:show|give)(?: me)? (?:some )?examples?|help me add tasks?|commands?)$/i.test(text.replace(/\?+$/, ""))) {
    return {
      reply: EXAMPLES,
      speech: "Just tell me in your own words. For example: dentist on 5 January at 4. Or: what do I have on Friday? You can also move, finish or delete tasks, and say undo.",
      choices: DO_CHOICES.slice(0, 3),
      memory: {},
    };
  }

  const another = text.match(/^(?:what about|how about|and)?\s*(.+?)\?*$/i);
  if (memory.listed && another && !/^(?:make|move|change|at|by)\b/i.test(text) && !bareHour(another[1], world)) {
    const day = onlyWhen(another[1], world);
    const next = day?.date || /^(?:this |next )?week$/i.test(another[1]) ? lists(`what do I have ${another[1]}`, world, memory) : null;
    if (next) return next;
  }
  const query = lists(text.replace(/\?+$/, ""), world, memory);
  if (query) return query;
  if (QUESTION.test(text)) return null;
  const asking = /\?\s*$/.test(said);
  const command = text.replace(/\?+$/, "");

  if (!strict && !asking && memory.about?.length) {
    const to = onlyWhen(command, world);
    const step = shift(` ${command}`, false);
    const go = to ?? (step && !step.rest ? step.to : null);
    if (go) return doJob("it", { kind: "move", to: go }, world, memory, true);
  }

  // "I can't go to the dentist on Friday, move it to Monday"
  const two = command.match(/^(.{3,}?)[,.;]\s*(?:(?:so|then|please|and|can you|just) )*((?:move|shift|reschedule|postpone|push|delete|cancel|remove|change)\s+(?:it|that|this)\b.*)$/i);
  if (two) {
    const spoken = words(two[1]);
    const meant = world.tasks.filter((t) => {
      const own = words(t.title);
      return isOpen(t) && own.length > 0 && own.every((w) => spoken.some((x) => near(w, x)));
    });
    if (meant.length === 1) return changes(two[2], world, { ...memory, about: [meant[0].id] });
  }

  const startsWithVerb = /^(?:add|create|schedule|remind|insert|put|set|make|new|note|book|write down|delete|remove|move|reschedule|postpone|mark|rename)\b/i.test(command);
  if (TROUBLE.test(command) && !startsWithVerb && !/^(?:i (?:have|need) to|don'?t (?:let me )?forget)\b/i.test(command)) return null;

  const direct =
    habitsAndGoals(command, world) ??
    (strict ? null : care(command, world)) ??
    places(command, world);
  if (direct) return direct;

  if (/^(?:add|create) .*\bto (?:my |the )?(?:not[ -]to[ -]do|boundar|vision|profile|account)/i.test(command)) return null;

  // Adding, said as an order
  const reminder = command.match(/^(?:remind me|set (?:a |an |up a )?(?:reminder|alarm)|(?:create|add|make|give me|put)(?: me)? (?:a |an )?(?:reminder|alarm)|alert me|wake me(?: up)?|don'?t let me forget|(?:please )?remember)\b[\s,:]*(.*)$/i);
  if (reminder && /^(?:when|before|if|every time)\b/i.test(reminder[1])) return null;
  if (reminder && !/^(?:me )?(?:for )?(?:an?|half an|one|\d+|five|ten|fifteen|twenty|thirty) ?(?:hours?|minutes?|mins?|m) (?:before|ahead of|earlier|early)\b/i.test(reminder[1])) {
    const what = /^wake/i.test(command) ? `wake up ${reminder[1]}` : reminder[1].replace(/^(?:(?:about|of)\s+(?:the |my )?|(?:to|that|for me to|for)\s+)(?!\d)/i, "");
    return add(what, world, true);
  }
  const changed = changes(command, world, memory);
  if (changed) return changed;

  const order = command.match(
    /^(?:add|create|schedule|insert|enter|include|new|jot down|note(?: down)?|write down|save|put(?: down)?|set(?: up)?|(?:make|book|plan)(?= (?:(?:a|an|my|the|one|new|another|me)\s+)*(?:task|to-?do|event|reminder|meeting|appointment|call|session|slot|class|plan for)\b))\b[\s,:-]*(.*)$/i
  );
  if (order) {
    // "New task water the plants" names the task without "called" or "to".
    const what = order[1].replace(/^(?:(?:a|an|one|new|another|the|my) )*(?:task|to-?do)\s+(?!called|named|titled|saying)(?=[a-z'"]+\s\S)/i, "").replace(/^(?:me |in |this |that |it )?(?:(?:in|on|to|into) (?:my|the) (?:tasks?|list|to-?do list|calendar|schedule|planner|day|plans?)\s*(?:that|:|,)?\s*)?/i, "");
    const plan = read(what.replace(EVERY, " "), world);
    const name = tidyTitle(plan.title);
    // "Set an app limit" is about the app, "add review my goals" is something to do.
    if (OTHER_THINGS.test(name) || (!plan.hasDate && !NAMELESS.test(name) && (ACCOUNT.test(what) || (APP_THINGS.test(name) && !DOING_FIRST.test(name))))) return null;
    return add(what, world, false);
  }
  if (strict || asking || ACCOUNT.test(command)) return null;

  // Adding, said as a fact: "I have a chemistry exam on 5 January"
  const parts = separate(command, world).map((part) => read(part, world));
  const [parsed] = parts;
  const title = tidyTitle(parsed.title);
  if (!parsed.hasTitle || NAMELESS.test(title)) return null;
  const has = /^(?:(?:on|at|by|tomorrow|today|tonight|next|this|\d)\b.*?\b)?(?:i|we)(?:'ve| have| need| must| should| gotta|'ve got| have got| am going|'m going|'ll| will| am supposed)\b/i.test(command);
  const soon = parts.some((p) => p.hasDate || p.startTime !== null);
  const doing = DOING_FIRST.test(title);
  if (DID.test(command) && !soon) return null;
  if (/\b(?:call|ring|text|contact|help|teach|answer|reply to) me\b/i.test(command)) return null;
  if (/^(?:show|open|list|change|switch|turn|enable|disable|let|tell|hide|see|find|search|sort|filter|give me)\b/i.test(command)) return null;
  const real = parts.some((p) => p.scheduledDate > world.today || p.startTime !== null);
  if (/\b(?:yesterday|last (?:week|night|month)|ago)\b/i.test(command)) return null;
  if ((soon || EVERY.test(command)) && (has || doing)) return add(command, world, false);
  // "I feel sad today" and "this was a good day" are not tasks.
  const talk = /^(?:i|i'm|im|you|he|she|we|they|it|this|that|there|not|no|yes|thanks?|hello|hi|why|because|if|but)\b|\b(?:is|was|were|am|feel(?:s|ing)?|love|hate|like|thanks?)\b/i;
  if (soon && real && !talk.test(title.replace(/\bis (?=(?:coming|arriving|visiting|leaving|starting|due|on)\b)/i, "")) && title.split(" ").length <= 14) return add(command, world, false);
  if ((has || doing) && !talk.test(title) && !APP_THINGS.test(title) && !FOR_SUPPORT.test(title) && title.split(" ").length <= 12 && words(title).length) {
    const task = { ...toTask(parsed, world.today), title };
    return {
      reply: `Shall I add "${title}" for today?`,
      choices: ["Yes, add it", "Add it tomorrow", "No"],
      memory: {
        waiting: {
          for: "yes",
          actions: [{ do: "add", task }],
          reply: `Done! "${title}" is planned for today.`,
          no: "Okay, I didn't add it.",
          or: { "Add it tomorrow": [{ do: "add", task: { ...task, scheduled_date: addDays(world.today, 1) } }] },
        },
      },
    };
  }
  return null;
}

/** What to remember after a turn, once its changes are saved. */
export function remember(before: Memory, turn: Turn, undo: Action[], made: number[]): Memory {
  return {
    ...turn.memory,
    about: made.length ? made : (turn.memory.about ?? before.about),
    undo: undo.length ? undo : turn.actions?.length ? undefined : before.undo,
  };
}

const HELLO = /^(?:hi+|hey+|hello+|hola|namaste|good (?:morning|afternoon|evening)|yo)(?: there| aurelia| assistant)?[ .!?]*$/i;
const THANKS = /^(?:ok(?:ay)?[ ,.!]*)?(?:thanks?(?: you)?|thank u|thx|ty|great|perfect|awesome|cool|nice|good)(?: so much| a lot| very much)?[ .!]*$/i;
const BYE = /^(?:bye+(?: bye)?|goodbye|see you|no thanks?(?: you)?|that'?s (?:all|it)|that is all|stop(?: listening| talking)?|ok(?:ay)?|nothing(?: else)?)[ .!]*$/i;
export const saysBye = (message: string) => BYE.test(clean(message)) && !/^ok(?:ay)?[ .!]*$/i.test(clean(message));

/** Greetings and thanks, when no support chat is going on. */
export function smallTalk(message: string): string | null {
  const text = clean(message);
  if (HELLO.test(text)) return "Hi! What shall I do for you?";
  if (THANKS.test(text)) return "You're welcome!";
  return BYE.test(text) ? "Okay. I'm here when you need me." : null;
}

/** What puts an action back, worked out before it is done. */
export function takeBack(action: Action, world: World, newId: number | null): Action | null {
  switch (action.do) {
    case "add":
      return newId === null ? null : { do: "delete", id: newId };
    case "add-habit":
      return newId === null ? null : { do: "delete-habit", id: newId };
    case "add-goal":
      return newId === null ? null : { do: "delete-goal", id: newId };
    case "change": {
      const task = world.tasks.find((t) => t.id === action.id);
      if (!task) return null;
      const patch = Object.fromEntries(
        Object.keys(action.patch).map((key) => [key, task[key as keyof TaskRecord]])
      ) as UpdateTaskInput;
      if (patch.status) patch.completed_at = task.completed_at;
      return { do: "change", id: task.id, patch };
    }
    case "delete": {
      const task = world.tasks.find((t) => t.id === action.id);
      return task ? { do: "add", task } : null;
    }
    // Ticking again takes the tick away.
    case "tick-habit":
      return action;
    case "checkin": {
      const before = world.checkin;
      const patch: DailyCheckinPatch = {};
      if (action.patch.water_glasses !== undefined) patch.water_glasses = before?.water_glasses ?? 0;
      if (action.patch.sleep_minutes !== undefined) patch.sleep_minutes = before?.sleep_minutes ?? null;
      if (action.patch.steps !== undefined) patch.steps = before?.steps ?? 0;
      return { do: "checkin", patch };
    }
    case "theme":
      return { do: "theme", id: world.theme };
    default:
      return null;
  }
}
