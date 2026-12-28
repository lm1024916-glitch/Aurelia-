import type {
  CreateTaskInput,
  DailyCheckinPatch,
  UpdateTaskInput,
} from "@/components/providers/AureliaProvider";
import {
  DAY_END,
  DOING,
  NO,
  SMALL,
  TOMORROW,
  UNDO,
  YES,
  amount,
  atTime,
  best,
  clean,
  clock,
  count,
  dayName,
  describe,
  inOrder,
  isOpen,
  list,
  listing,
  near,
  onDay,
  read,
  shortDay,
  sleepWords,
  upper,
  words,
  type Action,
  type Job,
  type Memory,
  type Target,
  type Turn,
  type Waiting,
  type World,
} from "@/lib/assistant/basics";
import { everyday, simpler } from "@/lib/assistant/everyday";
import { adjust, asksForPlan, bareList, bareSubjects, BUT, event, IS_ACTIVITY, planThings, planWish, SUBJECTS, wholePlan } from "@/lib/assistant/dayplan";
import { lengthIn, think, towards } from "@/lib/assistant/planner";
import { retime, studyTalk } from "@/lib/assistant/study";
import { inDanger } from "@/lib/assistant/safety";
import { DO_CHOICES } from "@/lib/assistant/settings";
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
import type { ParsedNaturalTask } from "@/lib/naturalLanguage";
import type { TaskPriority, TaskRecord } from "@/types/aurelia";

