import { best, count, dayName, inOrder, isOpen, list, onDay, read, shortDay, upper, words, type Action, type Turn, type World } from "@/lib/assistant/basics";
import { ACTIVITY, asksForPlan, days, EMPTY, EXAM, examName, HAS_EXAM, hoursIn, MEDICAL, onlyTime, propose, STUDY, subjectsIn, tidy } from "@/lib/assistant/dayplan";
import { lengthIn, newTask, starts } from "@/lib/assistant/planner";
import { offer, spreadOut, type Offer } from "@/lib/assistant/spread";
import { addDays, daysBetween } from "@/lib/date";
import type { TaskRecord } from "@/types/aurelia";

/**
 * Talking about exams and learning: when the exam is, that it moved or is over,
 * chapters to finish before a day, a whole week of study, and no wish to start.
 */

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const SESSION = /^(?:study|practi[sc]e|revise|prepare|quick review|look at|help)\b/i;
const at = (key: string, world: World) => `${daysBetween(world.today, key) > 1 ? "on " : ""}${dayName(key, world.today)}`;

/** The exams that are still to come, or the one that is named. */
function examsIn(text: string, world: World): TaskRecord[] {
  const all = world.tasks
    .filter((t) => isOpen(t) && t.scheduled_date >= world.today && HAS_EXAM.test(t.title) && !MEDICAL.test(t.title) && !SESSION.test(t.title))
    .sort(inOrder(world));
  const subjects = subjectsIn(text).map((s) => s.toLowerCase());
  return subjects.length ? all.filter((t) => subjects.some((s) => t.title.toLowerCase().includes(s))) : all;
}

const ASKS_WHEN = new RegExp(
  `^(?:(?:when|what day|which day|what date|which date|what time)\\b|how (?:many days|much time|long)\\b(?!.*\\b(?:should|study|studying|prepare|do i need)\\b)|(?:do|have) i (?:have|got)\\b|is there\\b|are there\\b|any\\b).*\\b(?:${EXAM})\\b`,
  "i"
);
const MOVED = new RegExp(`^(?:(?:my|the|our) )?(?:[a-z]+ ){0,3}?(?:${EXAM})\\b.*\\b(?:postponed|moved|shifted|delayed|rescheduled|preponed|pushed|changed)\\b`, "i");
const GONE = new RegExp(`^(?:(?:my|the|our|all) )*(?:[a-z]+ ){0,3}?(?:${EXAM})(?: (?:is|are|was|were|got|has been|have been|has|have))?(?: (?:now|finally|all|just))* (over|cancell?ed|finished|done|called off|completed|ended)$`, "i");

function examTalk(text: string, world: World): Turn | null {
  if (!HAS_EXAM.test(text) || MEDICAL.test(text) || text.split(" ").length > 14) return null;
  const found = examsIn(text, world);
  const name = upper(examName(text) || "exam");

  if (ASKS_WHEN.test(text)) {
    if (!found.length) {
      return {
        reply: "I can't find an exam in your plan. Which day is it? Then I write it down and plan the study time before it.",
        choices: ["This Friday", "In 2 weeks"],
        memory: { waiting: { for: "goal-day", doing: "Study", name: name.replace(/s$/, "") } },
      };
    }
    const left = daysBetween(world.today, found[0].scheduled_date);
    return {
      reply:
        found.length === 1
          ? `"${found[0].title}" is ${at(found[0].scheduled_date, world)}${left > 1 ? `. That is ${count(left, "day")} from now` : ""}.`
          : `You have ${found.length} exams: ${list(found.slice(0, 6).map((t) => `"${t.title}" ${at(t.scheduled_date, world)}`))}.`,
      choices: ["Help me study for my exam"],
      memory: { about: found.map((t) => t.id) },
    };
  }

  const gone = text.match(GONE);
  if (gone) {
    const cancelled = /cancel|called off/i.test(gone[1]);
    const [exam] = found;
    const sessions = exam ? world.tasks.filter((t) => isOpen(t) && t.scheduled_date >= world.today && t.scheduled_date <= exam.scheduled_date && SESSION.test(t.title) && best(words(exam.title), [t]).length > 0) : [];
    const start = cancelled ? "Then you have some time back." : "Well done, that is behind you! Take a break, you have earned it.";
    if (!exam || found.length > 1) return { reply: start, choices: ["What do I have today?", "What's next?"], memory: {} };
    const all = [exam, ...sessions];
    return {
      reply: `${start} Shall I delete "${exam.title}"${sessions.length ? ` and the ${count(sessions.length, "study session")} for it` : ""} from your plan?`,
      show: all.map((t) => t.id),
      choices: ["Yes, delete it", "No, leave it"],
      memory: {
        waiting: {
          for: "yes",
          actions: all.map((t): Action => ({ do: "delete", id: t.id })),
          reply: `Done! "${exam.title}" is no longer in your plan.`,
          no: "Okay, I left your plan as it is.",
        },
      },
    };
  }

  if (MOVED.test(text)) {
    const when = days(text, world);
    const day = when?.day ?? when?.examDay;
    if (found.length > 1) return null;
    if (!day) {
      return found.length
        ? { reply: `Which day is "${found[0].title}" now?`, memory: { waiting: { for: "target", ids: [found[0].id] } } }
        : { reply: `Which day is it now? Then I write it down and plan the study time before it.`, memory: { waiting: { for: "goal-day", doing: "Study", name } } };
    }
    return {
      reply: `Done! "${found[0]?.title ?? name}" is planned ${onDay(day, world.today)}.`,
      actions: found.length
        ? [{ do: "change", id: found[0].id, patch: { scheduled_date: day } }]
        : [{ do: "add", task: { ...newTask(name, day, null, 60, world), category: "Study", color_label: "cobalt", priority: "high" } }],
      choices: ["Undo", "Help me study for my exam"],
      memory: {},
    };
  }
  return null;
}

