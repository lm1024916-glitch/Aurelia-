import { NO, onDay, shortDay, upper, type Action, type Turn, type World } from "@/lib/assistant/basics";
import { BREAK, hour, long, newTask, starts } from "@/lib/assistant/planner";
import { addDays } from "@/lib/date";
import type { CreateTaskInput } from "@/components/providers/AureliaProvider";

/** One session on one day of a plan that runs over several days. */
export interface Row {
  date: string;
  at: number;
  title: string;
}

/** Spreads the titles evenly over the days, and finds a free time for each near `wish`. */
export function spreadOut(titles: string[], first: number, last: number, length: number, wish: number, world: World): Row[] {
  const taken: Record<string, { from: number; to: number }[]> = {};
  return titles
    .flatMap((title, i) => {
      for (let n = first + Math.floor((i * (last - first + 1)) / titles.length); n <= last; n++) {
        const date = addDays(world.today, n);
        const [at] = starts(date, length, wish, world, taken[date] ?? []);
        if (at === undefined) continue;
        (taken[date] ??= []).push({ from: at, to: at + length + BREAK });
        return [{ date, at, title }];
      }
      return [];
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at)
    // The first part is always the earliest one.
    .map((row, i) => ({ ...row, title: titles[i] }));
}

export interface Offer {
  /** "{each}" becomes the length of one session. */
  lead: string;
  done: string;
  rows: Row[];
  length: number;
  study: boolean;
  /** What else is written down: the exam itself, or the trip. */
  extra?: CreateTaskInput[];
  /** Said before the question. */
  tail?: string;
  /** All sessions have the same name, which the first line says already. */
  same?: boolean;
}

/** Shows the days and asks. "At 7 instead" can still change it. */
export function offer(plan: Offer, world: World): Turn {
  const { rows, length, extra = [], tail = "", same = false } = plan;
  const lead = plan.lead.replace("{each}", long(length));
  const tasks = rows.map((r): Action => ({
    do: "add",
    task: { ...newTask(r.title, r.date, r.at, length, world), ...(plan.study ? { category: "Study", color_label: "cobalt" as const } : {}) },
  }));
  if (!rows.length) {
    // Every day before it is full.
    const [own] = extra;
    return own
      ? {
          reply: `There is no free time before that day. Shall I only write down "${own.title}" ${onDay(own.scheduled_date, world.today)}?`,
          choices: ["Yes, add it", NO],
          memory: { waiting: { for: "yes", actions: [{ do: "add", task: own }], reply: `Done! "${own.title}" is planned ${onDay(own.scheduled_date, world.today)}.`, no: "Okay, I planned nothing." } },
        }
      : { reply: "I can't find a free time on those days. Shall we look at other days?", choices: ["Show my week"], memory: {} };
  }
  const once = "Only the first day";
  const [one] = rows;
  return {
    reply: `${lead}\n${rows.map((r) => `• ${upper(shortDay(r.date, world.today))}, ${hour(r.at, world)}${same ? "" : ` ${r.title}`}`).join("\n")}\n${tail ? `${tail} ` : ""}Shall I add ${rows.length === 1 ? "it" : "them"}?`,
    speech: `${lead.replace(/:$/, ".")} It starts ${shortDay(one.date, world.today)} at ${hour(one.at, world)}. ${tail ? `${tail} ` : ""}Shall I add ${rows.length === 1 ? "it" : "them"}?`,
    choices: [rows.length === 1 ? "Yes, add it" : "Yes, add them", ...(same && rows.length > 1 ? [once] : []), NO],
    memory: {
      waiting: {
        for: "yes",
        actions: [...tasks, ...extra.map((task): Action => ({ do: "add", task }))],
        reply: plan.done,
        no: "Okay, I planned nothing.",
        ...(same && rows.length > 1 ? { or: { [once]: { actions: tasks.slice(0, 1), reply: `Done! "${one.title}" is planned ${onDay(one.date, world.today)} at ${hour(one.at, world)}.` } } } : {}),
        offer: plan,
      },
    },
  };
}
