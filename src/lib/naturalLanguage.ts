import {
  addDays,
  getTodayKey,
  minutesToTime,
  parseDateKey,
  timeToMinutes,
  toDateKey,
} from "@/lib/date";
import { DEFAULT_CATEGORIES } from "@/lib/themes";
import type { ColorLabel, TaskPriority } from "@/types/aurelia";

export interface ParsedNaturalTask {
  raw: string;
  title: string;
  scheduledDate: string;
  startTime: string | null;
  endTime: string | null;
  durationMinutes: number | null;
  category: string;
  colorLabel: ColorLabel;
  priority: TaskPriority;
  isMilestone: boolean;
  recognizedTokens: string[];
}

const WEEKDAY_INDEX: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const CATEGORY_COLOR_MAP: Record<string, ColorLabel> = {
  Work: "terracotta",
  Personal: "plum",
  Health: "sage",
  Study: "cobalt",
  "Deep Focus": "amber",
  Admin: "slate",
};

function toClockMinutes(
  hourRaw: number,
  minuteRaw: number,
  meridiem?: string
): number | null {
  if (Number.isNaN(hourRaw) || Number.isNaN(minuteRaw)) return null;
  if (minuteRaw < 0 || minuteRaw > 59) return null;

  let h = hourRaw;
  const mer = meridiem?.toLowerCase();
  if (mer === "am" || mer === "a") {
    if (h < 1 || h > 12) return null;
    if (h === 12) h = 0;
  } else if (mer === "pm" || mer === "p") {
    if (h < 1 || h > 12) return null;
    if (h !== 12) h += 12;
  } else if (h < 0 || h > 23) {
    return null;
  }
  return h * 60 + minuteRaw;
}

function resolveMonthDay(
  month: number,
  day: number,
  explicitYear: number | undefined,
  anchorKey: string
): string | null {
  if (day < 1 || day > 31) return null;
  const anchor = parseDateKey(anchorKey);
  const year = explicitYear ?? anchor.getFullYear();
  const candidate = new Date(year, month, day, 12, 0, 0, 0);
  if (candidate.getMonth() !== month) return null;
  const key = toDateKey(candidate);
  if (!explicitYear && key < anchorKey) {
    const rolled = new Date(year + 1, month, day, 12, 0, 0, 0);
    if (rolled.getMonth() === month) {
      return toDateKey(rolled);
    }
  }
  return key;
}

function inferCategoryFromKeywords(text: string): {
  category: string;
  colorLabel: ColorLabel;
} {
  const lower = text.toLowerCase();
  if (
    /\b(gym|run|jog|workout|yoga|walk|meditat|sleep|doctor|dentist|water|stretch|pilates|swim)\b/.test(
      lower
    )
  ) {
    return { category: "Health", colorLabel: "sage" };
  }
  if (
    /\b(study|read|reading|book|course|lecture|exam|learn|practice|essay|research|spanish|french)\b/.test(
      lower
    )
  ) {
    return { category: "Study", colorLabel: "cobalt" };
  }
  if (/\b(deep work|deep focus|strategy|writing|architect|focus block)\b/.test(lower)) {
    return { category: "Deep Focus", colorLabel: "amber" };
  }
  if (/\b(bill|invoice|tax|taxes|inbox|admin|paperwork|renew|schedule)\b/.test(lower)) {
    return { category: "Admin", colorLabel: "slate" };
  }
  if (
    /\b(grocery|groceries|family|dinner|lunch|call mom|errand|clean|home|friend|coffee)\b/.test(
      lower
    )
  ) {
    return { category: "Personal", colorLabel: "plum" };
  }
  return { category: "Work", colorLabel: "terracotta" };
}

/**
 * Deterministically parses natural-language task descriptions such as:
 * "Deep work on 2027 plan tomorrow at 9am for 90m #DeepFocus !high"
 */