const PARTS = new RegExp(`\\b(\\d{1,2}|${NUMBERS.slice(2).join("|")}) (?:more |full |big |long )?(chapter|unit|lesson|topic|module|assignment|project|essay|report|worksheet|lecture)s\\b`, "i");

/** "5 chapters of physics before Friday" becomes one chapter after the other. */
function chapters(text: string, world: World): Turn | null {
  const m = text.match(PARTS);
  if (!m || /^(?:add|remind|delete|move|how|what|when|why)\b/i.test(text)) return null;
  const many = Number(m[1]) || NUMBERS.indexOf(m[1].toLowerCase());
  const when = days(text, world);
  const exam = when?.examDay ?? null;
  const day = exam ?? when?.day ?? (/\bthis week\b/i.test(text) ? addDays(world.today, 7) : /\bthis month\b/i.test(text) ? addDays(world.today, 30) : null);
  if (many < 2 || many > 20 || !day) return null;
  const left = daysBetween(world.today, day);
  if (left < 2) return null;
  // "On Friday" is a day to work on, unless something has to be ready by then.
  if (!exam && !/\b(?:before|by|until|till|within|in \d|this (?:week|month)|to go|left|due|submit)\b/i.test(text)) return null;
  const [subject] = subjectsIn(text);
  const what = m[2].toLowerCase();
  const titles = Array.from({ length: many }, (_, i) => `${subject ? `${upper(subject)}: ` : ""}${subject ? what : upper(what)} ${i + 1} of ${many}`);
  const first = starts(world.today, 60, 17 * 60, world).length ? 0 : 1;
  const rows = spreadOut(titles, first, left - 1, 60, 17 * 60, world);
  if (!rows.length) return null;
  const known = exam && world.tasks.some((t) => isOpen(t) && t.scheduled_date === exam && HAS_EXAM.test(t.title));
  const name = upper(examName(text) || (subject ? `${subject} exam` : "exam"));
  return offer(
    {
      lead: `Here are your ${many} ${what}s, one after the other, ${exam ? "before your exam" : `ready before ${shortDay(day, world.today)}`}:`,
      done: `Done! ${count(rows.length, what)}${exam && !known ? " and your exam" : ""} are in your plan. You can do it!`,
      rows,
      length: 60,
      study: true,
      tail: [
        rows.length < many ? `There is only room for ${rows.length} of them.` : "",
        exam && !known ? `I also write down "${name}" ${onDay(exam, world.today)}.` : "",
      ].filter(Boolean).join(" "),
      extra: exam && !known ? [{ ...newTask(name, exam, null, 60, world), category: "Study", color_label: "cobalt", priority: "high" }] : [],
    },
    world
  );
}

