import {
  addDays,
  getTodayKey,
  parseDateKey,
  toDateKey,
} from "@/lib/date";
import { DEFAULT_CATEGORIES } from "@/lib/themes";
import type { ColorLabel, TaskPriority } from "@/types/aurelia";

export interface ParsedNaturalTask {
  raw: string;
  title: string;
  /** False when only a day or time was written, so the title is the whole text. */
  hasTitle: boolean;
  scheduledDate: string;
  hasDate: boolean;
  /** A day that does not exist, like 31 February. */
  badDate: boolean;
  startTime: string | null;
  endTime: string | null;
  /** "At 5" without am or pm: the likely half of the day was picked. */
  guessedTime: boolean;
  durationMinutes: number | null;
  /** From "remind me 10 minutes before". */
  reminderMinutes: number | null;
  category: string;
  colorLabel: ColorLabel;
  priority: TaskPriority;
  isMilestone: boolean;
  recognizedTokens: string[];
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const WEEKDAY =
  "sunday|monday|tuesday|tues|tue|wednesday|thursday|thurs|thur|thu|friday|fri|saturday";
/** Short names that are also everyday words, so they need a hint beside them. */
const SHORT_WEEKDAY = "sun|mon|wed|sat";
const PART = "morning|afternoon|evening|night";
/** Small words that belong to a day or a time and leave the title with it. */
const LEAD = "(?:(?:on|by|due|for|before|until|till|from|starting|this|(?<!\\b(?:is|are|be) )coming(?! (?:on|by|from)\\b))\\s+)*(?:the\\s+)?";

const PART_START: Record<string, number> = {
  morning: 9 * 60,
  afternoon: 14 * 60,
  evening: 18 * 60,
  night: 21 * 60,
};

const CATEGORY_COLOR_MAP: Record<string, ColorLabel> = {
  Work: "terracotta",
  Personal: "plum",
  Health: "sage",
  Study: "cobalt",
  "Deep Focus": "amber",
  Admin: "slate",
};

// --- Spoken words ------------------------------------------------------------

const NUMBER_WORDS: Record<string, number> = Object.fromEntries(
  "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty"
    .split(" ")
    .map((word, i) => [word, i + 1])
);
Object.assign(NUMBER_WORDS, { a: 1, an: 1, thirty: 30, forty: 40, "forty five": 45, fifty: 50, sixty: 60, ninety: 90 });
const NUMBER = "forty[ -]five|" + Object.keys(NUMBER_WORDS).filter((w) => !w.includes(" ")).sort((a, b) => b.length - a.length).join("|");
const HOUR = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve";
const ORDINAL_WORDS = [
  ..."first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth".split(" "),
  ..."first second third fourth fifth sixth seventh eighth ninth".split(" ").map((w) => `twenty ${w}`),
  "thirtieth",
  "thirty first",
];
const ORDINAL = [...ORDINAL_WORDS]
  .sort((a, b) => b.length - a.length)
  .map((w) => w.replace(" ", "[ -]"))
  .join("|");

const plain = (word: string) => word.toLowerCase().replace("-", " ");
const toNumber = (word: string) => String(NUMBER_WORDS[plain(word)] ?? word);
const toOrdinal = (word: string) => `${ORDINAL_WORDS.indexOf(plain(word)) + 1}th`;
const find = (source: string, flags = "gi") => new RegExp(source, flags);

/** Turns what people say, and what a phone writes down for them, into figures. */
export function tidySpeech(text: string): string {
  return text
    .replace(/[’`]/g, "'")
    .replace(/(\d)\s*([ap])\.?\s?m\b\.?/gi, "$1 $2m")
    .replace(find(`\\b(${HOUR})\\s+(thirty|fifteen|forty[ -]five)\\b(?!\\s*(?:min|hour))`), (_, h, m) => `${toNumber(h)}:${toNumber(m)}`)
    .replace(find(`\\b(${HOUR})(?=\\s*(?:o'?\\s?clock|[ap]\\.?\\s?m\\b))`), toNumber)
    .replace(/(\d)\s*([ap])\.?\s?m\b\.?/gi, "$1 $2m")
    .replace(find(`\\b(half|quarter|ten|twenty|five|\\d{1,2})( minutes)?\\s+(past|to)\\s+(${HOUR}|\\d{1,2})\\b(?!:)`), (all, m, _min, way, h) => {
      const minutes = m === "half" ? 30 : m === "quarter" ? 15 : Number(toNumber(m));
      // "From 5 to 6" is a stretch of time, not five minutes to six.
      if (way === "to" && m !== "quarter" && !_min) return all;
      const hour = Number(toNumber(h));
      if (hour < 1 || hour > 12 || !(minutes < 60)) return all;
      return way === "past"
        ? `${hour}:${String(minutes).padStart(2, "0")}`
        : `${hour === 1 ? 12 : hour - 1}:${String(60 - minutes).padStart(2, "0")}`;
    })
    .replace(/\b(\d{1,2})\s*o'?\s?clock\b/gi, "$1:00")
    .replace(find(`\\b(at|by|around|from|until|till)\\s+(${HOUR})(?=\\s*(?:$|[,.;]|(?:in|at|on|to|for|with|and|today|tonight|tomorrow|every|next|this|${WEEKDAY})\\b))`), (_, w, h) => `${w} ${toNumber(h)}`)
    .replace(/(\bfrom \d{1,2}(?::\d\d)? to )([a-z]+)\b/gi, (all, before, h) => (find(`^(?:${HOUR})$`).test(h) ? before + toNumber(h) : all))
    .replace(/\bhalf an? hour\b/gi, "30 minutes")
    .replace(/\ban hour and a half\b/gi, "90 minutes")
    .replace(find(`\\b(${NUMBER}|\\d+)(?: and a half hours?| hours? and a half)\\b`), (_, n) => `${Number(toNumber(n)) * 60 + 30} minutes`)
    .replace(find(`\\b((?:for|in|after|by)\\s+(?:about\\s+)?)?(${NUMBER})(?=\\s+(?:more\\s+)?(?:minutes?|mins?|hours?|hrs?|days?|weeks?|months?)\\b)`), (all, lead, n) =>
      // "A day" and "an hour" are amounts only after "for" or "in".
      /^an?$/i.test(n) && !lead ? all : `${lead ?? ""}${toNumber(n)}`
    )
    .replace(find(`\\b(${ORDINAL})(?=\\s+(?:of\\s+)?(?:${MONTH})\\b)`), toOrdinal)
    .replace(find(`\\b(${MONTH})\\s+(?:the\\s+)?(${ORDINAL})\\b`), (_, m, d) => `${m} ${toOrdinal(d)}`)
    .replace(find(`\\b((?:on|by)\\s+the)\\s+(${ORDINAL})(?=\\s*(?:$|[,.;]|at\\b))`), (_, w, d) => `${w} ${toOrdinal(d)}`)
    .replace(find(`\\b(today|tomorrow|tmr|tmrw|${WEEKDAY}|${SHORT_WEEKDAY})\\s+(${PART})\\b`), "$1 in the $2")
    // "At 7 this evening"
    .replace(find(`(\\bat \\d{1,2}(?::\\d\\d)?) this (${PART})\\b`), "$1 today in the $2");
}

// --- Days --------------------------------------------------------------------

/** The next time this day comes round. Null when it does not exist. */
function resolveMonthDay(month: number, day: number, year: number | null, anchorKey: string): string | null {
  const first = year ?? parseDateKey(anchorKey).getFullYear();
  // 29 February may be a few years away.
  for (let y = first; y <= (year ?? first + 8); y++) {
    const date = new Date(y, month, day, 12);
    if (day < 1 || date.getMonth() !== month) continue;
    const key = toDateKey(date);
    if (year !== null || key >= anchorKey) return key;
  }
  return null;
}

function addMonths(key: string, months: number): string {
  const from = parseDateKey(key);
  const last = new Date(from.getFullYear(), from.getMonth() + months + 1, 0, 12);
  last.setDate(Math.min(last.getDate(), from.getDate()));
  return toDateKey(last);
}

/** Most of the world writes the day first. The Americas mostly don't. */
function monthFirst(): boolean {
  return /^America\//.test(Intl.DateTimeFormat().resolvedOptions().timeZone ?? "");
}

// --- Times -------------------------------------------------------------------

const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const LAST_MINUTE = 23 * 60 + 59;

const EVENING_WORDS = /\b(tonight|night|evening|afternoon|dinner|supper|party|movies?|drinks|sunset|bed(time)?)\b/i;
const MORNING_WORDS = /\b(morning|wake|wakeup|breakfast|sunrise|alarm)\b/i;

function inferCategoryFromKeywords(text: string): string {
  const lower = text.toLowerCase();
  if (
    /\b(gym|run|running|jog|jogging|workout|exercise|yoga|walk|meditat\w*|sleep|doctor|dentist|hospital|medicines?|pills?|tablets?|water|stretch|pilates|swim|swimming)\b/.test(
      lower
    )
  ) {
    return "Health";
  }
  if (
    /\b(study|studying|read|reading|book|course|lecture|exams?|test|quiz|homework|assignment|revis\w+|maths?|physics|chemistry|biology|tuition|school|college|class|learn|practice|essay|research|spanish|french)\b/.test(
      lower
    )
  ) {
    return "Study";
  }
  if (/\b(deep work|deep focus|strategy|writing|architect|focus block)\b/.test(lower)) {
    return "Deep Focus";
  }
  if (/\b(bills?|invoice|tax|taxes|rent|bank|inbox|admin|paperwork|renew)\b/.test(lower)) {
    return "Admin";
  }
  if (
    /\b(grocery|groceries|family|dinner|lunch|breakfast|birthday|party|movie|shopping|mom|mum|dad|mother|father|grandma|grandpa|errand|clean|laundry|home|friends?|coffee)\b/.test(
      lower
    )
  ) {
    return "Personal";
  }
  return "Work";
}

/**
 * Deterministically parses natural-language task descriptions such as:
 * "Deep work on 2027 plan tomorrow at 9am for 90m #DeepFocus !high"
 * "Dentist on the 5th of January at half past four"
 *
 * With nowMinutes, a time without am or pm is taken as one that is still to come.
 */
export function parseNaturalTaskInput(
  rawInput: string,
  anchorDateKey = getTodayKey(),
  nowMinutes: number | null = null
): ParsedNaturalTask {
  let working = tidySpeech(rawInput.trim());
  const recognized: string[] = [];

  let scheduledDate = anchorDateKey;
  let hasDate = false;
  let badDate = false;
  let start: number | null = null;
  let end: number | null = null;
  let guessedTime = false;
  let durationMinutes: number | null = null;
  let reminderMinutes: number | null = null;
  let forceAnytime = false;
  let priority: TaskPriority = "medium";
  let isMilestone = false;
  let explicitCategory: string | null = null;

  /** Finds something and takes it out of the text. */
  const take = (pattern: RegExp, usable?: (match: RegExpMatchArray) => boolean) => {
    const match = working.match(pattern);
    if (!match || match.index === undefined || usable?.(match) === false) return null;
    working = `${working.slice(0, match.index)} ${working.slice(match.index + match[0].length)}`;
    return match;
  };
  const onDay = (key: string, label: string) => {
    scheduledDate = key;
    hasDate = true;
    recognized.push(label);
  };

  // 1. Priority markers: !urgent, !high, !medium, !low, or "high priority" / "asap"
  const bang = take(/(?:^|\s)!(urgent|high|medium|low)\b/i);
  const phrase = bang
    ? null
    : take(/(?:,\s*)?\b(?:(?:it'?s|it is|this is|and it'?s)\s+(?:very\s+|really\s+)?(urgent|important)|(?:(?:with|as)\s+(?:a\s+)?)?(urgent|asap|high priority|low priority|top priority))\b/i);
  if (bang) {
    priority = bang[1].toLowerCase() as TaskPriority;
  } else if (phrase) {
    const word = (phrase[1] ?? phrase[2]).toLowerCase();
    priority = word === "urgent" || word === "asap" ? "urgent" : word === "low priority" ? "low" : "high";
  }
  if (bang || phrase) recognized.push(`Priority: ${priority}`);

  // 2. Milestone flag
  if (take(/(?:^|\s)(?:\*milestone|#milestone)\b/i)) {
    isMilestone = true;
    recognized.push("Milestone");
  }

  // 3. Explicit hashtag category (#Work, #DeepFocus, #Health, #Custom)
  const tagMatch = take(/(?:^|\s)#([a-z][a-z0-9_-]{1,24})\b/i);
  if (tagMatch) {
    const rawTag = tagMatch[1].replace(/[-_]+/g, " ");
    const normalizedTag = rawTag.toLowerCase().replace(/\s+/g, "");
    explicitCategory =
      (DEFAULT_CATEGORIES as readonly string[]).find(
        (cat) => cat.toLowerCase().replace(/\s+/g, "") === normalizedTag
      ) ??
      rawTag
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    recognized.push(`#${explicitCategory}`);
  }

  // 4. Explicit "anytime" / "flexible"
  if (take(/\b(?:at )?(anytime|any time|flexible)\b/i)) {
    forceAnytime = true;
    recognized.push("Anytime");
  }

  // 5. "Remind me 10 minutes before"
  const lead = take(
    /(?:,\s*|\band\s+)?\b(?:(?:and\s+)?(?:remind me|alert me|with (?:a )?reminder|reminder)\s+)?(\d{1,3})\s*(hours?|hrs?|minutes?|mins?|m)\s+(?:before(?: it(?: starts)?|hand)?|earlier|early|in advance)\s*$/i
  );
  if (lead) {
    reminderMinutes = Math.min(120, Number(lead[1]) * (/^h/i.test(lead[2]) ? 60 : 1));
    recognized.push(`Reminder ${reminderMinutes}m before`);
  }

  // 6. "In 20 minutes": counted from now
  if (nowMinutes !== null) {
    const soon = take(/\b(?:in|after)\s+(\d{1,3})\s*(hours?|hrs?|minutes?|mins?)\b(?:\s+from now)?/i);
    if (soon) {
      const at = nowMinutes + Number(soon[1]) * (/^h/i.test(soon[2]) ? 60 : 1);
      start = at % 1440;
      onDay(addDays(anchorDateKey, Math.floor(at / 1440)), clock(start));
    }
  }

  // 7. Duration ("for 90m", "for 1.5h", "for 2 hours", "45 mins", "30min")
  const durationMatch = take(
    /\b(?:for\s+)?(?:about\s+)?(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b(?:\s+long\b)?/i,
    (m) => Number.parseFloat(m[1]) > 0
  );
  if (durationMatch) {
    const amount = Number.parseFloat(durationMatch[1]);
    durationMinutes = Math.min(
      720,
      Math.max(15, Math.round(/^h/i.test(durationMatch[2]) ? amount * 60 : amount))
    );
    recognized.push(
      durationMinutes % 60 === 0 ? `${durationMinutes / 60}h` : `${durationMinutes}m`
    );
  }

  // 8. The day
  const inside = `${rawInput} `;
  const evening = EVENING_WORDS.test(inside);
  const morning = MORNING_WORDS.test(inside);
  let tonight = false;
  let m: RegExpMatchArray | null;
  if (hasDate) {
    // Counted from now already.
  } else if ((m = take(find(`\\b${LEAD}(20\\d{2}-\\d{2}-\\d{2})\\b`, "i")))) {
    const real = toDateKey(parseDateKey(m[1])) === m[1];
    badDate = !real;
    onDay(real ? m[1] : anchorDateKey, m[1]);
  } else if (
    (m = take(find(`\\b${LEAD}(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH})\\b(?:\\s*,?\\s*(20\\d{2}))?`, "i"))) ||
    (m = take(find(`\\b${LEAD}(?:${MONTH})\\s+(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)?\\b(?!:|\\s*[ap]m)(?:\\s*,?\\s*(?:20\\d{2}))?`, "i")))
  ) {
    const part = m[0].match(find(`(${MONTH})(?![a-z])`, "i"))!;
    const day = m[0].replace(/\b20\d{2}\b/, "").match(/\d{1,2}/)!;
    const year = m[0].match(/\b20\d{2}\b/);
    const key = resolveMonthDay(
      MONTHS.indexOf(part[1].slice(0, 3).toLowerCase()),
      Number(day[0]),
      year ? Number(year[0]) : null,
      anchorDateKey
    );
    badDate = key === null;
    onDay(key ?? anchorDateKey, key ?? m[0].trim());
  } else if (
    (m = take(/\b(?:(?:on|by|due|for|before|until|till)\s+(\d{1,2})[/.-](\d{1,2})(?:[/.-](20\d{2}|\d{2}))?|(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2})|(\d{1,2})\/(\d{1,2})(?=,?\s+(?:at|from)\s+\d))\b(?!\s*[ap]m)/i))
  ) {
    const [a, b] = [Number(m[1] ?? m[4] ?? m[7]), Number(m[2] ?? m[5] ?? m[8])];
    const year = m[3] ?? m[6];
    const [day, month] = b > 12 || (a <= 12 && monthFirst()) ? [b, a] : [a, b];
    const key =
      month >= 1 && month <= 12
        ? resolveMonthDay(month - 1, day, year ? Number(year.slice(-2)) + 2000 : null, anchorDateKey)
        : null;
    badDate = key === null;
    onDay(key ?? anchorDateKey, key ?? m[0].trim());
  } else if ((m = take(find(`\\b${LEAD}day after tomorrow\\b`, "i")))) {
    onDay(addDays(anchorDateKey, 2), "Day after tomorrow");
  } else if ((m = take(find(`\\b${LEAD}(?:tomorrow|tmrw|tmr|tommorow|tomorow|tommorrow)(?:'s)?\\b`, "i")))) {
    onDay(addDays(anchorDateKey, 1), "Tomorrow");
  } else if ((m = take(find(`\\b${LEAD}(?:tonight)\\b`, "i")))) {
    tonight = true;
    onDay(anchorDateKey, "Tonight");
  } else if ((m = take(find(`\\b${LEAD}(?:today)(?:'s)?\\b`, "i")))) {
    onDay(anchorDateKey, "Today");
  } else if ((m = take(/\byesterday\b/i))) {
    onDay(addDays(anchorDateKey, -1), "Yesterday");
  } else if ((m = take(/\b(?:(?:in|after)\s+(\d{1,3})\s+(day|week|month)s?|(\d{1,3})\s+(day|week|month)s?\s+from\s+(?:now|today))\b/i))) {
    const count = Number(m[1] ?? m[3]);
    const unit = (m[2] ?? m[4]).toLowerCase();
    onDay(
      unit === "month" ? addMonths(anchorDateKey, count) : addDays(anchorDateKey, count * (unit === "week" ? 7 : 1)),
      `In ${count} ${unit}${count === 1 ? "" : "s"}`
    );
  } else if ((m = take(find(`\\b${LEAD}next\\s+(week|month)\\b`, "i")))) {
    const week = m[1].toLowerCase() === "week";
    onDay(week ? addDays(anchorDateKey, 7) : addMonths(anchorDateKey, 1), week ? "Next week" : "Next month");
  } else if ((m = take(/\b(?:(?:at|by|before)\s+)?(?:the\s+)?end of (?:the |this )?month\b/i))) {
    const from = parseDateKey(anchorDateKey);
    onDay(toDateKey(new Date(from.getFullYear(), from.getMonth() + 1, 0, 12)), "End of month");
  } else if ((m = take(find(`\\b${LEAD}(next\\s+)?weekend\\b`, "i")))) {
    const until = (6 - parseDateKey(anchorDateKey).getDay() + 7) % 7;
    onDay(addDays(anchorDateKey, until + (m[1] ? 7 : 0)), "Weekend");
  } else if (
    (m = take(find(`\\b${LEAD}(next\\s+)?(${WEEKDAY})(?:'s)?\\b`, "i"))) ||
    (m = take(find(`\\b(?:on|by|this|until|till|due|(next))\\s+(${SHORT_WEEKDAY})\\b`, "i"))) ||
    (m = take(find(`\\b(next\\s+)?(${SHORT_WEEKDAY})\\b(?=\\s+(?:at\\b|\\d|in the\\b))`, "i"))) ||
    (m = take(/()\b(mon|wed|sat)\s*$/i))
  ) {
    const target = WEEKDAYS.indexOf(m[2].slice(0, 3).toLowerCase());
    const delta = (target - parseDateKey(anchorDateKey).getDay() + 7) % 7;
    const thisOne = /\bthis\b/i.test(m[0]);
    onDay(
      addDays(anchorDateKey, delta === 0 && !thisOne ? 7 : delta),
      m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase()
    );
  } else if (
    (m = take(/\b(?:on|by|due|before|until|till)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i))
  ) {
    const day = Number(m[1]);
    const from = parseDateKey(anchorDateKey);
    let key: string | null = null;
    for (let i = 0; i < 12 && !key && day <= 31; i++) {
      const date = new Date(from.getFullYear(), from.getMonth() + i, day, 12);
      if (date.getDate() === day && toDateKey(date) >= anchorDateKey) key = toDateKey(date);
    }
    badDate = key === null;
    onDay(key ?? anchorDateKey, key ?? m[0].trim());
  }

  // 9. The time
  const today = scheduledDate === anchorDateKey;
  /** Minutes for an hour as written. Without am or pm it picks the likely half. */
  const read = (hour: string, minute: string | undefined, half: string | undefined): number | null => {
    const h = Number(hour);
    const min = Number(minute ?? 0);
    if (min > 59 || h > 23) return null;
    if (half) return h < 1 || h > 12 ? null : (h % 12) * 60 + min + (/^p/i.test(half) ? 720 : 0);
    // 17:00, 05:30 and 0:15 can only be read one way.
    if (h > 12 || h === 0 || (hour.length === 2 && hour[0] === "0")) return h * 60 + min;
    guessedTime = !morning && !evening;
    const early = (h % 12) * 60 + min;
    if (morning && !evening) return early;
    if (h === 12) return evening && /night/i.test(inside) ? min : 720 + min;
    if (evening || h < 7) return early + 720;
    if (today && nowMinutes !== null && early <= nowMinutes && early + 720 > nowMinutes) return early + 720;
    return early;
  };
  if (!forceAnytime && start === null) {
    const range = working.match(
      /(?:(\bfrom|\bbetween|\bat|@)\s*)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*(?:-|–|—|\bto\b|\btill\b|\buntil\b|\band\b)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/i
    );
    if (range && (range[4] || range[7] || range[3] || range[6] || /from|between/i.test(range[1] ?? ""))) {
      const s = read(range[2], range[3], range[4] ?? (Number(range[2]) <= 12 ? range[7] : undefined));
      const guessed = guessedTime;
      let e = read(range[5], range[6], range[7] ?? range[4]);
      guessedTime = guessed;
      if (s !== null && e !== null) {
        let from = s;
        // "11 to 1pm" starts in the morning. "9am to 5" ends in the afternoon.
        if (from >= e && !range[4] && from >= 720) from -= 720;
        if (e <= from && !range[7]) e += 720;
        if (e > from && e <= LAST_MINUTE) {
          start = from;
          end = e;
          durationMinutes = e - from;
          recognized.push(`${clock(start)}–${clock(end)}`);
          working = working.replace(range[0], " ");
        }
      }
    }
    const usable = (x: RegExpMatchArray) =>
      (start = read(x[1], x[2], x[3])) !== null;
    if (start !== null) {
      // Read as a stretch of time.
    } else if (
      take(/(?:\b(?:at|by|around|from|before|for)\s+(?:about\s+)?|@\s*)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i, usable) ||
      take(/(?:\b(?:at|by|around|from|before|for)\s+(?:about\s+)?|@\s*)?\b(\d{1,2}):(\d{2})()\b/i, usable) ||
      take(/(?:\b(?:at|around)\s+(?:about\s+)?|@\s*)(\d{1,2})(?:\.(\d{2}))?()\b(?!\s*(?:%|\/|(?:st|nd|rd|th|km|kg|people|places|[a-z]+s)\b))/i, usable)
    ) {
      recognized.push(clock(start!));
    } else if (take(/\b(?:at\s+)?(?:noon|midday|12 noon)\b/i)) {
      start = 720;
      recognized.push("Noon");
    } else if (take(/\b(?:at\s+)?midnight\b/i)) {
      // The midnight people mean is the one that ends the day.
      start = 0;
      scheduledDate = addDays(scheduledDate, 1);
      recognized.push("Midnight");
    }
    const part = take(find(`\\b(?:(?:in\\s+the|this|early\\s+in\\s+the)\\s+(${PART})|at\\s+(night))\\b`, "i"));
    if (part && start === null) {
      const name = (part[1] ?? part[2]).toLowerCase();
      start = PART_START[name];
      recognized.push(name.charAt(0).toUpperCase() + name.slice(1));
    } else if (tonight && start === null) {
      start = 19 * 60;
    }
  }
  if (forceAnytime) start = null;

  // When it ends
  if (start !== null && end === null) {
    end = Math.min(LAST_MINUTE, start + (durationMinutes ?? 60));
    if (end <= start) end = null;
  }

  // Clean up dangling prepositions / punctuation from stripped phrases
  let cleaned = working;
  for (let before = ""; before !== cleaned; ) {
    before = cleaned;
    cleaned = cleaned
      .replace(/\s{2,}/g, " ")
      .replace(/^[\s,;:.–—-]+|[\s,;:–—-]+$/g, "")
      .replace(/\s+(?:at|on|for|from|by|@|and|the)$/i, "")
      .replace(/^(?:at|on|for|from|by|@|and)\s+/i, "")
      .replace(/^(?:at|on|for|from|by|to|in|@|and|the|a|an)$/i, "");
  }
  cleaned = cleaned.replace(/\s+([,.;!?])/g, "$1").replace(/(?<!\.)\.$/, "");

  const category = explicitCategory ?? inferCategoryFromKeywords(rawInput);
  return {
    raw: rawInput,
    title: cleaned || rawInput.trim(),
    hasTitle: Boolean(cleaned),
    scheduledDate,
    hasDate,
    badDate,
    startTime: start === null ? null : clock(start),
    endTime: end === null ? null : clock(end),
    guessedTime: guessedTime && start !== null,
    durationMinutes,
    reminderMinutes,
    category,
    colorLabel: CATEGORY_COLOR_MAP[category] ?? CATEGORY_COLOR_MAP[inferCategoryFromKeywords(rawInput)],
    priority,
    isMilestone,
    recognizedTokens: recognized,
  };
}