export function parseNaturalTaskInput(
  rawInput: string,
  anchorDateKey = getTodayKey()
): ParsedNaturalTask {
  let working = rawInput.trim();
  const recognized: string[] = [];

  let scheduledDate = anchorDateKey;
  let startTime: string | null = null;
  let endTime: string | null = null;
  let durationMinutes: number | null = null;
  let forceAnytime = false;
  let priority: TaskPriority = "medium";
  let isMilestone = false;
  let explicitCategory: string | null = null;

  const stripMatch = (match: RegExpMatchArray) => {
    const full = match[0];
    const idx = match.index ?? -1;
    if (idx < 0) return;
    working = `${working.slice(0, idx)} ${working.slice(idx + full.length)}`;
  };

  // 1. Priority markers: !urgent, !high, !medium, !low, or "high priority" / "asap"
  const priorityBang = working.match(/(?:^|\s)!(urgent|high|medium|low)\b/i);
  if (priorityBang) {
    priority = priorityBang[1].toLowerCase() as TaskPriority;
    recognized.push(`Priority: ${priority}`);
    stripMatch(priorityBang);
  } else {
    const priorityPhrase = working.match(
      /\b(urgent|asap|high priority|low priority)\b/i
    );
    if (priorityPhrase) {
      const p = priorityPhrase[1].toLowerCase();
      if (p === "urgent" || p === "asap") priority = "urgent";
      else if (p === "high priority") priority = "high";
      else priority = "low";
      recognized.push(`Priority: ${priority}`);
      stripMatch(priorityPhrase);
    }
  }

  // 2. Milestone flag
  const milestoneMatch = working.match(/(?:^|\s)(?:\*milestone|#milestone)\b/i);
  if (milestoneMatch) {
    isMilestone = true;
    recognized.push("Milestone");
    stripMatch(milestoneMatch);
  }

  // 3. Explicit hashtag category (#Work, #DeepFocus, #Health, #Custom)
  const tagMatch = working.match(/(?:^|\s)#([a-z][a-z0-9_-]{1,24})\b/i);
  if (tagMatch) {
    const rawTag = tagMatch[1].replace(/[-_]+/g, " ");
    const normalizedTag = rawTag.toLowerCase().replace(/\s+/g, "");
    const known = (DEFAULT_CATEGORIES as readonly string[]).find(
      (cat) => cat.toLowerCase().replace(/\s+/g, "") === normalizedTag
    );
    explicitCategory =
      known ??
      rawTag
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    recognized.push(`#${explicitCategory}`);
    stripMatch(tagMatch);
  }

  // 4. Explicit "anytime" / "flexible"
  const anytimeMatch = working.match(/\b(anytime|flexible)\b/i);
  if (anytimeMatch) {
    forceAnytime = true;
    recognized.push("Anytime");
    stripMatch(anytimeMatch);
  }

  // 5. Duration ("for 90m", "for 1.5h", "for 2 hours", "45 mins", "30min")
  const durationMatch = working.match(
    /\b(?:for\s+)?(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/i
  );
  if (durationMatch) {
    const amount = Number.parseFloat(durationMatch[1]);
    const unit = durationMatch[2].toLowerCase();
    if (!Number.isNaN(amount) && amount > 0) {
      durationMinutes = unit.startsWith("h")
        ? Math.round(amount * 60)
        : Math.round(amount);
      durationMinutes = Math.min(720, Math.max(15, durationMinutes));
      recognized.push(
        durationMinutes >= 60 && durationMinutes % 60 === 0
          ? `${durationMinutes / 60}h`
          : `${durationMinutes}m`
      );
      stripMatch(durationMatch);
    }
  }

  // 6. Explicit dates
  const isoDateMatch = working.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoDateMatch) {
    scheduledDate = isoDateMatch[1];
    recognized.push(scheduledDate);
    stripMatch(isoDateMatch);
  } else {
    const inDaysMatch = working.match(/\bin\s+(\d{1,3})\s+days?\b/i);
    if (inDaysMatch) {
      const delta = Number.parseInt(inDaysMatch[1], 10);
      scheduledDate = addDays(anchorDateKey, delta);
      recognized.push(`In ${delta}d`);
      stripMatch(inDaysMatch);
    } else if (/\b(?:tomorrow|tmr|tmrw)\b/i.test(working)) {
      const m = working.match(/\b(?:tomorrow|tmr|tmrw)\b/i)!;
      scheduledDate = addDays(anchorDateKey, 1);
      recognized.push("Tomorrow");
      stripMatch(m);
    } else if (/\btonight\b/i.test(working)) {
      const m = working.match(/\btonight\b/i)!;
      scheduledDate = anchorDateKey;
      recognized.push("Tonight");
      if (!forceAnytime) startTime = "19:00";
      stripMatch(m);
    } else if (/\btoday\b/i.test(working)) {
      const m = working.match(/\btoday\b/i)!;
      scheduledDate = anchorDateKey;
      recognized.push("Today");
      stripMatch(m);
    } else if (/\bnext\s+week\b/i.test(working)) {
      const m = working.match(/\bnext\s+week\b/i)!;
      scheduledDate = addDays(anchorDateKey, 7);
      recognized.push("Next week");
      stripMatch(m);
    } else {
      const monthDayMatch = working.match(
        /\b(?:on\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(20\d{2}))?\b/i
      );
      if (monthDayMatch) {
        const month = MONTH_INDEX[monthDayMatch[1].toLowerCase()];
        const day = Number.parseInt(monthDayMatch[2], 10);
        const year = monthDayMatch[3]
          ? Number.parseInt(monthDayMatch[3], 10)
          : undefined;
        const resolved = resolveMonthDay(month, day, year, anchorDateKey);
        if (resolved) {
          scheduledDate = resolved;
          recognized.push(resolved);
          stripMatch(monthDayMatch);
        }
      } else {
        const weekdayMatch = working.match(
          /\b(?:(next|this)\s+)?(monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)\b/i
        );
        if (weekdayMatch) {
          const qualifier = weekdayMatch[1]?.toLowerCase();
          const targetDow = WEEKDAY_INDEX[weekdayMatch[2].toLowerCase()];
          const anchorDow = parseDateKey(anchorDateKey).getDay();
          let delta = (targetDow - anchorDow + 7) % 7;
          if (delta === 0 || qualifier === "next") {
            if (qualifier === "next" && delta <= 0) delta += 7;
            else if (delta === 0 && qualifier !== "this") delta = 7;
          }
          scheduledDate = addDays(anchorDateKey, delta);
          recognized.push(
            weekdayMatch[2].charAt(0).toUpperCase() +
              weekdayMatch[2].slice(1).toLowerCase()
          );
          stripMatch(weekdayMatch);
        }
      }
    }
  }

  // 7. Time range ("from 9am to 11am", "9:30am-11am", "14:00 to 15:30")
  if (!forceAnytime) {
    const rangeMatch = working.match(
      /(?:\bfrom\s+|\bat\s+|@\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to|–|—)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i
    );
    const hasValidRangeContext =
      rangeMatch &&
      (rangeMatch[3] || rangeMatch[6] || rangeMatch[2] || rangeMatch[5]);

    if (rangeMatch && hasValidRangeContext) {
      const startMer = rangeMatch[3] || rangeMatch[6];
      const endMer = rangeMatch[6] || rangeMatch[3];
      const sMins = toClockMinutes(
        Number.parseInt(rangeMatch[1], 10),
        rangeMatch[2] ? Number.parseInt(rangeMatch[2], 10) : 0,
        startMer
      );
      let eMins = toClockMinutes(
        Number.parseInt(rangeMatch[4], 10),
        rangeMatch[5] ? Number.parseInt(rangeMatch[5], 10) : 0,
        endMer
      );
      if (sMins !== null && eMins !== null) {
        if (eMins <= sMins && !rangeMatch[6] && rangeMatch[3]) {
          eMins += 12 * 60;
        }
        if (eMins > sMins && eMins <= 23 * 60 + 59) {
          startTime = minutesToTime(sMins);
          endTime = minutesToTime(Math.min(23 * 60 + 45, eMins));
          durationMinutes = eMins - sMins;
          recognized.push(`${startTime}–${endTime}`);
          stripMatch(rangeMatch);
        }
      }
    } else {
      // Single clock time: "at 2pm", "@ 14:30", "9:15am", "6pm"
      const singleClockMatch = working.match(
        /(?:\bat\s+|@\s*)(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b|\b(\d{1,2})(?::(\d{2}))\s*(am|pm)?\b|\b(\d{1,2})\s*(am|pm)\b/i
      );
      if (singleClockMatch) {
        const rawH =
          singleClockMatch[1] ?? singleClockMatch[4] ?? singleClockMatch[7];
        const rawM = singleClockMatch[2] ?? singleClockMatch[5] ?? "0";
        const mer =
          singleClockMatch[3] ?? singleClockMatch[6] ?? singleClockMatch[8];
        const mins = toClockMinutes(
          Number.parseInt(rawH, 10),
          Number.parseInt(rawM, 10),
          mer
        );
        if (mins !== null) {
          startTime = minutesToTime(mins);
          recognized.push(startTime);
          stripMatch(singleClockMatch);
        }
      } else if (/\bthis\s+morning\b/i.test(working)) {
        const m = working.match(/\bthis\s+morning\b/i)!;
        startTime = "09:00";
        recognized.push("Morning");
        stripMatch(m);
      } else if (/\bthis\s+afternoon\b/i.test(working)) {
        const m = working.match(/\bthis\s+afternoon\b/i)!;
        startTime = "14:00";
        recognized.push("Afternoon");
        stripMatch(m);
      } else if (/\bthis\s+evening\b/i.test(working)) {
        const m = working.match(/\bthis\s+evening\b/i)!;
        startTime = "18:30";
        recognized.push("Evening");
        stripMatch(m);
      }
    }
  }

  // Compute endTime when startTime is known
  if (forceAnytime) {
    startTime = null;
    endTime = null;
  } else if (startTime && !endTime) {
    const startMins = timeToMinutes(startTime) ?? 9 * 60;
    const span = durationMinutes ?? 60;
    const computedEnd = Math.min(23 * 60 + 45, startMins + span);
    if (computedEnd > startMins) {
      endTime = minutesToTime(computedEnd);
    } else {
      endTime = "23:45";
    }
  }

  // Clean up dangling prepositions / punctuation from stripped phrases
  const cleanedTitle = working
    .replace(/\s+(?:at|on|for|from|@)\s*$/i, "")
    .replace(/^\s*(?:at|on|for|from|@)\s+/i, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,–—-]+|[\s,–—-]+$/g, "")
    .trim();

  const finalTitle = cleanedTitle || rawInput.trim();
  const inferred = inferCategoryFromKeywords(rawInput);
  const finalCategory = explicitCategory ?? inferred.category;
  const colorLabel =
    CATEGORY_COLOR_MAP[finalCategory] ?? inferred.colorLabel ?? "terracotta";

  return {
    raw: rawInput,
    title: finalTitle,
    scheduledDate,
    startTime,
    endTime,
    durationMinutes,
    category: finalCategory,
    colorLabel,
    priority,
    isMilestone,
    recognizedTokens: recognized,
  };
}