const LAZY =
  /\b(?:lazy|no mood|not in (?:the|a) mood|no motivation|not motivated|unmotivated|procrastinat\w*|distracted|bored of|tired of|hate)\b|\b(?:do ?n'?t|do not) (?:feel like|want to)\b|\b(?:can ?n?o?'?t|cannot) (?:focus|concentrate|start|get started|sit down)\b/i;

/** No wish to begin: one small step is easier than a whole plan. */
function lazy(text: string, world: World): Turn | null {
  if (!LAZY.test(text) || !/\b(?:stud(?:y|ying|ies)|homework|exams?|revis\w+|books?)\b/i.test(text) || asksForPlan(text) || /\b(?:app|aurelia)\b/i.test(text)) return null;
  const turn = propose({ ...EMPTY, date: world.today, subjects: subjectsIn(text), many: 1, length: 30 }, world);
  if (turn.memory.waiting?.for !== "yes") return turn;
  const start = "That happens to everyone. Start with one small step, the rest gets easier.";
  return { ...turn, reply: `${start}\n${turn.reply.replace(/ Is it for an exam\?.*$/, "")}`, speech: `${start} ${(turn.speech ?? "").replace(/ Is it for an exam\?.*$/, "")}` };
}

/** "Plan my studies for the whole week": one hour a day, the subjects in turn. */
function week(text: string, world: World): Turn | null {
  if (!STUDY.test(text) || !/\bweek\b|^(?:make|help|let) me (?:to )?study\b.*\b(?:daily|every ?day|each day|(?:per|a) day)$/i.test(text) || !(asksForPlan(text) || /^(?:make|help|let) me\b/i.test(text) || /^(?:please )?(?:plan|schedule|organi[sz]e|arrange) /i.test(text))) return null;
  const when = days(text, world);
  if (!when || when.examDay) return null;
  const next = /\bnext week\b/i.test(text) && when.day ? daysBetween(world.today, when.day) : 0;
  const first = next || starts(world.today, 60, 17 * 60, world).length ? next : 1;
  const subjects = subjectsIn(text);
  const { from } = hoursIn(when.rest, addDays(world.today, 1), world);
  const length = lengthIn(text)?.minutes ?? 60;
  const titles = Array.from({ length: 7 }, (_, i) => (subjects.length ? `Study ${subjects[i % subjects.length]}` : "Study"));
  const rows = spreadOut(titles, first, first + 6, length, from ?? 17 * 60, world);
  if (!rows.length) return null;
  return offer(
    {
      lead: `Here is your study week, {each} a day${subjects.length > 1 ? ", with your subjects in turn" : ""}:`,
      done: `Done! ${count(rows.length, "study session")} are in your plan. You can do it!`,
      rows,
      length,
      study: true,
      same: subjects.length < 2,
      tail: subjects.length ? "" : "Tell me your subjects, and I take them in turn.",
    },
    world
  );
}

/** Something that is learned bit by bit. */
const GROWS = new RegExp(
  `^(?:(?:i(?:'d| would)? (?:really )?(?:want|need|like|love|wish|hope|have)(?: to)?|i(?:'m| am) (?:trying|going) to|help me(?: to)?|my goal is(?: to)?) |(?=learn ))(?:(?:learn|practi[sc]e|improve|get better at|become better at|be better at) (?!how\\b|about|more\\b|it\\b|this|that|to\\b)(?:my |the |some |playing |speaking )*([a-z][a-z' -]{1,30}?)(?: skills?)?|(?:start|begin|get into) (?:going to (?:the )?|doing |to do |to go to (?:the )?|learning |practi[sc]ing )(?:my |the )?([a-z][a-z' -]{1,30}?)|(?:start|begin|get into) ((?:run|jogg|walk|swimm|cycl|read|exercis|meditat|danc|paint|draw|sing|cook|writ|cod)ing)|((?:lose|reduce) (?:some |my )?(?:weight|fat|belly)|(?:get|become|be|stay) (?:fit|fitter|healthy|healthier|in shape|strong|stronger|active)))(?: (?:daily|every day|regularly))?$`,
  "i"
);