/**
 * The part of the assistant that does things: it reads a plain sentence and says which
 * tasks, habits or settings to change. It runs on the person's own device, with the
 * tasks that are already loaded there, so it answers at once and nothing of it is kept
 * in the support chat. Anything it doesn't recognise returns null and goes to the
 * support assistant on the server.
 */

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
  /^(?:(?:hey|hi|hello|ok(?:ay)?|alright|so|well|now|and|also|then|please|pls|plz|kindly|just|aurelia|assistant|umm?|uhh?|hmm+|yes|yeah|listen|actually|basically|maybe|perhaps|sorry|wait|oh|no(?=,? (?:make|move|change|put|delete|add|mark|undo)\b))\b[\s,!.]*|(?:can|could|would|will) (?:you|u) (?:please |kindly |also |just )*(?:help me (?:to )?)?|i(?:'d| would)? (?:want|need|like) (?:you|u) to |i want (?:that )?(?:you|u) (?=\w)|(?:i (?:think|guess|feel like|believe|suppose)|you know)(?: that)?,? (?=i\b)|my (?:mom|mum|mother|dad|father|sister|brother|teacher|boss|friend|wife|husband|parents) (?:told|asked|wants|reminded) me (?:to|that i (?:should|have to|need to|must)) )/i;
const VERB =
  "add|create|schedule|set|put|insert|enter|make|delete|remove|erase|cancel|clear|move|reschedule|postpone|delay|push|shift|change|rename|mark|tick|check|complete|finish|show|see|know|list|open|start|note|book|plan|remind|log|switch";
const WANT = new RegExp(`^(?:i(?:'d| would) like to|(?:i )?(?:want|need|have|wanna)(?: to)?|let me|let's|help me(?: to)?|we need to) (?=(?:${VERB})\\b)`, "i");
/** How a sentence starts when it asks for an explanation. */
const QUESTION =
  /^(?:how\b|why\b|where\b|who\b|whose\b|can (?:i|we|it)\b|could i\b|may i\b|should i\b|is (?:it|there a way|the|this|my|aurelia)\b|are (?:you|there|my|the)\b|does\b|do (?:you|i need|i have to)\b|did\b|will (?:it|the|my|i)\b|when (?:will|do|does|can|should)\b|what\b|which\b|tell me\b|explain\b)/i;
/** Something is not working: that is for the support assistant. */
const TROUBLE =
  /\b(can'?t|cannot|can not|couldn'?t|won'?t|will not|doesn'?t|does not|do(?:n'?t| not) (?:work|show|open|load|save|sync|ring|appear)|did(?:n'?t| not) (?:work|ring|save|show|open|load|come|get|go off|sound)|isn'?t|not (?:working|able|showing|saving|opening|loading|ringing)|unable|error|bug|broken|crash\w*|glitch\w*|stuck|frozen|keeps?|disappear\w*|vanish\w*|wrong)\b/i;
/** The person's account or the app itself, which this part never touches. */
const ACCOUNT =
  /\b(account|subscription|subscribe|refund|pro (?:plan|version)|aurelia pro|membership|password|log ?in|sign ?in|sign ?up|e-?mail address|my e-?mail|my name|profile|my (?:data|details|age|phone number)|charged?(?: me)?|debited|premium|(?<!ipad |macbook |iphone )pro|(?:my )?money (?:back|again)|(?:give|return|refund) my money|contact details|parent'?s? e-?mail|about me|the app|this app|aurelia|website|support team|to the team$|a person|a human|someone|customer (?:care|service))\b/i;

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
    text = text.replace(POLITE, "").replace(WANT, (all, at: number, whole: string) => (/^(?:finish|complete|check|book|start|change|clear|push)\b/i.test(whole.slice(at + all.length)) ? all : ""));
  }
  return text;
}

// --- Dates and times in words ------------------------------------------------

const ALERTS = { label: "Open reminder settings", href: "/settings?open=alerts" };
const ring = (world: World) =>
  world.remindersOn
    ? " Keep Aurelia open so it can ring."
    : " But your reminders are switched off, so it can't ring yet. You can turn them on in Settings.";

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
function onlyWhen(said: string, world: World): Target | null {
  const text = said.replace(/(\d) ?o'clock\b/gi, "$1");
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
  /^(?:(?:a|an|the|my|one|some|new|another|this|that)\s+)*(?:task|tasks|todo|to-do|to do|event|reminder|alarm|something|thing|things|entry|item|it|this|that|work|plan|day|list|schedule|calendar|planner)?$/i;

export function tidyTitle(title: string): string {
  let text = title.replace(/^["']|["']$/g, "");
  for (let before = ""; before !== text; ) {
    before = text;
    text = text
      .replace(/^[\s,;:.–—-]+|[\s,;:–—-]+$/g, "")
      .replace(/\s+(?:to|in|on|into) (?:my|the) (?:to-?do list|task list|tasks?|list|calendar|schedule|planner|plan|plans|diary|agenda|day)$/i, "")
      // "Some work, I have to submit the file"
      .replace(/^(?:(?:a|one|some|this|the|lots? of|a lot of) )*(?:work|tasks?|things?|something)(?: to do)?[\s,:-]+(?:and |that |because )?(?=(?:i|we)(?:'| )\S)/i, "")
      // What was asked for around it: "... so remind me", "... please plan it".
      .replace(/[\s,]+(?:(?:so|and|then|please|now|can you|could you)[\s,]+)*(?:remind me|plan (?:it|this|that|my day|my schedule|everything)|make (?:me )?(?:a |my )?(?:study )?(?:plan|schedule|timetable)|help me(?: (?:study|prepare|with it|please))?|what should i do)(?: please| now| today)?$/i, "")
      .replace(/[\s,]+(?:and|but|so) (?:i(?:'m| am)|i (?:have|did|do|feel|can|know|will))\b.*$/i, "")
      .replace(/\s+(?:for me|please)$/i, "")
      .replace(/\b(exams?|tests?|birthday|wedding|party|trip|match|interview)\s+(?:is |are )?coming(?: up)?$/i, "$1")
      .replace(/^(?:basically|actually|maybe|perhaps|like|okay|ok|well|please)[\s,]+(?=\S)/i, "")
      .replace(/^(?:that|so|then|and|also|to|for|about|of|is|there(?:'s| is| will be)|it(?:'s| is)|remember to|don'?t forget to)\s+(?=\S)/i, "")
      .replace(/^(?:i|we)(?:'ve| have|'ll| will|'d| would| need| want| should| must| gotta| am| was|'m)?(?: (?:got|have|need|want|like|going|supposed|planning))*(?: to(?= \w))?\s+(?=\S)(?:(?:a|an|the|some)\s+(?=\S))?/i, (all) => (/^(?:i|we)\s+$/i.test(all) ? all : ""))
      .replace(/^(?:a|an|one|some|new|the|my)?\s*(?:new )?(?:task|to-?do|event|reminder|alarm|entry|item)s?\s*(?:called|named|titled|saying|that says|to|for|about|of|that|:|-|,)\s+/i, "")
      .replace(/^(?:a|an)\s+(?=\S)/i, "")
      // "My dentist" is just the dentist. "My friend's house" keeps its owner.
      .replace(/^my\s+(?=\S)(?!\w+'s\b)(?!.*\b(?:is|are|comes?|has|have|wants?|needs?)\b)/i, "")
      .replace(/\s*,?\s*(?:so\s+)?(?:please\s+)?(?:add|put|save|note|write|schedule|set) (?:it|this|that)(?: down| up)?(?: (?:in|on|to|into|as) .*)?$/i, "")
      .replace(/\s+(?:and|on|at|for|to|in|is|are|will be)$/i, "");
  }
  return upper(text.slice(0, 300).trim());
}

/** Splits "gym at 6 and call Mom at 8" but keeps "bread, eggs and milk" together. */
function separate(message: string, world: World): string[] {
  // "I have an exam tomorrow but I need to go to a wedding at 7."
  const halves = message.split(BUT).map((half) => read(half, world));
  const text = halves.length === 2 && halves.every((h) => h.hasTitle) && halves.some((h) => h.startTime || h.hasDate) ? message.replace(BUT, "; I ") : message;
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
    choices: [UNDO, ...(extra.choices ?? []), ...bigDay(task, tasks.length, world)],
    memory: {},
  };
}

/** "Exam" becomes "my exam" in a sentence, but "Maths exam" keeps its name. */
const mine = (title: string) => (title.includes(" ") ? title : `my ${title.toLowerCase()}`);

/** After "maths exam on 9 January" it offers a plan to get ready for it. */
function bigDay(task: CreateTaskInput, many: number, world: World): string[] {
  if (many > 1 || task.title.length > 40 || task.scheduled_date <= addDays(world.today, 1)) return [];
  if (/\b(?:blood|covid|eye|hearing|urine|lab|medical|pregnancy|allergy|stress|sugar|skin)\b/i.test(task.title)) return [];
  if (!/^(?:study|practise|revise|prepare)\b/i.test(task.title) && /\b(?:exams?|test|finals|quiz|viva|olympiad)$/i.test(task.title)) return [`Help me study for ${mine(task.title)}`];
  return /\b(?:interview|presentation|competition)$/i.test(task.title) ? [`Help me prepare for ${mine(task.title)}`] : [];
}

/** Words that show a title is a sentence, and not the name of a task. */
const LOOSE = /\b(?:(?:so|but|and|because|that|then|if|when) (?:i|i'm|we|my)|help me|i (?:have|need|want|am|will)|can you|could you|what (?:do|should) i)\b|\bevery$|(?:\S+\s+){11}\S/i;

const NEEDS_DAY = /^(?:(?:[a-z']+ ){0,2}(?:meeting|appointment|interview|exam|flight|wedding|webinar)|(?:meeting|appointment|interview|call) with .{2,40}|class|lesson|test|match|trip|party|event|call)$/i;

/** The part of a long sentence that names what there is to do. */
function heartOf(title: string): string {
  const parts = title
    .split(/\b(?:(?:so|but|and|because|that|then|if|when) )?(?:i|we)(?:'ve| have|'m| am|'ll| will| need| must| want| should| got)+(?: to)?\b|\b(?:can|could) you\b|\bhelp me\b|[,;]/i)
    .map((part) => tidyTitle(part))
    .filter((part) => words(part).length > 0 && part.split(" ").length <= 9 && !LOOSE.test(part) && !NAMELESS.test(part));
  return parts.at(-1) ?? title;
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
              ...(canHabit
                ? { [habit]: { actions: [{ do: "add-habit", title, perWeek: 7 }], reply: `Done! "${title}" is a daily habit now.` } }
                : {}),
              [single]: {
                actions: [{ do: "add", task: tasks[0] }],
                reply: `Done! "${title}" is planned ${onDay(days[0], world.today)}${atTime(once.startTime, world)}.`,
              },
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
    const task = toTask(part, date);
    // "Tonight" is 7 PM, but when it is 8 PM already it means soon.
    if (date === world.today && task.start_time && !/\d/.test(text) && /\b(?:tonight|this (?:morning|afternoon|evening))\b/i.test(text) && timeToMinutes(task.start_time)! <= world.now) {
      const [length, at] = [getDurationMinutes(task.start_time, task.end_time) ?? 60, Math.ceil((world.now + 10) / 15) * 15];
      const fits = at + 15 <= DAY_END;
      task.start_time = fits ? clock(at) : null;
      task.end_time = fits ? clock(Math.min(DAY_END, at + length)) : null;
    }
    tasks.push(task);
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
      reply: when ? `What should I plan ${onDay(tasks[0].scheduled_date, world.today)}${atTime(first.startTime, world)}?` : reminding ? "What should I remind you about, and when?" : "Sure! What is the task, and when?",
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

  // A meeting without a day or a time is asked for, not put on today.
  if (tasks.length === 1 && undated && !tasks[0].start_time && NEEDS_DAY.test(tasks[0].title)) {
    return {
      reply: `Sure! When is the ${tasks[0].title.replace(/^\p{Lu}(?=\p{Ll})/u, (letter) => letter.toLowerCase())}?`,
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

  // Whole sentences are never saved as a task without asking.
  if (tasks.length === 1 && LOOSE.test(tasks[0].title)) {
    tasks[0] = { ...tasks[0], title: heartOf(tasks[0].title) };
    return {
      unsure: true,
      reply: `Do you mean "${tasks[0].title}" ${onDay(tasks[0].scheduled_date, world.today)}${atTime(tasks[0].start_time, world)}? Shall I add it?`,
      choices: ["Yes, add it", NO],
      memory: { waiting: { for: "yes", actions: [{ do: "add", task: tasks[0] }], reply: `Done! "${tasks[0].title}" is planned ${onDay(tasks[0].scheduled_date, world.today)}${atTime(tasks[0].start_time, world)}.`, no: "Okay, I didn't add anything." } },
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
      // Nobody means a meeting at 3 in the night.
      if (other >= 5 * 60 && other < 23 * 60) choices.push(`Make it ${formatTime(clock(other), world.timeFormat)}`);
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

/** The things in "laundry, call Dad and pay rent". */
function itemsOf(text: string): string[] {
  return text
    .split(/\n+|;|,(?: and| then)? | and then | then | and | & |\s*•\s*/i)
    .map((item) => item.replace(/^(?:and|then|also|to|i (?:need|have|want) to|my)\s+/i, "").replace(/[.!]+$/, "").trim())
    .filter((item) => item && !NAMELESS.test(tidyTitle(item)));
}

/** Adds each thing as its own task on one day. A thing may bring its own day or time. */
function addAll(things: string[], date: string, world: World): Turn {
  const tasks = things.slice(0, 15).map((thing) => {
    const parsed = read(thing, world);
    return toTask(parsed, parsed.hasDate && !parsed.badDate && parsed.scheduledDate >= world.today ? parsed.scheduledDate : date);
  });
  const turn = added(tasks, world);
  const loose = tasks.filter((t) => !t.start_time && t.scheduled_date === date).length;
  return { ...turn, choices: [UNDO, ...(loose ? [date === world.today ? "Plan my day" : date === addDays(world.today, 1) ? "Plan my day for tomorrow" : `Plan my day for ${formatEditorialDate(date)}`] : [])] };
}

/** "I have three things to do today: laundry, call Dad and pay rent" */
function manyThings(text: string, world: World): Turn | null {
  const m =
    text.match(/^((?:.*\b)?(?:things?|tasks?|to-?dos?|to do|plans?|list)\b[^:]*?)\s*(?::| - |, (?=\w+,))\s*(.+)$/i) ??
    text.match(/^((?:(?:today|tomorrow|tonight),? )?i (?:need|have|want|must|'ve got)(?: to)?(?: get)?(?: do| done| finish)?)\s+(.+,.+(?:,| and ).+)$/i);
  if (!m || /\?$/.test(text) || TROUBLE.test(m[1]) || APP_THINGS.test(m[1]) || FOR_SUPPORT.test(m[1])) return null;
  const list = !/(?:to|need|have|want|must|got|do|finish)$/i.test(m[1]);
  // The day may stand at the end: "do laundry, call Dad and pay rent tomorrow".
  const end = m[2].match(/^(.+?),? (today|tomorrow|tonight|(?:on |this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)$/i);
  const things = itemsOf(end ? end[1] : m[2]);
  if (things.length < (list ? 2 : 3) || things.some((thing) => thing.split(" ").length > 9)) return null;
  const when = read(`${m[1]} ${end?.[2] ?? ""}`, world);
  if (when.badDate) return null;
  const date = when.hasDate && when.scheduledDate >= world.today ? when.scheduledDate : world.today;
  return addAll(things, date, world);
}

// --- Lists -------------------------------------------------------------------

function lists(text: string, world: World, memory: Memory): Turn | null {
  text = text.replace(/^where(?:'s| is) (?=(?:my|the) (?:timetable|schedule|plan)\b)/i, "show ").replace(/\btimetable\b/i, "schedule");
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
    // "Am I free tomorrow evening?" is about all of the evening.
    const part = /\d/.test(free[1]) ? null : free[1].match(/\b(morning|afternoon|evening|night|tonight)\b/i);
    if (part) {
      const [from, until] = ({ morning: [0, 720], afternoon: [720, 1020] } as Record<string, number[]>)[part[1].toLowerCase()] ?? [1020, 1440];
      const taken = thatDay.filter((t) => t.start_time && timeToMinutes(t.start_time)! >= from && timeToMinutes(t.start_time)! < until);
      const then = `${dayName(date, world.today).split(",")[0]} ${/night/i.test(part[1]) ? "night" : part[1].toLowerCase()}`.replace("today ", "this ").replace("this night", "tonight");
      return taken.length
        ? { reply: `${taken.length === 1 ? `Almost. You only have "${taken[0].title}"${atTime(taken[0].start_time, world)}` : `Not quite. You have ${count(taken.length, "task")}`} ${then}.`, show: taken.map((t) => t.id), memory: { about: taken.length === 1 ? [taken[0].id] : [] } }
        : { reply: `Yes, nothing is planned ${then}.`, memory: {} };
    }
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
    !/^(?:my|today|tomorrow)\b.*\b(?:is|was|are|at \d)\b/i.test(text) &&
    // "Today I have to do homework" tells, "today's tasks" asks.
    !/^(?:today|tomorrow),? (?:i|i'm|i'll|we)\b/i.test(text);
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

const N = `\\d[\\d,]*(?:\\.\\d+)?(?:\\s*(?:k|thousand)\\b)?|${SMALL.join("|")}|another|an?`;

function care(text: string, world: World): Turn | null {
  const past = "(?:i(?:'ve| have| just|'ve just| have just)? (?:drank|drunk|had|finished)|i drink|add|log|record|drank|had)";
  const water = text.match(new RegExp(`^${past} (?:(${N}) )?(?:more )?(?:(?:(?:big |full )?(?:glass(?:es)?|cups?|bottles?)(?: of)?(?: water)?)|water)(?: today| now| just now)?$`, "i"));
  const poured = text.match(new RegExp(`^(?:drink )?water (${N}) (?:glass(?:es)?|cups?)$|^(${N}) (?:glass(?:es)?|cups?) (?:of )?water(?: today)?$`, "i"));
  if ((water && /water|glass/i.test(text)) || poured) {
    const more = amount((water ?? poured)!.slice(1).find(Boolean)) ?? 1;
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
  // "Swap yoga and the dentist"
  if ((m = text.match(/^(?:swap|switch|exchange) (?:the times? of )?(.+?) (?:and|with) (.+)$/i))) {
    const [a, b] = [m[1], m[2]].map((name) => findTasks(name, world, memory).tasks[0]);
    if (!a || !b || a.id === b.id) return null;
    const as = (task: TaskRecord): UpdateTaskInput => ({ scheduled_date: task.scheduled_date, start_time: normalizeTimeString(task.start_time), end_time: normalizeTimeString(task.end_time) });
    return {
      reply: `Done! I swapped them: "${a.title}" is ${dayName(b.scheduled_date, world.today)}${atTime(b.start_time, world)}, and "${b.title}" is ${dayName(a.scheduled_date, world.today)}${atTime(a.start_time, world)}.`,
      actions: [{ do: "change", id: a.id, patch: as(b) }, { do: "change", id: b.id, patch: as(a) }],
      choices: [UNDO],
      memory: { about: [a.id, b.id] },
    };
  }
  // "Make the dentist 1 hour long", "yoga takes 90 minutes"
  if (
    (m = text.match(/^(?:make|set|change) (.+?) (?:to )?((?:an?|half an|one|two|three|\d+(?:\.5)?)[ -]?(?:hours?|hrs?|minutes?|mins?))(?: (?:and a half )?long)?$/i)) ||
    (m = text.match(/^(.+?) (?:takes?|lasts?|will take|will last|needs|is)(?: about| around)? ((?:an?|half an|one|two|three|\d+(?:\.5)?)[ -]?(?:hours?|hrs?|minutes?|mins?))(?: long)?$/i))
  ) {
    const length = lengthIn(m[2]);
    const { tasks, said } = findTasks(m[1], world, memory);
    if (!length || !tasks.length || !said.length) return null;
    const [task] = tasks;
    const start = timeToMinutes(task.start_time);
    if (start === null) return { reply: `"${task.title}" has no time yet. When does it start?`, memory: { about: [task.id], waiting: { for: "target", ids: [task.id] } } };
    const end = clock(Math.min(DAY_END, start + length.minutes));
    return {
      reply: `Okay, "${task.title}" is from ${formatTime(task.start_time, world.timeFormat)} to ${formatTime(end, world.timeFormat)} now.`,
      actions: [{ do: "change", id: task.id, patch: { end_time: end } }],
      show: [task.id],
      choices: [UNDO],
      memory: { about: [task.id] },
    };
  }
  // "I'll be 30 minutes late for the meeting"
  if (
    (m = text.match(/^i(?:'ll| will|'m| am)(?: be| going to be| gonna be| running)? ?(.*?) ?late (?:for|to) (.+?)(?: by (.+))?$/i))
  ) {
    const by = lengthIn(m[3] ?? m[1] ?? "");
    const { tasks, said } = findTasks(m[2], world, memory);
    if (!tasks.length || !said.length) return null;
    if (by) return work({ kind: "move", to: { minutes: by.minutes } }, [tasks[0]], world);
    return {
      reply: `Shall I move "${tasks[0].title}" a little later?`,
      choices: ["15 minutes later", "30 minutes later", NO],
      memory: { about: [tasks[0].id], waiting: { for: "target", ids: [tasks[0].id] } },
    };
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

const YES_SAID = /^(?:yes|yeah|yep|yup|ya|sure|try again|ok(?:ay)?|do it|go ahead|please do|correct|right|confirm|of course|absolutely|perfect|sounds good|save (?:it|them)|add them)\b[\s,.!]*(?:please|do it|do that|save it|save them|move them|add it|add them|add the next \d+|delete|delete it|delete them|go ahead|do that|sure|thanks?|thank you)?[.!]*$/i;
const NO_SAID = /^(?:no|nope|nah|don'?t|do not|never ?mind|forget (?:it|about it)|cancel|stop|leave it|keep it|keep them|not now|nothing)\b.{0,20}$/i;
const COUNTED = ["first", "second", "third", "fourth", "fifth", "sixth"];

type Open = Extract<Waiting, { for: "yes" }>;
const adjustOne = (said: string, { plan, offer }: Open, world: World) => (plan ? adjust(said, plan, world) : offer ? retime(said, offer, world) : null);

/** Where one change ends and the next one begins: "physics and chemistry | start at 10 | only 2 hours". */
const CHANGES = new RegExp(
  "(\\s*[,;.]\\s+|\\s+(?:and|but|then|also)\\s+" +
    "|\\s+(?=(?:start(?:ing)?|begin|only|just|from|after|before|until|till|at|for|tomorrow|today|in the|on|without|with|make|add)\\b)" +
    // "Only 2 hours physics", "start at 5 maths".
    `|(?<=\\b(?:hours?|hrs?|minutes?|mins?|am|pm|instead|tomorrow|today|dinner|lunch|breakfast|school|college|morning|evening|afternoon|night|at \\d{1,2}(?::\\d\\d)?))\\s+(?=(?:${SUBJECTS})\\b))`,
  "i",
);

const ONE_DAY = /^(?:on |for |do it )?(?:today|tomorrow|(?:next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: instead)?$/i;
const A_TIME = /^(?:(?:start(?:ing)?|begin|only|just) )*(?:(?:at|from|after|before|around) |in the )/i;

const HOW_LONG = /^(?:only |just |for |make it )*(?:\d{1,3}(?:\.5)?|an?|one|two|three|four|half an) ?(?:hours?|hrs?|minutes?|mins?)\b/i;

/**
 * Changes to the plan that waits for a yes. Each part is used, and each has to be about
 * the plan. When one is not, the sentence is something new, or one change in many words.
 */
function adjustAll(text: string, waiting: Open, world: World): Turn | null {
  if (!waiting.plan && !waiting.offer) return null;
  const cut = text.split(CHANGES);
  if (cut.length > 1 && cut.length <= 15 && text.split(" ").length <= 20) {
    const [pieces, joints] = [cut.filter((_, i) => i % 2 === 0).map((p) => p.trim()), cut.filter((_, i) => i % 2 === 1)];
    // "Start at 5 tomorrow": the day comes first, because the time belongs to it.
    const day = pieces.findIndex((p, i) => ONE_DAY.test(p) && !/\b(?:is|to|by|exams?|tests?)$/i.test(pieces[i - 1] ?? ""));
    if (day >= 0 && pieces.some((p) => A_TIME.test(p) || HOW_LONG.test(p))) {
      const [said] = pieces.splice(day, 1);
      joints.splice(Math.max(0, day - 1), 1);
      pieces.unshift(`${said.replace(/ instead$/i, "")} instead`);
      joints.unshift(", ");
    }
    const onlySubjects = (p: string) => words(p).length > 0 && bareSubjects(p);
    const from = (at: number, open: Open): Turn | null => {
      let said = pieces[at];
      for (let end = at; end < pieces.length; said += joints[end] + (pieces[end + 1] ?? ""), end++) {
        if (!at && end === pieces.length - 1) return null;
        // "Physics and chemistry" stays together.
        if (end + 1 < pieces.length && onlySubjects(pieces[end]) && onlySubjects(pieces[end + 1])) continue;
        // "The exam is on Friday at 10" says when the exam is, and not when to study.
        if (/^at\b/i.test(pieces[end + 1] ?? "") && /\b(?:exams?|tests?)\b/i.test(said)) continue;
        const turn = adjustOne(said, open, world);
        const next = turn?.memory.waiting;
        // "It is late, and your exam is tomorrow": an answer to all of it, with nothing left to change.
        if (turn && !next && !turn.actions?.length && pieces.slice(end + 1).every(onlySubjects)) return turn;
        if (!turn || next?.for !== "yes" || !(next.plan || next.offer)) continue;
        const all = end + 1 === pieces.length ? turn : from(end + 1, next);
        if (all) return all;
      }
      return null;
    };
    const all = from(0, waiting);
    if (all) return all;
    if (day >= 0) return null;
  }
  return adjustOne(text, waiting, world);
}

const STUDIES = /^(?:study|studying|revise|revision|homework)\b/i;

type NewTask = Extract<Action, { do: "add" }>["task"];

/** "Tomorrow at 3 with John": the day, the time and the person for new tasks. */
function filled(tasks: NewTask[], said: string, day: string | null, world: World, memory: Memory): Turn | null {
  const text = said.replace(/(\d) ?o'clock\b/gi, "$1");
  const more = tasks.length === 1 ? read(text, world) : null;
  const who = more?.hasTitle && /^(?:with|at|in|about) \p{L}/iu.test(more.title) ? more : null;
  const all = who ? [{ ...tasks[0], title: `${tasks[0].title} ${who.title}`.slice(0, 300) }] : tasks;
  const when = who ? toTarget(who) : (onlyWhen(text, world) ?? bareHour(text, world));
  const to = when && !when.date && when.start ? { ...when, date: day && day > world.today ? day : (timeToMinutes(when.start) ?? 0) > world.now ? world.today : addDays(world.today, 1) } : when;
  if (!to?.date) return null;
  if (to.date < world.today) return { reply: "That day has passed too. Which day should I use?", memory };
  return added(all.map((t) => ({ ...t, scheduled_date: to.date!, ...(to.start ? { start_time: to.start, end_time: to.end ?? clock(Math.min(DAY_END, timeToMinutes(to.start)! + 60)) } : {}) })), world);
}

function answer(text: string, waiting: Waiting, world: World, memory: Memory): Turn | null {
  if (waiting.for === "yes") {
    const changed = adjustAll(text, waiting, world);
    if (changed) return changed;
    const other = Object.entries(waiting.or ?? {}).find(([label]) => label.toLowerCase() === text.toLowerCase());
    if (other) return { ...other[1], choices: [UNDO], memory: {} };
    if (YES_SAID.test(text) || (/^(?:delete|add)(?: (?:it|them|that|the next \d+))?$/i.test(text))) return { reply: waiting.reply, actions: waiting.actions, choices: [UNDO], memory: {} };
    // "No, tomorrow" is another day, and not a no.
    const instead = /^no\b[\s,.]*(?:(?:i (?:said|mean|meant)|it(?:'s| is)|for|on|at)\b\s*)*(?:today|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d)/i.test(text);
    if (NO_SAID.test(text) && !instead) return { reply: waiting.no, memory: { about: memory.about } };
    // "Shall I add Meeting for today?" "Tomorrow at 3 with Rahul." Phones often cut a sentence there.
    const [one] = waiting.actions;
    if (one?.do !== "add" || waiting.actions.length > 1 || waiting.plan || waiting.offer) return null;
    const rest = text.replace(/^(?:(?:yes|yeah|no|ok(?:ay)?|sorry|actually|and|but|for|make it|it(?:'s| is| will be)|i (?:said|mean|meant))\b[\s,.]*)+/i, "");
    return rest ? filled([one.task], rest, one.task.scheduled_date, world, memory) : null;
  }
  if (NO_SAID.test(text)) return { reply: waiting.for === "things" && waiting.soft ? "Okay. I'm here when you need me." : "Okay, I changed nothing.", memory: { about: memory.about } };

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
  if (waiting.for === "day") return filled(waiting.tasks, text, null, world, memory);
  if (waiting.for === "things") {
    if (YES_SAID.test(text)) return { reply: waiting.soft ? `Great! What do you want to do ${dayName(waiting.date, world.today).split(",")[0]}? Tell me all of it in one go.` : "Great! What is it? Tell me all of it in one go.", memory: { waiting } };
    // Asked in passing: only what is clearly something to do counts as the answer.
    if (waiting.soft && (new RegExp(`^(?:${VERB})\\b`, "i").test(text) || !itemsOf(text).every((thing) => DOING_FIRST.test(thing) || IS_ACTIVITY.test(thing) || bareSubjects(thing) || STUDIES.test(thing)))) return null;
    // A question or another order is not something to do.
    if (QUESTION.test(text) || /^(?:delete|remove|move|show|undo|cancel|reschedule|mark|rename|open|list|tick)\b/i.test(text)) return null;
    // Said in one go, it becomes a day with times. A single thing is just written down.
    const plan = planWish(text, world) ?? planThings(text, waiting.date, world);
    if (plan) return plan;
    const things = itemsOf(text);
    if (waiting.soft && things.length === 1) return add(read(text, world).hasDate ? text : `${text} on ${waiting.date}`, world, false);
    return things.length ? addAll(things, waiting.date, world) : null;
  }
  if (waiting.for === "event-day") {
    const to = onlyWhen(text.replace(/^(?:it(?:'s| is)|on|by|we (?:go|leave)|i (?:go|leave))\s+(?:on )?/i, ""), world);
    return to?.date ? event(waiting.name, to.date, world) : null;
  }
  if (waiting.for === "goal-day") {
    const to = onlyWhen(text.replace(/^(?:it(?:'s| is)|on|by|the exam is)\s+(?:on )?/i, ""), world);
    return to?.date ? towards(waiting.doing, waiting.name, to.date, false, world) : null;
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

/** "Do I have any meetings?", "what exams do I have this week?" */
function kindOf(text: string, world: World): Turn | null {
  const m = text.match(
    /^(?:do i have|have i got|is there|are there|any|what|which|show(?: me)?|list|when(?:'s| is))(?: any| some| an?| my| the| all| other| more| upcoming| next)* (meeting|exam|class|appointment|call|interview|test|flight|birthday|match|lesson|deadline)(?:s|es)?(?: do i have| are there| i have| coming up| coming| soon| planned| left| scheduled| there)*(?: (.+))?$/i
  );
  if (!m || (/^(?:what|which)$/i.test(text.split(" ")[0]) && !/\b(?:i|my|there|coming|planned|left)\b/i.test(text))) return null;
  const word = m[1].toLowerCase();
  const many = /(?:s|ss|ch)$/.test(word) ? `${word}es` : `${word}s`;
  const week = /^(?:this |next )?week$/i.test(m[2] ?? "");
  const to = m[2] && !week ? onlyWhen(m[2], world) : null;
  if (m[2] && !week && !to?.date) return null;
  const last = week ? addDays(world.today, 7) : null;
  const some = world.tasks
    .filter((t) => isOpen(t) && t.scheduled_date >= world.today && (!to?.date || t.scheduled_date === to.date) && (!last || t.scheduled_date <= last) && words(t.title).some((w) => near(w, word)))
    .sort(inOrder(world));
  const when = to?.date ? ` ${onDay(to.date, world.today)}` : week ? ` ${m[2].toLowerCase()}` : "";
  if (!some.length) return { reply: `No, there is no ${word} in your plan${when}.`, choices: [`Add a ${word}`, "What do I have today?"].map((c) => c.replace(/ a (?=[aeiou])/, " an ")), memory: {} };
  return some.length === 1 || /^when/i.test(text)
    ? { reply: `You have one ${word}${when || " coming up"}: "${some[0].title}", ${dayName(some[0].scheduled_date, world.today)}${atTime(some[0].start_time, world)}.`, show: [some[0].id], memory: { about: [some[0].id] } }
    : listing(some, world, `You have ${count(some.length, word, many)}${when || " coming up"}.`, true);
}

/** "What am I doing tomorrow?", "what's left for today?": any question about one of the person's days. */
function dayAsked(text: string, world: World, memory: Memory): Turn | null {
  if (!/^(?:what|which|do|have|is|are|tell|show|anything)\b/i.test(text) || !/\b(?:i|me|my|there|left|planned|happening|doing|busy|coming|anything)\b/i.test(text)) return null;
  if (TROUBLE.test(text) || ACCOUNT.test(text) || APP_THINGS.test(text.replace(/\b(?:tasks?|to-?dos?)\b/gi, "")) || /\b(?:should|could|weather|wear|eat|cook)\b/i.test(text)) return null;
  const when = read(text, world);
  return when.hasDate && !when.badDate && !when.startTime && when.scheduledDate >= world.today ? lists(`what do I have on ${when.scheduledDate}`, world, memory) : null;
}

// --- Several wishes, and second thoughts -------------------------------------

const ORDER = "add|create|schedule|remind|move|reschedule|postpone|delete|remove|cancel|mark|finish|complete|rename|open|start|change|put|set|tick|show|tell|what|swap|undo";

/** Things people tell about their day: "... and I drank 2 glasses of water". */
const TOLD = "i(?:'ve| have)? (?:just |already |also )?(?:drank|drunk|had|slept|walked|finished|completed|did|done|ran|exercised|worked out)";
const PARTS = new RegExp(
  `(?:\\s*[,;.]\\s*|\\s+)(?:(?:and|then|also|after that|plus)\\s+)+(?=(?:please )?(?:${ORDER}|${TOLD})\\b)|\\s*[;.]\\s+(?=(?:${ORDER}|${TOLD})\\b)`,
  "i"
);

/** "Move the dentist to Monday and delete the team meeting": each part is done. */
function several(text: string, world: World, memory: Memory): Turn | null {
  const parts = text.split(PARTS).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2 || parts.length > 5) return null;
  const clear = new RegExp(`^(?:${ORDER}|i)\\b`, "i").test(parts[0]);
  if (!clear && !parts.slice(1).every((part) => new RegExp(`^${TOLD}\\b`, "i").test(part))) return null;
  const turns: Turn[] = [];
  let about = memory.about;
  for (const [i, part] of parts.entries()) {
    const turn = readCommand(part, { about }, world);
    const last = i === parts.length - 1;
    if (!turn || !(turn.actions?.length || turn.memory.waiting?.for === "yes" || (last && turn.memory.listed))) return null;
    turns.push(turn);
    about = turn.memory.about ?? about;
  }
  // "Delete it?" has to be answered first, so it comes last and there can be only one.
  const open = turns.filter((turn) => turn.memory.waiting);
  if (open.length > 1 || open.length === turns.length) return null;
  const inTurn = [...turns.filter((turn) => !turn.memory.waiting), ...open];
  // Water, sleep and steps are one record, so they are saved together.
  const day = turns.flatMap((turn) => turn.actions ?? []).filter((a) => a.do === "checkin");
  const actions: Action[] = [
    ...turns.flatMap((turn) => turn.actions ?? []).filter((a) => a.do !== "checkin"),
    ...(day.length ? [{ do: "checkin" as const, patch: Object.assign({}, ...day.map((a) => a.patch)) }] : []),
  ];
  return {
    reply: inTurn.map((turn, i) => (i ? turn.reply.replace(/^(?:Done!|Okay,)\s*(.)/, (_, letter: string) => letter.toUpperCase()) : turn.reply)).join("\n"),
    actions,
    show: turns.flatMap((turn) => turn.show ?? []),
    choices: open.length ? open[0].choices : actions.some((a) => a.do !== "open" && a.do !== "focus") ? [UNDO] : [],
    memory: { about, listed: turns.at(-1)!.memory.listed, waiting: open[0]?.memory.waiting },
  };
}

const SECOND =
  /^(.{4,}?)[\s,.]+(?:(?:oh|no|wait|sorry|actually|i mean|i meant|make that|or rather|scratch that|correction)\b[\s,.]*)+(?:make (?:it|that) |it'?s )?(.+)$/i;

/** "Gym tomorrow at 6, no wait, at 7" and "no, I meant Friday". */
function corrected(text: string, world: World, memory: Memory): Turn | null {
  const m = text.match(SECOND);
  const to = m && onlyWhen(m[2], world);
  if (m && to) {
    const head = m[1].replace(/[\s,.]+$/, "");
    const moving = head.match(/^((?:move|reschedule|postpone|push|shift|change)\b.+?) (?:to|until|till) .+$/i);
    if (moving) return readCommand(`${moving[1]} to ${m[2]}`, memory, world);
    const turn = readCommand(head, memory, world);
    const [action] = turn?.actions ?? [];
    if (turn?.actions?.length === 1 && action.do === "add") {
      const start = to.start ?? action.task.start_time ?? null;
      const length = getDurationMinutes(action.task.start_time, action.task.end_time) ?? 60;
      return added([{ ...action.task, scheduled_date: to.date ?? action.task.scheduled_date, start_time: start, end_time: to.end ?? (start ? clock(Math.min(DAY_END, timeToMinutes(start)! + length)) : null) }], world);
    }
  }
  if (!memory.about?.length) return null;
  const after =
    text.match(/^(?:no[,.]? )?(?:sorry[,.]? )?(?:i (?:meant|mean|said)|it(?:'s| is| should be| was)|that(?:'s| should be)|make (?:it|that))\s+(.+?)(?:,? (?:not|instead of) .+)?$/i) ??
    text.match(/^(?:no[,.]? )?not .+?,? (?:but |it'?s )?(.+)$/i) ??
    text.match(/^no[,.]? (.+?)(?:,? not .+)?$/i);
  const chain = text.match(/^(?:(?:no|oh|wait|sorry|actually|hold on|i (?:mean|meant|said)|it (?:should|has to|must|will|needs to) be|should be|not that|rather|make (?:it|that)|it(?:'s| is))\b[\s,.]*)+(.+)$/i);
  const target = (after && onlyWhen(after[1], world)) || (chain && onlyWhen(chain[1], world));
  return target ? doJob("it", { kind: "move", to: target }, world, memory, true) : null;
}

/** "Is the dentist on Friday?" */
function isItThen(text: string, world: World, memory: Memory): Turn | null {
  const m = text.match(/^(?:is|isn'?t|are) (?:my |the |our )?(.+?) ((?:on|at|today|tomorrow|tonight|this|next)\b.*?)\??$/i);
  const to = m && onlyWhen(m[2], world);
  if (!m || !to) return null;
  const { tasks, said } = findTasks(m[1], world, memory);
  if (!tasks.length || !said.length) return null;
  const right = tasks.find((t) => (!to.date || t.scheduled_date === to.date) && (!to.start || normalizeTimeString(t.start_time) === to.start));
  const task = right ?? tasks[0];
  return { reply: `${right ? "Yes" : "No"}, ${describe(task, world).replace(" (", " is ").replace(/\)$/, "")}.`, show: [task.id], memory: { about: [task.id] } };
}

// --- Reading a message -------------------------------------------------------

/**
 * @param strict The support assistant is waiting for details, so only a sentence that
 *   can't be anything else counts as a command.
 */
export function readCommand(message: string, memory: Memory, world: World, strict = false): Turn | null {
  if (inDanger(message)) return null;
  // "I got a dentist appointment on Tuesday" is a plan, "I got the groceries" is news.
  const said = clean(message).replace(/^i(?:'ve)? got (?=an? .*\b(?:on|at|tomorrow|tonight|next|this)\b)/i, "I have ");
  const bare = said.replace(/[.!?]+$/, "");
  const text = simpler(plainly(said));

  // A new command or question may come instead of the answer that was asked for.
  const fresh = QUESTION.test(text) || asksForPlan(text) || new RegExp(`^(?:${VERB})\\b`, "i").test(text);
  // "Add it again?" "Undo that" closes the question. It is never the name of a task.
  if (memory.waiting && !(memory.waiting.for === "things" && memory.waiting.soft) && /^(?:undo|revert)(?: (?:that|it|this|please))*$/i.test(bare)) {
    return answer("no", memory.waiting, world, memory);
  }
  if (memory.waiting) {
    const reply = answer(bare, memory.waiting, world, memory) ?? (text !== bare ? answer(text, memory.waiting, world, memory) : null);
    // "Add milk" is a new command. "Book flights" may be the name it asked for.
    const command = memory.waiting.for === "title" && fresh ? readCommand(message, { ...memory, waiting: undefined }, world, true) : null;
    if (command) return command;
    if (reply && !(memory.waiting.for === "title" && QUESTION.test(text))) return reply;
  }

  if (/^(?:undo|revert|go back)(?: (?:that|it|this|the last one|last change|please))*$|^(?:take|put) (?:that|it) back$|^no,? undo\b.*$|^(?:no,? )?(?:that'?s|that is|this is|it'?s) (?:wrong|not right|not correct|incorrect|not what i (?:said|meant|asked|wanted))$/i.test(text)) {
    return memory.undo?.length
      ? { reply: `Okay, I took that back.${/\b(?:wrong|right|what)\b/i.test(text) ? " What should it be?" : ""}`, actions: memory.undo, memory: {} }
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
  // "Plan my schedule for today, I'm preparing for an exam" must never become a task itself.
  const plan = (strict ? null : (studyTalk(text, world) ?? everyday(text, world))) ?? planWish(text, world, strict) ?? (strict ? null : (wholePlan(text, world) ?? bareList(text, world)));
  if (plan) return plan;
  if (!strict) {
    const found = several(text, world, memory) ?? corrected(text, world, memory) ?? think(text, world, tidyTitle) ?? isItThen(text, world, memory) ?? manyThings(text, world);
    if (found) return found;
  }
  const asked = text.replace(/\?+$/, "");
  const query = (strict ? null : kindOf(asked, world)) ?? lists(asked, world, memory);
  if (query) return query;
  if (QUESTION.test(text)) return strict ? null : dayAsked(asked, world, memory);
  const asking = /\?\s*$/.test(said);
  const command = text.replace(/\?+$/, "");

  if (!strict && !asking && memory.about?.length) {
    const to = onlyWhen(command, world);
    const step = shift(` ${command}`, false);
    const go = to ?? (step && !step.rest ? step.to : null);
    if (go) return doJob("it", { kind: "move", to: go }, world, memory, true);
    // "Tomorrow at 3 with Rahul", right after "I have a meeting"
    const both = command.match(/^(.+?),? (with (?!\d)\p{L}.{1,60})$/iu);
    const then = both && memory.about.length === 1 ? onlyWhen(both[1].replace(/^(?:and |it(?:'s| is) )+/i, ""), world) : null;
    const last = then && world.tasks.find((t) => t.id === memory.about![0] && isOpen(t));
    if (last && !/\bwith\b/i.test(last.title)) {
      const moved = doJob("it", { kind: "move", to: then }, world, memory, true);
      const title = `${last.title} ${both![2]}`.slice(0, 300);
      const named = doJob("it", { kind: "rename", title }, world, memory, true);
      if (moved?.actions?.length && named?.actions?.length && !moved.memory.waiting) {
        return { ...moved, reply: moved.reply.replace(`"${last.title}"`, `"${title}"`), speech: undefined, actions: [...moved.actions, ...named.actions] };
      }
    }
  }
  // Only a day: what is planned then?
  if (!strict && !memory.waiting && onlyWhen(command, world)?.date && !onlyWhen(command, world)?.start) return lists(`what do I have ${command}`, world, memory);

  // "Change the time to 7", "no, it's a meeting"
  if (!strict && !asking && memory.about?.length === 1) {
    const other = command.match(/^(?:change|set|move|shift|update|correct|fix) (?:the |its )?(?:time|day|date|timing) (?:to|for|as|at) (.+)$/i);
    if (other) return readCommand(`move it to ${other[1]}`, memory, world);
    const named = command.match(/^(?:(?:no|sorry|wait|actually|not that)[\s,]+)*(?:it(?:'s| is| was)|i (?:mean|meant|said)) (?:an? |the )?((?:[a-z]+ )?(?:meeting|call|class|exam|test|appointment|lesson|interview|party|dinner|lunch|breakfast|match|game|session|webinar|workshop|training|trip|flight))$/i);
    if (named) return doJob("it", { kind: "rename", title: upper(named[1]) }, world, memory, true);
  }

  // "It's with Rahul", right after "I have a meeting tomorrow at 3"
  const detail = strict || asking || memory.about?.length !== 1 || TROUBLE.test(command) || ACCOUNT.test(command) ? null : command.match(/^(?:and )?(?:(?:it|that)(?:'s| is| will be) )?((?:with|at|in|about) (?!\d)\p{L}.{1,60})$/iu);
  const task = detail && world.tasks.find((t) => t.id === memory.about![0] && isOpen(t));
  if (task && !new RegExp(`\\b${detail[1].split(" ")[0]}\\b`, "i").test(task.title)) return doJob("it", { kind: "rename", title: `${task.title} ${detail[1]}`.slice(0, 300) }, world, memory, true);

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
    /^(?:add|create|schedule|insert|enter|include|new|jot down|note(?: down)?|write down|save|put(?: down)?|set(?: up)?|(?:make|book|plan)(?= (?:(?:a|an|my|the|one|new|another|me)\s+)*(?:task|to-?do|event|reminder|meeting|appointment|call|session|slot|class|dinner|lunch|breakfast|date|visit|movie|walk|game|match|interview|party|trip|picnic|plan for)\b))\b[\s,:-]*(.*)$/i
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
  if (soon && real && !talk.test(title.replace(/\b(?:is|are) (?=(?:due|on|[a-z]{2,}ing)\b)/i, "")) && title.split(" ").length <= 14) return add(command, world, false);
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
          or: {
            "Add it tomorrow": {
              actions: [{ do: "add", task: { ...task, scheduled_date: addDays(world.today, 1) } }],
              reply: `Done! "${title}" is planned for tomorrow.`,
            },
          },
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
