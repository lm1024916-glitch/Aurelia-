import type { CreateTaskInput } from "@/components/providers/AureliaProvider";
import {
  amount,
  atTime,
  best,
  clock,
  count,
  dayName,
  inOrder,
  isOpen,
  list,
  listing,
  NO,
  onDay,
  read,
  shortDay,
  upper,
  words,
  type Action,
  type Turn,
  type World,
} from "@/lib/assistant/basics";
import {
  addDays,
  daysBetween,
  formatEditorialDate,
  formatTime,
  getWeekDates,
  timeToMinutes,
} from "@/lib/date";
import type { TaskRecord } from "@/types/aurelia";

/**
 * The part of the assistant that thinks ahead: it finds free time, arranges a day,
 * makes a study plan, says what matters most and how things are going. It only
 * suggests. Nothing changes before the person says yes.
 */

// --- Free time ---------------------------------------------------------------

/** The hours in which it suggests something. */
const MORNING = 8 * 60;
export const NIGHT = 22 * 60;
const HOUR = 60;
/** Room to breathe between two things. */
export const BREAK = 15;

interface Span {
  from: number;
  to: number;
}
export const quarter = (minutes: number) => Math.ceil(minutes / 15) * 15;
const span = (task: Pick<TaskRecord, "start_time" | "end_time">): Span | null => {
  const from = timeToMinutes(task.start_time);
  return from === null ? null : { from, to: Math.max(from + 15, timeToMinutes(task.end_time) ?? from + HOUR) };
};

/** The free stretches of a day, without what has passed already. */
export function freeTime(date: string, world: World, taken: Span[] = [], least = 30, { since, until } = { since: MORNING, until: NIGHT }): Span[] {
  const busy = world.tasks
    .filter((t) => isOpen(t) && t.scheduled_date === date)
    .flatMap((t) => span(t) ?? [])
    .concat(taken)
    .sort((a, b) => a.from - b.from);
  let at = date === world.today ? Math.max(since, quarter(world.now + 5)) : since;
  const free: Span[] = [];
  for (const { from, to } of [...busy.filter((b) => b.from < until), { from: until, to: until }]) {
    if (from - at >= least) free.push({ from: at, to: from });
    at = Math.max(at, to);
  }
  return free;
}

/** Starts that fit, the most suitable hour of the day first. */
export function starts(date: string, length: number, wish: number, world: World, taken: Span[] = [], since?: number): number[] {
  const found: number[] = [];
  for (const { from, to } of freeTime(date, world, taken, length, since === undefined ? undefined : { since, until: NIGHT })) {
    for (let at = quarter(from); at + length <= to; at += 15) found.push(at);
  }
  return found.sort((a, b) => Math.abs(a - wish) - Math.abs(b - wish) || a - b);
}

/** The hour at which people usually do something like this. */
function usualHour(title: string): number {
  if (/\b(?:breakfast|jog|run|running|meditat\w*|pray\w*)\b/i.test(title)) return 8 * 60;
  if (/\b(?:gym|walk|yoga|workout|exercise|swim\w*|sport|football|cricket)\b/i.test(title)) return 17.5 * 60;
  if (/\b(?:study|studying|revis\w*|homework|assignment|practi[cs]e|read\w*)\b/i.test(title)) return 17 * 60;
  if (/\b(?:call|phone|dinner|movie|friend|family)\b/i.test(title)) return 19 * 60;
  if (/\blunch\b/i.test(title)) return 13 * 60;
  return 10 * 60;
}
/** How long something like this takes when nobody said it. */
export const usualLength = (title: string) =>
  /^(?:call|phone|email|text|pay|buy|order|book|send|reply|print|water|clean|take out|pick up|drop)\b/i.test(title) ? 30 : HOUR;

const times = (at: number, length: number) => ({ start_time: clock(at), end_time: clock(at + length) });
export const hour = (minutes: number, world: World) => formatTime(clock(minutes), world.timeFormat);
export const long = (minutes: number) =>
  minutes % HOUR === 0 ? count(minutes / HOUR, "hour") : minutes > HOUR ? `${Math.floor(minutes / HOUR)} h ${minutes % HOUR} min` : `${minutes} minutes`;

export function newTask(title: string, date: string, at: number | null, length: number, world: World): CreateTaskInput {
  const kind = read(title, world);
  return {
    title,
    scheduled_date: date,
    ...(at === null ? { start_time: null, end_time: null } : { ...times(at, length), reminder_minutes_before: 0 }),
    category: kind.category,
    color_label: kind.colorLabel,
    priority: kind.priority,
    is_milestone: false,
  };
}

const said = (text: string, world: World) => {
  const parsed = read(text, world);
  return parsed.hasDate && !parsed.badDate && parsed.scheduledDate >= world.today ? parsed.scheduledDate : null;
};

