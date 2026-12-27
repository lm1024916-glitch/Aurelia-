import { best, count, dayName, isOpen, inOrder, list, NO, onDay, read, upper, words, type Action, type Turn, type World } from "@/lib/assistant/basics";
import { BUT, days, EMPTY, event, planWish, propose, thingsIn, tidy } from "@/lib/assistant/dayplan";
import { hour, newTask, starts, usualLength } from "@/lib/assistant/planner";
import { addDays, getDurationMinutes, timeToMinutes } from "@/lib/date";

/**
 * Everyday sentences that say more than one thing, or say it the long way round:
 * "my friend is coming at 5 so I need to clean my room before that". Each becomes
 * something for the day, or a question. Nobody's words are saved as they were said.
 */

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six"];
const YES = "Yes, add it";

/** Another way to say something the assistant knows already. */
const SAME: [RegExp, string][] = [
  [/^(?:what (?:should|do|can|must) i (?:(?:need|have) to )?(?:do|start with|begin with) (?:first|now|next)|where (?:should|do) i (?:start|begin))(?: today)?\?*$/i, "what's next"],
  [/^(?:let'?s|let us|i want to|i'm going to|time to) (?:start |begin )(?:to study|studying|my stud(?:y|ies)|revising|revision)(?: now)?$/i, "start a focus session"],
  [/^(?:please )?(?:give|make|create|suggest)(?: me)? (?:a |my |some )?(?:plan for my )?(diet|meals?|food)(?: plan| chart)?$/i, "plan my $1"],
  [/^(?:i (?:want|need|have) to |help me(?: to)? )(?:sleep|go to (?:bed|sleep)) (?:on time|early|earlier)(?: today| tonight)?$/i, "make my evening routine"],
  [/^(?:schedule|plan|add|book|fit in|put|i (?:need|want)) (?:a |an |my )?(.+?) (?:sometime|some time|any ?time|some day|one day)(?: (?:this|next) week| soon| in the week)?$/i, "find time for $1 tomorrow"],
  // "Plan study with Riya at 4" is one meeting, not a study plan.
  [/^(?:plan|schedule) (?=(?:study|studying|revision) with \w)/i, "add "],
];
export const simpler = (text: string) => SAME.reduce((said, [from, to]) => said.replace(from, to), text);