/** "Learn guitar" is not one task. It becomes half an hour a day for a week. */
function bitByBit(text: string, world: World): Turn | null {
  const m = text.match(GROWS);
  if (!m || HAS_EXAM.test(text)) return null;
  const parsed = read(text, world);
  if (parsed.hasDate || parsed.startTime) return null;
  const what = (m[1] ?? m[2] ?? m[3] ?? "").trim();
  const fit = Boolean(m[4]);
  const subject = subjectsIn(what)[0];
  const known = subject && subject.toLowerCase() === what.toLowerCase() ? subject : what;
  const title = fit ? "Walk or exercise" : m[3] || (m[2] && new RegExp(`^(?:${ACTIVITY})$`, "i").test(what)) ? upper(what) : `Practise ${known}`;
  const first = starts(world.today, 30, 18 * 60, world).length ? 0 : 1;
  const rows = spreadOut(Array.from({ length: 7 }, () => title), first, first + 6, 30, 18 * 60, world);
  if (!rows.length) return null;
  return offer(
    {
      lead: `${fit ? "Moving a little every day feels good." : "Good idea! A little every day works best."} Here is "${title}", {each} a day for the next ${count(rows.length, "day")}:`,
      done: `Done! ${count(rows.length, "day")} of "${title}" are in your plan. You can do it!`,
      rows,
      length: 30,
      study: false,
      same: true,
    },
    world
  );
}

/** What the person means, when it is about exams or learning. Null for everything else. */
export function studyTalk(message: string, world: World): Turn | null {
  const text = tidy(message);
  return examTalk(text, world) ?? chapters(text, world) ?? lazy(text, world) ?? week(text, world) ?? bitByBit(text, world);
}

/** "In the morning", "at 7 instead" or "45 minutes", said about a plan over several days. */
export function retime(message: string, plan: Offer, world: World): Turn | null {
  const text = tidy(message).toLowerCase().replace(/[.!]+$/, "").replace(/^(?:(?:no|yes|yeah|ok|okay|but|and|please|can you|could you|i want|i mean|make|do|put|let'?s|instead)\b[\s,]*)+/, "");
  if (!text || text.split(" ").length > 8 || asksForPlan(text) || !plan.rows.length) return null;
  const subjects = subjectsIn(text);
  if (plan.study && subjects.length && plan.rows.every((r) => /^Study\b(?!.*exam)/.test(r.title)) && !text.replace(new RegExp(subjects.join("|"), "gi"), "").replace(/\b(?:and|also|my|subjects?|are|is|it'?s|with|study|for|only|just)\b|[,&]/g, "").trim()) {
    return offer(
      {
        ...plan,
        lead: `Here is your study week, {each} a day${subjects.length > 1 ? ", with your subjects in turn" : ""}:`,
        rows: plan.rows.map((r, i) => ({ ...r, title: `Study ${subjects[i % subjects.length]}` })),
        same: false,
        tail: "",
      },
      world
    );
  }
  const usual = plan.rows.at(-1)!.at;
  const minutes = lengthIn(text)?.minutes ?? null;
  const step = /\blater\b/.test(text) ? 1 : /\bearlier\b/.test(text) ? -1 : 0;
  const tomorrow = addDays(world.today, 1);
  const said = text.replace(/^(\d{1,2}(?::\d\d)?(?: ?[ap]m)?)( instead)?$/, "at $1").replace(/^(?:them |it )?(?:every )?(?:in the )?(morning|evening|afternoon|night)s?\b/, "in the $1");
  let wish = step ? usual + step * (minutes ?? 60) : hoursIn(said, tomorrow, world).from;
  // "At 7 instead" of 6 in the evening is 7 in the evening.
  if (!step && wish !== null && wish < 720 && usual >= 720 && /^at \d/.test(said) && !/\bam\b|morning/.test(said)) wish += 720;
  const length = !step && wish === null && minutes !== null && minutes >= 10 && minutes <= 180 ? minutes : plan.length;
  if (wish === null && length === plan.length) return null;
  if (!onlyTime(said)) return null;
  const taken: Record<string, { from: number; to: number }[]> = {};
  const rows = plan.rows.flatMap((r) => {
    const [time] = starts(r.date, length, wish ?? r.at, world, taken[r.date] ?? [], wish !== null && wish < 480 ? Math.max(wish, 300) : undefined);
    if (time === undefined) return [];
    (taken[r.date] ??= []).push({ from: time, to: time + length });
    return [{ ...r, at: time }];
  });
  return rows.length ? offer({ ...plan, rows, length }, world) : null;
}