function whenFree(text: string, world: World): Turn | null {
  const asks =
    /^(?:when|what time|which (?:time|hours?))\b.*\b(?:free|available|have (?:some |any )?time|have nothing)\b/i.test(text) ||
    /^(?:show|find|tell|give)(?: me)? (?:my |some |a |any )?free (?:time|slots?|hours?)\b/i.test(text) ||
    /^(?:what(?:'s| is| are)|do i have(?: any)?) (?:my )?free (?:time|slots?|hours?)\b/i.test(text);
  if (!asks) return null;
  const date = said(text, world) ?? world.today;
  const free = freeTime(date, world);
  const day = dayName(date, world.today);
  if (!free.length) {
    return { reply: `There is no free half hour left ${date === world.today ? "today" : onDay(date, world.today)}.`, choices: ["When am I free tomorrow?"], memory: {} };
  }
  if (free.length === 1 && free[0].to === NIGHT && (free[0].from === MORNING || date === world.today)) {
    return {
      reply: date === world.today ? `You are free for the rest of today, from ${hour(free[0].from, world)}.` : `You are free all day ${day}.`,
      choices: ["Plan my day"].filter(() => date === world.today),
      memory: {},
    };
  }
  const parts = free.map(({ from, to }) => (to === NIGHT ? `after ${hour(from, world)}` : `from ${hour(from, world)} to ${hour(to, world)}`));
  return { reply: `${upper(day)}: you are free ${list(parts)}.`, memory: {} };
}

const LENGTH = /\b(an?|half an|one|two|three|four|\d+(?:\.5)?)[ -]?(hours?|hrs?|h|minutes?|mins?|min)\b(?: (?:long|of))?/i;
export function lengthIn(text: string): { minutes: number; rest: string } | null {
  const m = text.match(LENGTH);
  if (!m) return null;
  const n = /^half/i.test(m[1]) ? 0.5 : (amount(m[1]) ?? 0);
  const minutes = Math.round(n * (/^h/i.test(m[2]) ? HOUR : 1));
  return minutes >= 5 && minutes <= 12 * HOUR ? { minutes, rest: text.replace(m[0], " ").replace(/\s+/g, " ").trim() } : null;
}

/** "Find an hour for a walk tomorrow", "when can I study today?" */
function findTime(text: string, world: World, tidy: (title: string) => string): Turn | null {
  const m =
    text.match(/^(?:find|make|get|give|suggest|set(?: aside)?|fix|choose|pick|keep)(?: me)? (?:(?:some|a|an|the|free|good|best) )*((?:(?:half an|one|two|three|\d+) ?(?:hours?|minutes?|mins?) )?)(?:(?:hours?|time|slot|space|room|gap)\b ?)?(?:slot |of time )?(?:for|to) (.+)$/i) ??
    text.match(/^(?:do i have|is there|have i got) (?:(?:any|enough|some|free) )*(?:time|room|space|a slot) (?:today |tomorrow )?()(?:for|to) (.+)$/i) ??
    text.match(/^(?:when|where|what time) (?:can|could|should) i (?:best )?(?:fit(?: in)?|do|go to|go for|have|take)?\s*()(.+)$/i) ??
    text.match(/^(?:can|could) i fit(?: in)? ()(.+)$/i);
  if (!m || /^(?:when|where|what time) (?:should|do|can) i (?:do )?(?:next|now|this|that|it|see|find|get|use|change|add|buy|pay|cancel|install|contact|write|set|turn)\b/i.test(text)) return null;
  const wanted = `${m[1]} ${m[2]}`.replace(/\?+$/, "");
  const length = lengthIn(wanted);
  const parsed = read(length?.rest ?? wanted, world);
  if (!parsed.hasTitle || parsed.badDate) return null;
  const title = tidy(parsed.title.replace(/\b(?:in|for|around)$/i, ""));
  if (!title || title.split(" ").length > 8) return null;

  // Something that is planned without a time gets one. Everything else is new.
  const [known] = best(words(title), world.tasks.filter((t) => isOpen(t) && !t.start_time).sort(inOrder(world)));
  const name = known?.title ?? title;
  const minutes = length?.minutes ?? usualLength(name);
  const chosen = parsed.hasDate ? parsed.scheduledDate : null;
  const days = chosen ? [chosen] : known && known.scheduled_date > world.today ? [known.scheduled_date] : [0, 1, 2].map((n) => addDays(world.today, n));
  for (const date of days) {
    const [first, ...others] = starts(date, minutes, usualHour(name), world);
    if (first === undefined) continue;
    const later = others.find((at) => Math.abs(at - first) >= 90);
    const put = (at: number): { actions: Action[]; reply: string } => ({
      actions: [
        known
          ? { do: "change", id: known.id, patch: { scheduled_date: date, ...times(at, minutes), reminder_minutes_before: known.reminder_minutes_before ?? 0 } }
          : { do: "add", task: newTask(title, date, at, minutes, world) },
      ],
      reply: `Done! "${name}" is planned ${onDay(date, world.today)}${atTime(clock(at), world)}.`,
    });
    const other = later === undefined ? null : `At ${hour(later, world)}`;
    return {
      reply: `${upper(dayName(date, world.today))}, ${hour(first, world)} to ${hour(first + minutes, world)} is free. Shall I put "${name}" there?`,
      choices: ["Yes, do it", ...(other ? [other] : []), NO],
      memory: {
        waiting: { for: "yes", ...put(first), no: "Okay, I planned nothing.", ...(other ? { or: { [other]: put(later!) } } : {}) },
      },
    };
  }
  const where = chosen ? onDay(chosen, world.today) : "in the next 3 days";
  return { reply: `I can't find ${long(minutes)} for "${name}" ${where}. Another day, or a shorter time?`, choices: [`Find 30 minutes for ${name}`], memory: {} };
}

// --- Arranging a day ---------------------------------------------------------

const PLAN_WORDS = new Set("plan organize organise arrange sort structure schedule optimize optimise balance day days today tomorrow evening morning afternoon tasks task todo list out all whole entire make create give build suggest me good daily full nice better up timetable routine help rest remaining what should look like how can you everything work works planning properly now time free".split(" "));
const RANK = { urgent: 0, high: 1, medium: 2, low: 3 } as const;

function planWeek(next: boolean, world: World): Turn {
  const week = getWeekDates(addDays(world.today, next ? 7 : 0)).filter((day) => day >= world.today);
  const that = world.tasks.filter((t) => isOpen(t) && week.includes(t.scheduled_date)).sort(inOrder(world));
  const empty = week.filter((day) => !that.some((t) => t.scheduled_date === day)).map((day) => dayName(day, world.today).split(",")[0]);
  const lead = that.length ? `You have ${count(that.length, "task")} ${next ? "next week" : "this week"}.` : `Nothing is planned ${next ? "next week" : "this week"} yet.`;
  const free = empty.length ? ` ${upper(list(empty))} ${empty.length === 1 ? "is" : "are"} still free.` : "";
  const ask = ' Tell me what to add, like "gym on Wednesday at 6 and study on Friday at 5".';
  return that.length ? listing(that, world, `${lead}${free}${ask}`, true) : { reply: `${lead}${ask}`, memory: {} };
}

/** @param sure It is clear that a day should be planned, whatever else was said. */
export function planDay(text: string, world: World, sure = false): Turn | null {
  const verb = /^(?:plan|organi[sz]e|arrange|sort(?: out)?|structure|schedule|optimi[sz]e|balance)\b/i.test(text);
  const makes = /^(?:make|create|give|build|suggest)(?: me)? (?:(?:a|my|the|good|daily|nice|full|day) )*(?:plan|schedule|timetable|routine)\b/i.test(text);
  if (!sure && !verb && !makes && !/^what should my day look like/i.test(text)) return null;
  if (/\ba (?:new )?(?:task|event|meeting|reminder)\b/i.test(text)) return null;
  if (/\bmonth\b/i.test(text)) {
    return { reply: "I plan day by day, or one week at a time. Where shall we start?", choices: ["Plan my day", "Plan my week"], memory: {} };
  }
  if (/\bweek\b/i.test(text)) return planWeek(/\bnext\b/i.test(text), world);
  const parsed = read(text, world);
  const rest = (parsed.title.toLowerCase().match(/[\p{L}']+/gu) ?? []).filter((w) => !/^(?:for|my|the|a|an|this|of|with|in|on|to|please|our)$/.test(w));
  if (parsed.badDate || (!sure && (parsed.startTime || (parsed.hasTitle && rest.some((w) => !PLAN_WORDS.has(w)))))) return null;
  // "Make a plan" and "schedule tasks" say too little without a day.
  if (!sure && !parsed.hasDate && !/\b(?:day|tasks?|evening|morning|afternoon|today|to-?do|list|plan|routine|timetable)\b/i.test(text)) return null;

  const date = parsed.hasDate ? parsed.scheduledDate : world.today;
  if (date < world.today) return null;
  const today = date === world.today;
  const that = world.tasks.filter((t) => isOpen(t) && t.scheduled_date === date).sort(inOrder(world));
  const late = world.tasks.filter((t) => isOpen(t) && t.scheduled_date < world.today).length;
  const missed = today && late ? ["Move all missed tasks to today"] : [];
  if (!that.length) {
    return {
      reply: `Nothing is planned ${onDay(date, world.today)} yet. What do you want to get done? Tell me all of it in one go, like "homework, gym and call Mom".`,
      choices: missed,
      memory: { waiting: { for: "things", date } },
    };
  }
  const loose = that.filter((t) => !t.start_time).sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.id - b.id);
  if (!loose.length) {
    const turn = listing(that, world, `${upper(dayName(date, world.today))} is arranged already: ${count(that.length, "task")}, and each has its time.`);
    return {
      ...turn,
      reply: `${turn.reply} Is there more to do? Tell me what, and I find a time for it.`,
      choices: missed,
      memory: { ...turn.memory, waiting: { for: "things", date } },
    };
  }
  const taken: Span[] = [];
  const placed: { task: TaskRecord; at: number; length: number }[] = [];
  const over: TaskRecord[] = [];
  for (const task of loose) {
    const length = usualLength(task.title);
    const [gap] = freeTime(date, world, taken, length);
    const at = gap && quarter(Math.max(gap.from, today ? 0 : 9 * HOUR));
    const fits = gap && at + length <= gap.to ? at : gap ? quarter(gap.from) : null;
    if (fits === null || fits === undefined) {
      over.push(task);
      continue;
    }
    placed.push({ task, at: fits, length });
    taken.push({ from: fits, to: fits + length + BREAK });
  }
  if (!placed.length) {
    return { reply: `There is no room left ${today ? "today" : onDay(date, world.today)} for ${list(over.map((t) => `"${t.title}"`))}. Shall I move ${over.length === 1 ? "it" : "them"} to the next day?`,
      choices: ["Yes, do it", NO],
      memory: {
        waiting: {
          for: "yes",
          actions: over.map((t) => ({ do: "change", id: t.id, patch: { scheduled_date: addDays(date, 1) } })),
          reply: `Done! I moved ${count(over.length, "task")} to the next day.`,
          no: "Okay, I left it as it is.",
        },
      },
    };
  }
  const rows = [
    ...that.flatMap((t) => {
      const at = timeToMinutes(t.start_time);
      return at === null || (today && at < world.now) ? [] : [{ at, title: t.title, now: false }];
    }),
    ...placed.map(({ task, at }) => ({ at, title: task.title, now: true })),
  ].sort((a, b) => a.at - b.at);
  const lead = `Here is a calm plan ${onDay(date, world.today)}:`;
  const more = over.length ? ` There is no room for ${list(over.map((t) => `"${t.title}"`))}.` : "";
  return {
    reply: `${lead}\n${rows.map((r) => `• ${hour(r.at, world)} ${r.title}${r.now ? "" : " (as before)"}`).join("\n")}\n${more ? `${more.trim()} ` : ""}Shall I save these times?`,
    speech: `${lead} ${rows.map((r) => `${r.title} at ${hour(r.at, world)}.`).join(" ")}${more} Shall I save it?`,
    choices: ["Yes, save it", NO],
    memory: {
      about: placed.map((p) => p.task.id),
      waiting: {
        for: "yes",
        actions: placed.map(({ task, at, length }) => ({
          do: "change",
          id: task.id,
          patch: { ...times(at, length), reminder_minutes_before: task.reminder_minutes_before ?? 0 },
        })),
        reply: `Done! ${count(placed.length, "task")} ${placed.length === 1 ? "has" : "have"} a time now.`,
        no: "Okay, I left your day as it is.",
      },
    },
  };
}

/** "I'm sick today", "this is too much": the day gets lighter. */
function lighten(text: string, world: World): Turn | null {
  const ill = /^(?:i(?:'m| am| feel| am feeling|'m feeling)? (?:(?:so|really|very|a bit|feeling) )*(?:sick|ill|unwell|not (?:feeling )?well)|i (?:can'?t|cannot|won'?t|am not able to) (?:do|manage|finish) (?:anything|it all|all (?:of )?(?:this|that|it|my \w+)|everything|any of (?:this|it)))\b/i.test(text);
  const heavy = /\b(?:too much (?:to do|work|today|homework)|(?:is|are|feels|seems) (?:just )?too (?:much|full|heavy|long)|overwhelm\w*|too many (?:tasks|things)|so much (?:to do|work|homework))\b/i.test(text);
  const clear = /^(?:clear|empty|free up) (?:my |the )?(?:whole |entire |rest of (?:my |the )?)?(?:day|today|schedule|calendar|evening|afternoon)\b/i.test(text);
  if (!ill && !heavy && !clear) return null;
  const that = world.tasks.filter((t) => isOpen(t) && t.scheduled_date === world.today).sort((a, b) => RANK[a.priority] - RANK[b.priority] || (timeToMinutes(a.start_time) ?? 1440) - (timeToMinutes(b.start_time) ?? 1440));
  const kind = ill ? (/\b(?:sick|ill|well)\b/i.test(text) ? "I'm sorry you're not feeling well." : "That's okay.") : heavy ? "That sounds like a lot." : "";
  if (!that.length) return { reply: `${kind} Nothing is left for today, so you can rest.`.trim(), memory: {} };
  const keep = heavy && !ill && that.length > 2 ? that.slice(0, 2) : [];
  const move = that.slice(keep.length);
  return {
    reply: `${kind} ${keep.length ? `Let's keep ${list(keep.map((t) => `"${t.title}"`))} and move ${move.length === 1 ? `"${move[0].title}"` : `the other ${move.length} tasks`} to tomorrow.` : `Shall I move ${that.length === 1 ? `"${that[0].title}"` : `today's ${that.length} tasks`} to tomorrow?`}${keep.length ? " Okay?" : ""}`.trim(),
    show: move.map((t) => t.id),
    choices: ["Yes, move them", NO],
    memory: {
      waiting: {
        for: "yes",
        actions: move.map((t) => ({ do: "change", id: t.id, patch: { scheduled_date: addDays(world.today, 1) } })),
        reply: `Done! ${move.length === 1 ? `"${move[0].title}" is` : `${move.length} tasks are`} planned for tomorrow. Take it easy.`,
        no: "Okay, I left your day as it is.",
      },
    },
  };
}

// --- A plan towards a big day ------------------------------------------------

const DOING = "study|studying|revision|revise|preparation|prepare|prep|practice|practise|training|train|reading|writing|learning";
const DOES: Record<string, string> = {
  revis: "Revise", prepa: "Prepare", prep: "Prepare", pract: "Practise", train: "Train", readi: "Read", writi: "Write", learn: "Learn",
};

const BIG_DAY = "exams?|tests?|finals?|boards?|presentation|competition|interview|olympiad|quiz|viva";
const EXAM_FIRST = new RegExp(
  `^(?:i(?:'ve| have)?(?: got)?|there(?:'s| is)|my|the)? ?(?:an? |my |the )?(.*\\b(?:${BIG_DAY})\\b.*?)[\\s,.;]+(?:(?:and|so|then|please|now|can you|could you|will you|i (?:want|need)(?: you)? to)\\s+)*(?:help me(?: to)? (${DOING})|(?:make|create|give|build)(?: me)? (?:an? |my )?(?:(${DOING}) )?(?:plan|schedule|timetable))(?: (?:for|to) (?:it|that|this|me))?(?: please)?\\??$`,
  "i"
);
const EXAM_LAST = new RegExp(
  `^(?:please )?help me(?: to)? (${DOING})[\\s,.;]+(?:because |as |since )?(?:i(?:'ve| have)(?: got)? (?:an? |my )?|my |the )(.*\\b(?:${BIG_DAY})\\b.*)$`,
  "i"
);

/** "I have an exam on 9 January, help me study" says the same as "help me study for ...". */
function oneWish(text: string): string {
  const first = text.match(EXAM_FIRST);
  const last = first ? null : text.match(EXAM_LAST);
  if (!first && !last) return text;
  const [doing, exam] = first ? [first[2] ?? first[3] ?? "study", first[1]] : [last![1], last![2]];
  return `help me ${doing} for ${exam.replace(/\s+(?:is|are|will be|starts?)\s+(?=on|in|next|this|tomorrow|\d)/i, " ")}`;
}

function study(message: string, world: World, tidy: (title: string) => string): Turn | null {
  const text = oneWish(message);
  const m =
    text.match(new RegExp(`^(?:make|create|give|build|prepare|set up|suggest|plan|write)(?: me| us)? (?:(?:a|an|my|the|good|simple|daily|some) )*(${DOING}) ?(?:plan|schedule|timetable|routine|sessions?|time)?\\b ?(.*)$`, "i")) ??
    text.match(new RegExp(`^help me(?: to)? (${DOING})(?: for)? (.+)$`, "i")) ??
    text.match(/^(?:make|create|give|build)(?: me)? (?:a |my )?()(?:plan|schedule|timetable) (?:for|to pass|to prepare for) ((?:my |the )?.*\b(?:exam|test|finals?|boards?|presentation|competition|interview|project)\b.*)$/i);
  if (!m) return null;
  const doing = DOES[m[1].toLowerCase().slice(0, 5)] ?? DOES[m[1].toLowerCase()] ?? "Study";
  const about = m[2].replace(/^(?:for|until|till|to|by|before)\s+(?:the |my )?/i, "").replace(/\?+$/, "");
  const parsed = read(about || "x", world);
  const name = about && parsed.hasTitle ? tidy(parsed.title.replace(/\b(?:until|till|by|before|for|on|the|my)$/i, "")) : "";
  if (parsed.badDate) return null;
  if (name.split(" ").length > 7) return null;
  const [known] = name ? best(words(name), world.tasks.filter((t) => isOpen(t) && t.scheduled_date > world.today).sort(inOrder(world))) : [];
  const day = parsed.hasDate ? parsed.scheduledDate : known?.scheduled_date;
  if (!day) {
    return {
      reply: `Happy to. Which day is ${name ? `"${name}"` : "it"}? For example, say "15 January".`,
      memory: { waiting: { for: "goal-day", doing, name } },
    };
  }
  return towards(doing, known?.title ?? name, day, Boolean(known), world);
}

/** Up to 7 sessions of an hour, spread over the days before. */
export function towards(doing: string, name: string, day: string, known: boolean, world: World, { subjects = [], from = 17 * HOUR, length: size = HOUR }: { subjects?: string[]; from?: number; length?: number } = {}): Turn {
  const first = freeTime(world.today, world, [], HOUR).length && world.now < 19 * HOUR ? 0 : 1;
  const left = daysBetween(world.today, day);
  if (left < 0) return { reply: "That day has passed. Which day do you mean?", memory: { waiting: { for: "goal-day", doing, name } } };
  const days = Array.from({ length: Math.max(0, left - first) }, (_, i) => addDays(world.today, first + i));
  if (!days.length) {
    return { reply: `${upper(dayName(day, world.today))} is very soon. The best is one calm look at your notes today and a good night's sleep.`, choices: [`Find an hour to ${doing.toLowerCase()}${name ? ` for ${name}` : ""}`], memory: {} };
  }
  const many = Math.min(7, days.length);
  const chosen = Array.from({ length: many }, (_, i) => days[many === 1 ? 0 : Math.round((i * (days.length - 1)) / (many - 1))]);
  const joint = /^(?:Write|Read|Learn)$/.test(doing) ? ":" : doing === "Work" ? " on" : " for";
  // In the middle of a title "Maths exam" is written small, but "NEET" and "My exam" are not.
  const small = /^(?!My\b)[A-Z][a-z]+(?: |$)/.test(name) && joint !== ":" && !/^(?:English|Hindi|French|Spanish|German|Sanskrit)\b/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;
  const title = `${doing}${name ? `${joint} ${small}` : ""}`;
  const titled = (i: number) => (subjects.length ? `${doing} ${subjects[i % subjects.length]}` : title);
  const sessions = (length: number) =>
    chosen.flatMap((date) => {
      const [at] = starts(date, length, from, world);
      return at === undefined ? [] : [{ date, at }];
    });
  const build = (length: number): { actions: Action[]; reply: string } => {
    const found = sessions(length);
    const extra: Action[] = known || !name ? [] : [{ do: "add", task: { ...newTask(name, day, null, HOUR, world), priority: "high" } }];
    return {
      actions: [...found.map(({ date, at }, i): Action => ({ do: "add", task: newTask(titled(i), date, at, length, world) })), ...extra],
      reply: `Done! ${count(found.length, "session")} of ${long(length)} ${found.length === 1 ? "is" : "are"} in your plan${extra.length ? `, and "${name}" itself` : ""}. You can do it!`,
    };
  };
  const hourly = sessions(size);
  if (!hourly.length) return { reply: "I can't find a free hour on those days. Shall I look for half hours instead?", choices: ["Yes, do it", NO], memory: { waiting: { for: "yes", ...build(30), no: "Okay, I planned nothing." } } };
  const lead = `Here is a plan ${name ? `for "${name}"` : ""} until ${dayName(day, world.today)}: ${count(hourly.length, "session")} of ${size === HOUR ? "1 hour" : long(size)}.`.replace("  ", " ");
  const short = "Make them 30 minutes";
  return {
    reply: `${lead}\n${hourly.map(({ date, at }, i) => `• ${upper(shortDay(date, world.today))}, ${hour(at, world)}${subjects.length ? ` ${titled(i)}` : ""}`).join("\n")}\nShall I add them?`,
    speech: `${lead} The first is ${dayName(hourly[0].date, world.today)} at ${hour(hourly[0].at, world)}. Shall I add them?`,
    choices: ["Yes, add them", ...(size > 30 ? [short] : []), NO],
    memory: {
      waiting: {
        for: "yes",
        ...build(size),
        no: "Okay, I planned nothing.",
        ...(size > 30 ? { or: { [short]: build(30) } } : {}),
        plan: { kind: "days", date: world.today, name: doing, subjects, length: size, minutes: null, many: null, from, until: null, exam: { title: name, day, known }, items: [] },
      },
    },
  };
}

// --- What matters, and how it is going ---------------------------------------

const next = (world: World) =>
  world.tasks
    .filter((t) => isOpen(t) && t.scheduled_date === world.today && (timeToMinutes(t.start_time) ?? -1) >= world.now)
    .sort(inOrder(world))[0];

function first(text: string, world: World): Turn | null {
  const asks =
    /^what (?:should|do|can|shall|must) i (?:focus|work|start|concentrate|begin)(?: on| with)?\b(?!.*\b(?:app|aurelia)\b)/i.test(text) ||
    /^what (?:should|do|shall|must) i do(?: first| today| now| right now)?\??$/i.test(text) ||
    /^(?:what|which)(?:'s| is| task is| one is| tasks are)? (?:my |the )?(?:most (?:important|urgent)|top|biggest|main|first|highest)\b/i.test(text) ||
    /^(?:i (?:don'?t|do not) know (?:what to do|where to (?:start|begin))|where (?:should|do) i (?:start|begin)|what now|suggest something|give me something to do)\b/i.test(text);
  if (!asks) return null;
  const pool = world.tasks.filter((t) => isOpen(t) && t.scheduled_date <= world.today);
  if (!pool.length) {
    return { reply: "Nothing is waiting for you today. Rest, or plan something nice.", choices: ["Plan my day", "Start a focus session"], memory: {} };
  }
  const soon = next(world);
  const wait = soon ? timeToMinutes(soon.start_time)! - world.now : Infinity;
  if (soon && wait <= 45) {
    return { reply: `Get ready for "${soon.title}". It starts at ${formatTime(soon.start_time, world.timeFormat)}.`, show: [soon.id], choices: ["It's done"], memory: { about: [soon.id] } };
  }
  const weight = (t: TaskRecord) => RANK[t.priority] * 10 - (t.scheduled_date < world.today ? 5 : 0) - (t.is_milestone ? 3 : 0);
  const [pick] = pool.filter((t) => t !== soon && !(t.scheduled_date === world.today && t.start_time && timeToMinutes(t.start_time)! > world.now)).sort((a, b) => weight(a) - weight(b) || a.scheduled_date.localeCompare(b.scheduled_date));
  if (!pick) return { reply: `You have time until "${soon!.title}" at ${formatTime(soon!.start_time, world.timeFormat)}. Enjoy the break.`, show: [soon!.id], memory: { about: [soon!.id] } };
  const why = RANK[pick.priority] < 2 ? "It is the most important one" : pick.scheduled_date < world.today ? "It has been waiting the longest" : "It is open for today";
  return {
    reply: `Start with "${pick.title}". ${why}${soon ? `, and you have time until "${soon.title}" at ${formatTime(soon.start_time, world.timeFormat)}` : ""}.`,
    show: [pick.id],
    choices: ["Start a focus session", "It's done", "Move it to tomorrow"],
    memory: { about: [pick.id] },
  };
}

/** One or two sentences about today. */
export function brief(world: World, date = world.today): Turn {
  const today = date === world.today;
  const open = world.tasks.filter((t) => isOpen(t) && t.scheduled_date === date).sort(inOrder(world));
  const late = today ? world.tasks.filter((t) => isOpen(t) && t.scheduled_date < world.today).length : 0;
  const soon = today ? next(world) : open.find((t) => t.start_time);
  const habits = today && world.goalsOn ? world.habits.filter((h) => !world.habitsDone.has(h.id)).length : 0;
  const reply = [
    open.length ? `You have ${count(open.length, "task")} ${today ? "left today" : onDay(date, world.today)}.` : `Nothing ${today ? "is left for today" : `is planned ${onDay(date, world.today)}`}.`,
    soon ? `${today ? "Next" : "First"} is "${soon.title}" at ${formatTime(soon.start_time, world.timeFormat)}.` : "",
    late ? `${count(late, "task")} from earlier ${late === 1 ? "is" : "are"} still open.` : "",
    habits ? `${count(habits, "habit")} ${habits === 1 ? "is" : "are"} waiting for today.` : "",
  ].filter(Boolean).join(" ");
  const loose = open.filter((t) => !t.start_time).length;
  return {
    reply,
    show: open.slice(0, 6).map((t) => t.id),
    choices: [
      ...(today && (loose || !open.length) ? ["Plan my day"] : []),
      ...(late ? ["What did I miss?"] : []),
      ...(open.length ? ["What should I do first?"] : []),
    ],
    memory: { about: open.length === 1 ? [open[0].id] : [], listed: true },
  };
}

const BRIEF =
  /^(?:(?:please )?(?:brief me|catch me up|update me)|(?:give me |what(?:'s| is) |show me |tell me )?(?:a |my |the )?(?:quick |daily |morning |short )*(?:brief(?:ing)?|summary|overview|recap)(?: (?:of|for|about))?(?: (?:my|the|to))?(?: ?day| ?today'?s?(?: plan)?)?|how(?:'s| is| does) (?:my |the )?day(?: look(?:ing)?(?: like)?| going)?(?: today)?|what(?:'s| is) (?:happening|going on|new|on my plate)(?: today)?|tell me about my day)\??$/i;

/** "How am I doing this week?", "what did I finish yesterday?" */
function progress(text: string, world: World): Turn | null {
  const asks =
    /^how (?:am i|have i been|did i|is my (?:week|progress|month)|was my (?:day|week|month))(?: doing| going| do|$|\b)(?!.*\b(?:sleep|slept|water|steps)\b)/i.test(text) ||
    /^(?:show(?: me)? |what(?:'s| is) )?my (?:progress|stats|statistics|results)\b/i.test(text) ||
    /^(?:what|which|how many|how much)(?: tasks| things| work)? (?:did|have) (?:i|we) (?:already )?(?:finish(?:ed)?|do(?:ne)?|complete[d]?|get done|got done|achieve[d]?)\b/i.test(text);
  if (!asks || /\b(?:pay|paid|charged|money)\b/i.test(text)) return null;
  const past = /\b(?:last|past) (week|month)\b/i.exec(text);
  const month = /\bmonth\b/i.test(text);
  const parsed = read(text, world);
  let [from, to, name] = [world.today, world.today, "today"];
  if (/\bweek\b/i.test(text) || (!parsed.hasDate && !month && !/\b(?:today|day|so far)\b/i.test(text))) {
    const week = getWeekDates(addDays(world.today, past ? -7 : 0));
    [from, to, name] = [week[0], week[6], past ? "last week" : "this week"];
  } else if (month) {
    const start = `${world.today.slice(0, 7)}-01`;
    const before = addDays(start, -1);
    [from, to, name] = past ? [`${before.slice(0, 7)}-01`, before, "last month"] : [start, addDays(`${addDays(start, 31).slice(0, 7)}-01`, -1), "this month"];
  } else if (parsed.hasDate && !parsed.badDate) {
    [from, to, name] = [parsed.scheduledDate, parsed.scheduledDate, dayName(parsed.scheduledDate, world.today)];
  }
  const all = world.tasks.filter((t) => t.scheduled_date >= from && t.scheduled_date <= to);
  const done = all.filter((t) => t.status === "completed").sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date));
  const due = all.filter((t) => isOpen(t) && t.scheduled_date <= world.today).length;
  const showsWhat = /^(?:what|which|show)\b/i.test(text);
  if (!done.length) {
    return {
      reply: all.length ? `No finished tasks ${name === "today" ? "today yet" : name}. ${due ? "Shall we start with one?" : ""}`.trim() : `Nothing was planned ${name}.`,
      choices: due ? ["What should I do first?"] : ["Plan my day"],
      memory: {},
    };
  }
  const habits = world.goalsOn && world.habits.length && name === "today" ? ` Habits: ${world.habits.length - world.habits.filter((h) => !world.habitsDone.has(h.id)).length} of ${world.habits.length}.` : "";
  const share = done.length / (done.length + due);
  const lead = `You finished ${count(done.length, "task")} ${name}${due ? `, and ${due} ${due === 1 ? "is" : "are"} still open` : ""}.${habits} ${share === 1 ? "Everything is done. Wonderful!" : share >= 0.5 ? "You are doing well." : "One small step at a time."}`;
  if (showsWhat) return listing(done, world, lead, from !== to);
  return { reply: lead, choices: due ? ["What did I miss?", "What should I do first?"] : [], memory: {} };
}

// --- Days and dates ----------------------------------------------------------

const BIG_DAYS: [RegExp, string][] = [
  [/^(?:christmas|xmas)(?: day)?$/i, "12-25"],
  [/^new year'?s?(?: day)?$/i, "01-01"],
  [/^new year'?s eve$/i, "12-31"],
  [/^valentine'?s?(?: day)?$/i, "02-14"],
  [/^halloween$/i, "10-31"],
  [/^(?:the )?end of the year$/i, "12-31"],
];

function dates(text: string, world: World): Turn | null {
  const bare = text.replace(/\?+$/, "");
  if (/^(?:(?:do you know |tell me )?what(?:'s| is)? (?:the )?(?:current )?time(?: is it)?(?: now| right now)?|what time is it(?: now)?|(?:tell|give) me (?:the |current )*time(?: now| please)*)$/i.test(bare)) {
    return { reply: `It is ${hour(world.now, world)}.`, memory: {} };
  }
  if (/^(?:(?:tell me )?what(?:'s| is)? (?:the |today'?s )?(?:date|day)(?: is it)?(?: today| now)?|what day (?:is it|is today)(?: today)?|which day is (?:it|today))$/i.test(bare)) {
    return { reply: `Today is ${formatEditorialDate(world.today)}, ${world.today.slice(0, 4)}.`, memory: {} };
  }
  const until =
    bare.match(/^how (?:many (?:more )?(?:days?|weeks?|sleeps?)|much (?:more )?time|long)(?: (?:is|are|do|does|it|i|we|there|left|have|is there|remaining|now))*(?: (?:until|till|til|to|before|for))(?: (?:the|my|our))? (.+)$/i) ??
    bare.match(/^(?:when|what day) is (christmas|new year'?s?(?: day| eve)?|valentine'?s?(?: day)?|halloween)$/i);
  if (until) {
    const what = until[1].replace(/\b(?:starts?|begins?|comes?|is)$/i, "").trim();
    const fixed = BIG_DAYS.find(([name]) => name.test(what));
    const parsed = read(what, world);
    const [task] = best(words(what), world.tasks.filter((t) => isOpen(t) && t.scheduled_date >= world.today).sort(inOrder(world)));
    let day = fixed ? `${world.today.slice(0, 4)}-${fixed[1]}` : task?.scheduled_date ?? (parsed.hasDate && !parsed.badDate && !parsed.hasTitle ? parsed.scheduledDate : null);
    if (!day) return null;
    if (fixed && day < world.today) day = `${Number(world.today.slice(0, 4)) + 1}-${fixed[1]}`;
    const n = daysBetween(world.today, day);
    if (n < 0) return { reply: `That was ${count(-n, "day")} ago.`, memory: {} };
    const weeks = n >= 14 ? `, so about ${Math.round(n / 7)} weeks` : "";
    return {
      reply: n ? `${count(n, "day")} until ${fixed || !task ? formatEditorialDate(day) : `"${task.title}" on ${formatEditorialDate(day)}`}${weeks}.` : `${task ? `"${task.title}" is` : "That is"} today!`,
      ...(task && !fixed ? { show: [task.id] } : {}),
      memory: task && !fixed ? { about: [task.id] } : {},
    };
  }
  const which = bare.match(/^(?:what|which) (?:day|weekday)(?: of the week)? (?:is|was|will be|falls on)(?: the)? (.+)$/i);
  if (which) {
    const parsed = read(which[1], world);
    if (parsed.hasDate && !parsed.badDate && !parsed.hasTitle) {
      const n = world.tasks.filter((t) => isOpen(t) && t.scheduled_date === parsed.scheduledDate).length;
      return { reply: `${formatEditorialDate(parsed.scheduledDate)}. ${n ? `You have ${count(n, "task")} that day.` : "Nothing is planned that day."}`, memory: {} };
    }
  }
  return null;
}

/** Thinks about a sentence that asks for more than one simple change. */
export function think(text: string, world: World, tidy: (title: string) => string): Turn | null {
  if (BRIEF.test(text)) return brief(world);
  return (
    dates(text, world) ??
    progress(text, world) ??
    first(text, world) ??
    study(text, world, tidy) ??
    planDay(text, world) ??
    whenFree(text, world) ??
    findTime(text, world, tidy) ??
    // "Plan the budget" needs an hour, not a copy of the sentence.
    (/^plan (?:(?:my|the|our|a|an) )?\w+(?: \w+){0,4}$/i.test(text) && !read(text, world).hasDate && !read(text, world).startTime ? findTime(`find time to ${text}`, world, tidy) : null) ??
    lighten(text, world)
  );
}