/** "My friend is coming at 5, so I need to clean my room before that." */
function because(text: string, world: World): Turn | null {
  const m = text.match(/^(.+?),? (?:so|and so|that'?s why|which is why) (?:i|we) (?:need|have|want|must|should|gotta)(?: to)? (.+?)(?: (?:before|by) (?:that|it|then|(?:he|she|they) (?:comes?|arrives?)))?$/i);
  if (!m || BUT.test(m[2])) return null;
  const [first, then] = [read(m[1], world), read(m[2], world)];
  const at = timeToMinutes(first.startTime);
  if (at === null || !first.hasTitle || !then.hasTitle || then.startTime || first.badDate || first.scheduledDate < world.today) return null;
  const date = first.scheduledDate;
  if (date === world.today && at < world.now + 30) return null;
  const items = [
    { title: upper(then.title), at: null, length: usualLength(then.title), study: false },
    { title: upper(first.title.replace(/^(?:i|we) (?:have|need|want)(?: to)? /i, "")), at, length: 60, study: false },
  ];
  return propose({ ...EMPTY, kind: "things", date, until: at, items }, world);
}

/** "I am going to Delhi on Saturday, help me get ready." */
function away(text: string, world: World): Turn | null {
  const m = text.match(/^(?:i(?:'m| am)|we(?:'re| are)) (?:going|travell?ing|flying|leaving|driving)(?: on (?:a )?(?:trip|holiday|vacation))? (?:to|for) (.+)$/i);
  if (!m || !/\b(?:help|pack|ready|prepare|plan|arrange)\b/i.test(m[1])) return null;
  const when = days(m[1], world);
  if (!when?.day || when.day <= world.today) return null;
  const place = when.rest.replace(/[\s,]*\b(?:(?:so|and|please|can you|could you)\s+)*(?:help|i (?:need|have|want)|plan|arrange|prepare|get ready|pack)\b.*$/i, "").replace(/\s+(?:on|in|at|for|by)$/i, "").trim();
  if (!place || place.split(" ").length > 4) return null;
  return event(`Trip to ${place.replace(/^my /i, "")}`, when.day, world);
}

/** "We have guests on Sunday, help me prepare." "Mom's birthday is on Friday, I want to surprise her." */
function guests(text: string, world: World): Turn | null {
  if (!/\b(?:help|prepare|ready|plan|surprise|celebrate|organi[sz]e|arrange)\b/i.test(text)) return null;
  const when = days(text, world);
  if (!when?.day || when.day <= world.today) return null;
  const visit = text.match(/^(?:we|i)(?:'ve| have|'re having| are having)(?: got)? (?:some |a few |many )?(guests?|visitors?|relatives)\b/i);
  const feast = text.match(/^((?:my |our )?(?:[a-z]+'?s? ){0,2}(?:birthday|anniversary|wedding|farewell)) is\b/i);
  const name = visit ? "Guests" : feast?.[1].replace(/^(?:my|our) /i, "");
  return name ? event(upper(name), when.day, world) : null;
}

/** "I will be out from 2 to 6, plan around it." */
function busy(text: string, world: World): Turn | null {
  const m = text.match(/^(?:today |tomorrow )?(?:i(?:'ll| will|'m| am)|we(?:'ll| will|'re| are))(?: be)? (out|away|busy|not (?:at )?home|not free|not available) (?:from|between) /i);
  if (!m) return null;
  const when = read(text.replace(/[\s,]*\b(?:so |and |please )*(?:plan|work|arrange|schedule)\b.*$/i, ""), world);
  const [from, to] = [timeToMinutes(when.startTime), timeToMinutes(when.endTime)];
  if (from === null || to === null || to <= from || when.badDate) return null;
  const date = when.hasDate ? when.scheduledDate : /^tomorrow/i.test(text) ? addDays(world.today, 1) : world.today;
  if (date < world.today || (date === world.today && to <= world.now)) return null;
  const at = date === world.today ? Math.max(from, Math.ceil((world.now + 1) / 15) * 15) : from;
  if (to - at < 15) return null;
  return propose({ ...EMPTY, kind: "things", date, items: [{ title: /^(?:out|away|not (?:at )?home)$/i.test(m[1]) ? "Out" : "Busy", at, length: to - at, study: false }] }, world);
}

const HOURS: Record<string, [number, number]> = { morning: [0, 720], afternoon: [720, 1020], evening: [1020, 1440], night: [1140, 1440] };

/** "Cancel everything after 6 today" and "move my evening tasks to tomorrow". */
function part(text: string, world: World): Turn | null {
  const m =
    text.match(/^(cancel|delete|remove|clear|move|shift|postpone) (?:everything|all(?: my)?(?: tasks)?|my tasks) (after|before) (.+?)(?: today)?(?: to (.+))?$/i) ??
    text.match(/^(cancel|delete|remove|clear|move|shift|postpone) (?:all )?(?:of )?(?:my |the |this |today's )*()(morning|afternoon|evening|night)(?:'s)? (?:tasks|plans|things)(?: to (.+))?$/i);
  if (!m) return null;
  const moves = /^(?:move|shift|postpone)$/i.test(m[1]);
  const to = m[4] ? read(m[4], world) : null;
  if (moves !== Boolean(to) || (to && (!to.hasDate || to.badDate || to.startTime || to.hasTitle || to.scheduledDate <= world.today))) return null;
  const time = m[2] ? timeToMinutes(read(`x today at ${m[3]}`, world).startTime) : null;
  if (m[2] && time === null) return null;
  const [from, until] = m[2] ? (/after/i.test(m[2]) ? [time!, 1440] : [0, time!]) : HOURS[m[3].toLowerCase()];
  const that = world.tasks.filter((t) => isOpen(t) && t.scheduled_date === world.today && t.start_time && timeToMinutes(t.start_time)! >= from && timeToMinutes(t.start_time)! < until).sort(inOrder(world));
  if (!that.length) return { reply: "Nothing is planned for that time today.", choices: ["What do I have today?"], memory: {} };
  const what = that.length === 1 ? `"${that[0].title}"` : count(that.length, "task");
  const [them, day] = [that.length === 1 ? "it" : "them", to ? dayName(to.scheduledDate, world.today) : ""];
  return {
    reply: to ? `Shall I move ${what} to ${day}?` : `Shall I delete ${what} from today?`,
    show: that.map((t) => t.id),
    choices: [`Yes, ${to ? "move" : "delete"} ${them}`, NO],
    memory: {
      about: that.map((t) => t.id),
      waiting: {
        for: "yes",
        actions: that.map((t): Action => (to ? { do: "change", id: t.id, patch: { scheduled_date: to.scheduledDate } } : { do: "delete", id: t.id })),
        reply: to ? `Done! I moved ${what} to ${day}.` : `Done! I deleted ${what}.`,
        no: "Okay, I left your plan as it is.",
      },
    },
  };
}

/** "Clean the house and cook lunch before 1 tomorrow." */
function ready(text: string, world: World): Turn | null {
  const m = text.match(/^(?:(?:i|we) (?:need|have|want|must|should)(?: to)? )?(.+ and .+?) (?:before|by) (\d{1,2}(?::\d\d)?(?: ?[ap]m)?|noon)( today| tomorrow)?$/i);
  if (!m) return null;
  const date = /tomorrow/i.test(m[3] ?? "") ? addDays(world.today, 1) : world.today;
  const until = timeToMinutes(read(`x ${date === world.today ? "today" : "tomorrow"} at ${m[2]}`, world).startTime);
  const items = thingsIn(m[1], date, world);
  if (until === null || (date === world.today && until < world.now + 60) || items.length < 2 || items.length > 6 || items.some((i) => i.at !== null)) return null;
  return propose({ ...EMPTY, kind: "things", date, until, items }, world);
}

/** "Remind me to drink water every 2 hours" becomes a few short reminders. */
function everyHours(text: string, world: World): Turn | null {
  const m = text.match(/^(?:(?:please )?(?:remind|tell) me (?:to )?|(?:i|we) (?:want|need|have|must|should)(?: to)? )?(.+?) (?:every|each) (?:(\d|two|three|four|five|six) )?(?:hours?|hrs?)(?: (?:today|tomorrow))?$/i);
  if (!m || m[1].split(" ").length > 6) return null;
  const step = 60 * (m[2] ? Number(m[2]) || NUMBERS.indexOf(m[2].toLowerCase()) : 1);
  if (step < 60 || step > 360) return null;
  const title = upper(m[1]);
  const late = /\btomorrow\b/i.test(text) || world.now + step > 21 * 60;
  const date = late ? addDays(world.today, 1) : world.today;
  const times: number[] = [];
  for (let at = late ? 9 * 60 : Math.ceil((world.now + step) / 30) * 30; at <= 21 * 60 && times.length < 8; at += step) times.push(at);
  if (!times.length) return null;
  return {
    reply: `I can put "${title}" in your plan ${count(times.length, "time")} ${dayName(date, world.today)}: at ${list(times.map((at) => hour(at, world)))}. Shall I add ${times.length > 1 ? "them" : "it"}?`,
    choices: [times.length > 1 ? "Yes, add them" : YES, NO],
    memory: {
      waiting: {
        for: "yes",
        actions: times.map((at): Action => ({ do: "add", task: newTask(title, date, at, 15, world) })),
        reply: `Done! "${title}" is planned ${count(times.length, "time")} ${dayName(date, world.today)}.${world.remindersOn ? " I'll remind you each time." : ""}`,
        no: "Okay, I didn't add anything.",
      },
    },
  };
}

/** "I need a break." */
function pause(text: string, world: World): Turn | null {
  if (!/^(?:i(?:'m| am) (?:so |very |really )?tired,? (?:and )?)?i (?:really )?(?:need|want)(?: to (?:take|have))? (?:a |some )?(?:little |short |small |quick )?(?:break|rest|pause)(?: now| today)?$/i.test(text)) return null;
  const [at] = starts(world.today, 15, world.now, world, [], Math.max(world.now, 0));
  if (at === undefined || at > world.now + 180) return { reply: "Then take one now. Stand up, drink some water and look out of the window for a few minutes.", choices: ["What's next?"], memory: {} };
  return {
    reply: `Good idea, breaks help. Shall I put a 15-minute break in your plan at ${hour(at, world)}?`,
    choices: [YES, "What's next?", NO],
    memory: { waiting: { for: "yes", actions: [{ do: "add", task: newTask("Take a break", world.today, at, 15, world) }], reply: `Done! Your break is at ${hour(at, world)}. Enjoy it!`, no: "Okay. Tell me when you need one." } },
  };
}

/** "Today is a holiday, plan something fun." */
function fun(text: string, world: World): Turn | null {
  const idle = /^i(?:'ve| have)(?: got)? nothing (?:to do|planned|on)\b/i.test(text);
  if (!idle && !/\b(?:plan|do|suggest|arrange|find)(?: me)? something (?:fun|nice|special|exciting|relaxing|interesting|different|good)\b/i.test(text)) return null;
  const date = days(text, world)?.day ?? world.today;
  const open = world.tasks.filter((t) => isOpen(t) && t.scheduled_date === date).length;
  if (idle && open) return { reply: `Your plan still has ${count(open, "task")} for ${dayName(date, world.today)}. Shall I show ${open > 1 ? "them" : "it"}?`, choices: ["What do I have today?", "Clear my day"], memory: {} };
  const or = Object.fromEntries(
    ([["Go for a walk", 17.5 * 60], ["Watch a movie", 19 * 60], ["Meet a friend", 18 * 60]] as const).flatMap(([title, wish]) => {
      const [at] = starts(date, 60, wish, world);
      return at === undefined ? [] : [[title, { actions: [{ do: "add", task: newTask(title, date, at, 60, world) } as Action], reply: `Done! "${title}" is planned ${onDay(date, world.today)} at ${hour(at, world)}. Enjoy it!` }]];
    })
  );
  const [first] = Object.values(or);
  if (!first) return { reply: `There is no free time left ${onDay(date, world.today)}. Shall we look at another day?`, choices: ["Show my week"], memory: {} };
  return {
    reply: "Good idea! Press one and I find a time for it, or tell me what you enjoy.",
    choices: Object.keys(or),
    memory: { waiting: { for: "yes", ...first, no: "Okay, I planned nothing.", or } },
  };
}

/** "I forgot to do my homework yesterday." */
function forgot(text: string, world: World): Turn | null {
  const m = text.match(/^(?:oh no,? |oops,? )?i (?:forgot|missed)(?: to)? (.+?)(?: (?:yesterday|today|last night|this morning|again))*$/i);
  if (!m || !/\bforgot to\b/i.test(text) || m[1].split(" ").length > 7 || /\b(?:password|app|account|subscription|log|sign|save|cancel|aurelia)\b/i.test(m[1])) return null;
  const [known] = best(words(m[1]), world.tasks.filter((t) => isOpen(t) && t.scheduled_date <= world.today).sort(inOrder(world)));
  const old = known && known.scheduled_date < world.today;
  if (known && !old) return { reply: `No problem, "${known.title}" is still in your plan for today.`, show: [known.id], choices: ["What do I have today?"], memory: { about: [known.id] } };
  const title = known?.title ?? upper(read(m[1], world).title || m[1]);
  return {
    reply: `No problem, that happens. Shall I ${old ? "move" : "add"} "${title}" ${old ? "to" : "for"} today?`,
    choices: [old ? "Yes, move it" : YES, NO],
    memory: {
      waiting: {
        for: "yes",
        actions: [old ? { do: "change", id: known.id, patch: { scheduled_date: world.today } } : { do: "add", task: newTask(title, world.today, null, 60, world) }],
        reply: `Done! "${title}" is planned for today.`,
        no: "Okay, I left it as it is.",
      },
    },
  };
}

/** "Put everything I have today after 5." */
function allAfter(text: string, world: World): Turn | null {
  const m = text.match(/^(?:put|move|shift|push|keep|do) (?:everything|all(?: of it| my tasks)?|my (?:tasks|day))(?: (?:that )?i have)?(?: (?:for )?today)?(?: to)? after (.+?)(?: today)?$/i);
  const from = m ? timeToMinutes(read(`x today at ${m[1]}`, world).startTime) : null;
  if (from === null || from < world.now) return null;
  const move = world.tasks.filter((t) => isOpen(t) && t.scheduled_date === world.today && (timeToMinutes(t.start_time) ?? 0) < from).sort(inOrder(world));
  if (!move.length) return { reply: `Everything for today is after ${hour(from, world)} already.`, choices: ["What do I have today?"], memory: {} };
  const taken: { from: number; to: number }[] = [];
  const rows = move.flatMap((t) => {
    const length = Math.min(180, getDurationMinutes(t.start_time, t.end_time) ?? usualLength(t.title));
    const [at] = starts(world.today, length, from, world, taken, from);
    if (at === undefined) return [];
    taken.push({ from: at, to: at + length });
    const { start_time, end_time } = newTask(t.title, world.today, at, length, world);
    return [{ t, at, patch: { start_time, end_time } }];
  });
  if (!rows.length) return { reply: `There is no free time left today after ${hour(from, world)}.`, choices: ["What do I have today?"], memory: {} };
  const left = move.length - rows.length;
  return {
    reply: `Like this?\n${[...rows].sort((a, b) => a.at - b.at).map((r) => `• ${hour(r.at, world)} ${r.t.title}`).join("\n")}\n${left ? `There is no room for ${count(left, "more task")} after that. ` : ""}Shall I save these times?`,
    choices: ["Yes, save it", NO],
    memory: {
      about: rows.map((r) => r.t.id),
      waiting: { for: "yes", actions: rows.map((r): Action => ({ do: "change", id: r.t.id, patch: r.patch })), reply: `Done! ${count(rows.length, "task")} moved to after ${hour(from, world)}.`, no: "Okay, I left your plan as it is." },
    },
  };
}

/** "I have to complete my science project in 4 days" needs steps, not one task on the last day. */
function inDays(text: string, world: World): Turn | null {
  const m = text.match(/^(?:(?:i|we) (?:need|have|want|must|should)(?: to)? )(?:(?:finish|complete|submit|do|make|write|prepare) )(?:my |the |a |an |our )*((?:[a-z]+ ){0,2}(?:project|assignment|report|essay|presentation|speech)) in (?:\d{1,2}|two|three|four|five|six|seven|ten) days$/i);
  return m ? planWish(`make a plan to finish my ${text.slice(text.toLowerCase().indexOf(m[1].toLowerCase()))}`, world) : null;
}

export function everyday(message: string, world: World): Turn | null {
  const text = tidy(message);
  if (text.length > 200) return null;
  return because(text, world) ?? away(text, world) ?? guests(text, world) ?? busy(text, world) ?? part(text, world) ?? ready(text, world) ?? everyHours(text, world) ?? pause(text, world) ?? fun(text, world) ?? forgot(text, world) ?? allAfter(text, world) ?? inDays(text, world);
}
