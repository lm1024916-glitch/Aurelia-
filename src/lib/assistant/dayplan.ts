import {
  best,
  count,
  dayName,
  DOING,
  inOrder,
  isOpen,
  list,
  NO,
  onDay,
  read,
  shortDay,
  upper,
  words,
  type Action,
  type DayPlan,
  type PlanItem,
  type Turn,
  type World,
} from "@/lib/assistant/basics";
import { BREAK, freeTime, hour, lengthIn, newTask, NIGHT, planDay, quarter, starts, towards, usualLength } from "@/lib/assistant/planner";
import { offer, type Row } from "@/lib/assistant/spread";
import { addDays, daysBetween, timeToMinutes } from "@/lib/date";
import { tidySpeech } from "@/lib/naturalLanguage";

/**
 * Turns a loosely spoken wish, like "plan my schedule for today I'm preparing for an
 * exam", into a day with times. It looks for the day, the exam, the subjects and the
 * hours anywhere in the sentence, so nobody has to say it in a certain way. It only
 * suggests: the plan can be changed by talking, and is saved after a yes.
 */

// --- Words -------------------------------------------------------------------

export const EXAM = "exams?|examinations?|tests?|finals|boards|quiz|viva|olympiad";
/** Other things people get ready for on a certain day. */
const SHOW = "presentation|speech|debate|interview|competition|seminar";
export const HAS_EXAM = new RegExp(`\\b(?:${EXAM})\\b`, "i");
export const MEDICAL = /\b(?:blood|covid|eye|hearing|urine|lab|medical|pregnancy|allergy|stress|sugar|skin|health|ultrasound|mic(?:rophone)?|sound|speed)\s+(?:exam|test)/i;
export const STUDY = /\b(?:study|studying|studies|revise|revising|revision|syllabus)\b/i;
const READY = /\b(?:prepar\w*|prep|get(?:ting)? ready|ready)\b/i;

/** What a planned day is called. */
const NOUN = "day|schedule|timetable|routine|plan(?! with| b\\b)|planning|(?:study|revision) (?:time|hours)";
const SMALL_WORDS =
  "a|an|my|our|the|this|that|some|good|nice|proper|perfect|best|better|full|whole|entire|daily|simple|complete|new|detailed|smart|quick|small|little|short|today|tomorrow|day|study|studies|studying|exam|test|revision|preparation|reading|work|school|college|homework|project|assignment|presentation|personal|own|morning|evening|night|bedtime|weekend|of|for";
const MAKE =
  "(?:re)?plan|organi[sz]e|arrange|manage|schedule|set(?: up)?|make|create|prepare|build|give|suggest|design|draw up|write|fix|sort(?: out)?|structure|need|want|do|get|add(?= (?:me )?(?:a |an |my )?(?:(?:study|daily|good|new|full) )*(?:plan|schedule|timetable|routine))";
/** "Make me a timetable", "set my schedule", "I need a study plan". */
const ASKS_NOUN = new RegExp(`\\b(?:${MAKE})(?: out)?(?: (?:me|us|it))?(?: (?:${SMALL_WORDS}))*? (?:${NOUN})\\b(?! (?:off|out|trip|at|care|pack))`, "i");
/** "Plan my exam", "organise my studies", "schedule my study time". */
const THEMES = `(?:${EXAM})|stud(?:y|ies|ying)|revision|preparation|homework|assignments?|projects?|${SHOW}|essay|report|work(?!out)|time|morning|evening|afternoon|night`;
const ASKS_THEME = new RegExp(`\\b(?:(?:re)?plan|organi[sz]e|arrange|manage|schedule)(?: out)?(?: (?:me|us|it))?(?: (?:${SMALL_WORDS}|[a-z]+(?= (?:${EXAM}|${SHOW}|project|assignment|homework)\\b)))*? (?:${THEMES})\\b`, "i");
/** "... please plan it". */
const ASKS_END = /\b(?:plan|arrange|organi[sz]e|schedule|manage)(?: (?:it|this|that|them|everything|all|all of (?:it|this|them)|my day|accordingly|properly|well|now|out|for me|please|for today))+$|[a-z] (?:please |then |so |and |now )plan$/i;
/** "Plan 2 hours of study", "plan everything". */
const ASKS_HOURS = /\b(?:plan|schedule|arrange|organi[sz]e)(?: me| in)? (?:for )?(?:(?:about )?\d+(?:\.5)? (?:hours?|minutes?|mins?)\b|everything\b|all of (?:it|this)\b)/i;
const ASKS_SPLIT = /\b(?:divide|split|break(?: down| up)?)\b.*\b(?:work|project|homework|assignment|day|time|study|studies|syllabus|chapters?)\b/i;
const WEEKDAY = "(?:sun|mon|tues|wednes|thurs|fri|satur)day";
/** "Plan tomorrow for me", "plan Monday, I have ...". */
const ASKS_DAY = new RegExp(`\\b(?:plan|organi[sz]e|arrange)(?: out)? (?:my |the )?(?:today|tomorrow|tonight|${WEEKDAY}|weekend)(?: for me| please)*(?=$|,| (?:i|i'm|we|with|and|because|so|where)\\b)`, "i");
const GIVES_HOURS = /^(?:give|get|set|add|put|i want|i need)(?: me| in)? (?:about )?\d+(?:\.5)? (?:hours?|minutes?|mins?) (?:of |for )?(?:study|studying|revision|reading|homework|practice)\b.*\b(?:and|then)\b/i;
const asking = (text: string) => (ASKS_NOUN.test(text) && !/\ba day with\b/i.test(text)) || ASKS_THEME.test(text) || ASKS_END.test(text) || ASKS_HOURS.test(text) || ASKS_DAY.test(text) || GIVES_HOURS.test(text);
const ASKS_HELP = new RegExp(`\\bhelp me(?: to| with| in)*(?: (?:my|the|an?))* (?:study|studying|studies|prepare|preparing|preparation|revise|revision|pass|get ready|(?:[a-z]+ )?(?:${EXAM}))\\b`, "i");
const ASKS_ADVICE = /\bwhat (?:should|do|can|must|shall|to) (?:i )?(?:do|study|read|revise|prepare|learn)\b|\bhow (?:should|do|can|shall|must|to|will) (?:i )?(?:best |properly |quickly )?(?:study|prepare|revise|get ready)\b/i;
/** "Tomorrow is my maths exam, help me". */
const PLEA = /\bhelp(?: me)?(?: please| out| with (?:it|this|that)| (?:to )?(?:finish|complete|do|manage|start|prepare|plan)(?: (?:it|this|that|for it))?)*$/i;
const WORRY =
  /\b(?:have ?n'?t|have not|has ?n'?t|did ?n'?t|did not|not|never|nothing|no)\b.{0,25}\b(?:stud(?:y|ied|ying)|prepar\w+|revis\w+|ready|started|syllabus|touched|opened)\b|\b(?:stud(?:ied|y)|prepared|revised|started) (?:nothing|not)\b|\b(?:scared|nervous|afraid|worried|tensed|tension|panick?ing|stressed|anxious|confused)\b/i;

/** A sentence about something else, even when it says "plan" or "study". */
const OTHER =
  /^(?:remind|delete|remove|erase|cancel|move|shift|push|show|open|list|mark|tick|rename|undo|change|reschedule|postpone|find|when|where|why|who|which|is|are|does|did|do i|do you|will|tell me|explain|how (?:do|can|to|does) (?:i )?(?!best|properly|quickly|study|prepare|revise|get ready)|what(?:'s| is| are| do i have| does| did)|call|email|text|buy|pay|book)\b|\bremind me\b|\b(?:don'?t|do not|no need to|never|stop) (?:plan|make|create|study)|\b(?:app|aurelia|premium|subscription|subscribe|upgrade|price|pay for|free plan|pro plan|plan b|habits?|goals?|vision board|not[ -]to[ -]do|feature|settings?|website)\b/i;
const PAST = /\bi(?:'ve| have)? (?:just |already )?(?:studied|finished|completed|did|done|made|passed|failed|revised|gave|wrote)\b/i;

export const SUBJECTS =
  "computer science|political science|social science|social studies|environmental science|environmental studies|general knowledge|current affairs|business studies|data structures|machine learning|organic chemistry|english literature|english grammar|physical education|maths?|mathematics|physics|chemistry|biology|science|english|hindi|sanskrit|assamese|bengali|tamil|telugu|marathi|urdu|punjabi|gujarati|kannada|malayalam|odia|history|geography|civics|economics|accounts|accountancy|accounting|commerce|computers?|coding|programming|python|javascript|java|sociology|psychology|philosophy|statistics|algebra|geometry|calculus|trigonometry|literature|grammar|vocabulary|french|spanish|german|japanese|arabic|art|gk|evs|sst|reasoning|aptitude|polity|law|anatomy|physiology|pharmacology|electronics|mechanics|thermodynamics|botany|zoology|finance|marketing|astronomy|geology|ecology|microbiology|biochemistry|engineering drawing";
const FAMOUS = "neet|jee|upsc|ssc|gate|ielts|toefl|sat|gre|gmat|cat|cuet|clat|nda|cds|ctet|net|gcse|icse|cbse|bank po|class (?:10|12)|10th|12th";
/** Names that are written with a capital letter in the middle of a title. */
const cased = (name: string) => {
  const low = name.toLowerCase();
  if (new RegExp(`^(?:${FAMOUS}|gk|evs|sst)$`, "i").test(low)) return low.replace(/^[a-z]+$/, (w) => w.toUpperCase());
  return low
    .replace(/^(?:math|mathematics)$/, "maths")
    .replace(/\b(?:english|hindi|sanskrit|assamese|bengali|tamil|telugu|marathi|urdu|punjabi|gujarati|kannada|malayalam|odia|french|spanish|german|japanese|arabic|python|java|javascript)\b/g, upper);
};

const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DAY = new RegExp(
  `\\b(?:(?:on|by|from|before|until|till|for|this|next|coming|the|of) )*(?:day after tomorrow|today|tonight|tomorrow|${WEEKDAY}|\\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:${MONTH})|(?:${MONTH}) \\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}(?:st|nd|rd|th)|(?:next|this) (?:week|month|weekend)|(?:in|after) \\d{1,2} (?:days?|weeks?|months?))(?:'s)?\\b`,
  "gi"
);

export const ACTIVITY =
  "gym|homework|yoga|workout|exercise|exercising|meditation|walk|walking|run|running|jog|jogging|swimming|cycling|football|cricket|badminton|basketball|tennis|volleyball|dance|dancing|music|guitar|piano|singing|painting|drawing|reading|school|college|tuition|tuitions|coaching|class|classes|lecture|lectures|lab|office|meeting|meetings|shopping|groceries|laundry|cooking|cleaning|dishes|breakfast|lunch|dinner|nap|sleep|rest|bath|shower|assignment|project|coding|writing|prayer|prayers|puja|church|temple|mosque|movie|gaming|games|tv|dentist|doctor|haircut|errands|chores|journaling|skincare|gardening|office work|house work|housework";
export const IS_ACTIVITY = new RegExp(`\\b(?:${ACTIVITY})\\b`, "i");
const DOES = new RegExp(`^(?:${DOING})\\b(?=\\s\\S|$)`, "i");
/** One activity right after another, with nothing between them: "gym homework and reading". */
const TOUCHING = new RegExp(`\\b(gym|homework|yoga|workout|exercise|meditation|football|cricket|badminton|reading|tuition|school|college|laundry|shopping|breakfast|lunch|dinner|cooking|cleaning|nap|groceries)\\s+(?=(?:(?:${ACTIVITY})\\b(?! (?:class|practice))|(?:call|buy|pay|clean|cook|watch|play|study|finish|go|do|visit|meet|read|write|take|wash|send)\\s))(?!class|practice|work|project|assignment)`, "gi");

/** "Gym at 6 homework": something new starts after the time. */
const AFTER_TIME = new RegExp(`(\\b(?:at|till|until|to) \\d{1,2}(?::\\d\\d)?(?: ?[ap]m)?)\\s+(?=(?:${ACTIVITY}|(?:call|buy|pay|clean|cook|watch|play|study|finish|do|visit|meet|read|write|take|wash|send))\\b)`, "gi");

/** "Maths homework english essay and science project". */
const WORK = "homework|essay|project|assignment|report|presentation|speech|worksheet|practical";
const IS_WORK = new RegExp(`\\b(?:${WORK})\\b`, "i");
const NEXT_WORK = new RegExp(`\\b(${WORK})\\s+(?=(?:my |the |an? )?(?:${SUBJECTS}) (?:${WORK})\\b)`, "gi");

/** Only the words "exam" or "study plan", with nothing around them. */
const BARE = new RegExp(`^(?:(?:my|the|for|an?|i have|today'?s?) )*(?:(?:(?:${SUBJECTS}) )?(?:exams?|tests?)(?: (?:study|studies|preparation|prep|plan|schedule|revision|time|timetable))?|(?:exam )?(?:study|studies|studying|revision)(?: (?:time|plan|schedule|timetable|routine))?|(?:prepar(?:e|ing|ation)|study|studying|revise|revision|get ready|getting ready) (?:for )?(?:my |the |an? )?(?:(?:${SUBJECTS}) )?(?:exams?|tests?))$`, "i");
/** "I am free from 5 to 8", "I have only 1 hour". */
const FREE = /\b(?:i(?:'m| am| will be|'ll be) (?:only )?free|i(?:'ve| have)(?: got)?(?: only| just)? (?:about |around )?(?:\d+(?:\.5)?|an?|half an|one|two|three|four|five|six|a few|a couple of) (?:hours?|minutes?|mins?)|(?:only|just) (?:have )?(?:\d+|one|two|half an) (?:hours?|minutes?))\b/i;
const NO_TIME = /\b(?:do ?n'?t|do not|never|hardly|barely) (?:have|get|find) (?:any |enough |much |the )?time\b|\b(?:no|not enough|very little|so little|less|too little) time\b/i;
// --- Times in the sentence ---------------------------------------------------

const TIME = "\\d{1,2}(?::\\d{2})?(?: ?[ap]m)?|noon|midnight|lunch|dinner|breakfast|school|college|tuition|work|office|classes|class";
const AFTER: Record<string, number> = { breakfast: 9 * 60, lunch: 14 * 60, school: 16 * 60, college: 16.5 * 60, classes: 16.5 * 60, class: 16.5 * 60, tuition: 18.5 * 60, work: 18.5 * 60, office: 18.5 * 60, dinner: 20.75 * 60 };
const BEFORE: Record<string, number> = { breakfast: 8 * 60, school: 8 * 60, college: 9 * 60, work: 9 * 60, office: 9 * 60, lunch: 13 * 60, dinner: 20 * 60, tuition: 17 * 60 };
const PARTS: Record<string, [number, number]> = { morning: [8 * 60, 12.5 * 60], afternoon: [13 * 60, 17.5 * 60], evening: [17 * 60, NIGHT], night: [19 * 60, 23.5 * 60] };

const minutesOf = (said: string, date: string, world: World): number | null =>
  AFTER[said] ?? timeToMinutes(read(`x ${date === world.today ? "today" : "tomorrow"} at ${said}`, world).startTime);

/** The hours in which the person wants to do it. */
export function hoursIn(text: string, date: string, world: World): { from: number | null; until: number | null } {
  const at = (said: string | undefined) => (said ? minutesOf(said.toLowerCase(), date, world) : null);
  // "Not in the evening" leaves the hours before it.
  const not = text.match(/\bnot (?:in the |at |during the |this )?(morning|afternoon|evening|night)\b/i)?.[1].toLowerCase();
  if (not === "morning") return { from: 12 * 60, until: null };
  if (not === "afternoon") return { from: 17 * 60, until: null };
  if (not) return { from: null, until: not === "evening" ? 17 * 60 : 19 * 60 };
  // "I have school till 3" leaves the time after it.
  const away = text.match(new RegExp(`\\b(?:school|college|class(?:es)?|work|office|tuition|coaching|shift|busy|out)\\b[^,.]{0,18}?\\b(?:till|until|to|ends? at|finish(?:es)? at|over (?:at|by))\\s+(${TIME})\\b`, "i"));
  if (away) {
    const end = at(away[1]);
    if (end !== null) return { from: end + 30, until: null };
  }
  const span = text.match(new RegExp(`\\b(?:from|between) (${TIME}) (?:to|till|until|and) (${TIME})\\b`, "i"));
  if (span) {
    const from = at(span[1]);
    const to = at(span[2]);
    if (from !== null && to !== null) return { from, until: to <= from ? Math.min(to + 720, 24 * 60 - 15) : to };
  }
  const from = at(text.match(new RegExp(`\\b(?:after|from|starts?(?:ing)?(?: (?:it|them))?(?: (?:at|from|by|around))?|begin(?:ning)?(?: (?:at|from))?|not before|free (?:at|from)|at|around)\\s+(${TIME})\\b(?!\\s*(?:hours?|minutes?|sessions?|subjects?))`, "i"))?.[1]);
  const end = text.match(new RegExp(`\\b(?:till|until|before|by|end(?:ing)? (?:at|by)|finish(?:ed)? (?:at|by))\\s+(${TIME})\\b`, "i"))?.[1];
  let until = end ? (BEFORE[end.toLowerCase()] ?? at(end)) : null;
  if (from !== null && until !== null && until <= from) until = Math.min(until + 720, 24 * 60 - 15);
  if (from === null && until === null) {
    const part = text.match(/\b(?:in the|this|at|my|the|today|tomorrow|for) (morning|afternoon|evening|night)\b/i)?.[1] ?? (/\btonight\b/i.test(text) ? "night" : null);
    const hours = part && PARTS[part.toLowerCase()];
    if (hours && !(date === world.today && world.now + 45 > hours[1])) return { from: hours[0], until: hours[1] };
  }
  return { from, until };
}

// --- Reading the wish --------------------------------------------------------

interface Said {
  text: string;
  /** The sentence without days. */
  rest: string;
  day: string | null;
  examDay: string | null;
  exams: { name: string; day: string }[];
}

const NEAR = "(?:(?:is|are|will be|starts?|starting|begins?|coming|comes|held|scheduled|due|up|at school|at college|it'?s|and)\\s+)*";

/** Which day is the exam, and which day should be planned? */
export function days(text: string, world: World): Said | null {
  let [day, examDay]: (string | null)[] = [null, null];
  const exams: Said["exams"] = [];
  let rest = "";
  let from = 0;
  for (const m of text.matchAll(DAY)) {
    const parsed = read(m[0].replace(/'s$/, ""), world);
    if (!parsed.hasDate || parsed.badDate) continue;
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + m[0].length);
    const key = parsed.scheduledDate;
    if (key < world.today) return null;
    const upTo = before.match(new RegExp(`((?:\\S+\\s+){0,6})\\b(?:${EXAM}|${SHOW})\\b[\\s,]*${NEAR}$`, "i"));
    const next = after.match(new RegExp(`^\\s*(?:is |i(?:'ve| have)(?: got)? |there(?:'s| is) |we have |i got )?((?:[a-z&]+ ){0,4}?)(?:${EXAM}|${SHOW})\\b`, "i"));
    const working = /\b(?:prepar\w*|stud\w+|revis\w+|plan|schedule|timetable|for)\b/i;
    const told = next && !working.test(next[1]) && !/\b(?:because|since|so|and|but|i|make|create)\b/i.test(next[1]) && !/^\s*(?:prep|stud)/i.test(after);
    // "I have an exam today" is the exam. "Prepare for my exam today" is the work for it.
    const isExam = key === world.today ? (upTo && /\b(?:have|got|is|there'?s)\b/i.test(upTo[1]) && !working.test(upTo[1])) || (told && /^\s*(?:is|i|there|we)\b/i.test(after)) : upTo || told;
    if (isExam) {
      examDay ??= key;
      exams.push({ name: examName(upTo ? `${upTo[1].split(HAS_EXAM).at(-1)}exam` : after), day: key });
    }
    else day ??= key;
    rest += `${text.slice(from, m.index)} `;
    from = m.index + m[0].length;
  }
  rest += text.slice(from);
  return { text, rest: rest.replace(/\s+/g, " ").trim(), day, examDay, exams };
}

/** "Maths exam", "board exams". Empty when it only says "an exam". */
export function examName(rest: string): string {
  const m = rest.match(new RegExp(`((?:[a-z0-9'&-]+ ){0,3})\\b(${EXAM}|${SHOW})\\b`, "i"));
  if (!m) return "";
  const own = m[1]
    .toLowerCase()
    .split(" ")
    .filter(Boolean);
  const start = own.findLastIndex((w) =>
    /^(?:a|an|my|the|our|this|that|for|to|of|have|has|having|got|and|is|am|are|with|in|about|i|me|some|big|important|next|upcoming|coming|study|studying|revise|preparing|prepare|preparation|plan|planning|make|schedule|timetable|help|pass|so|no|any|give|giving|tough|hard|difficult|his|her|their|first|very|routine|tomorrow|today|two|three|four|five|six|\d|many|several|all|both)$/.test(w)
  );
  const noun = m[2].toLowerCase().replace(/^examinations?$/, "exam");
  return [...own.slice(start + 1).map(cased), noun].join(" ");
}

export const subjectsIn = (text: string) => {
  const found = [...text.matchAll(new RegExp(`\\b(?:${SUBJECTS})\\b`, "gi"))].map((m) => cased(m[0]));
  return [...new Set(found)].slice(0, 6);
};

/** "4 hours", "a couple of hours", "all day". */
function totalIn(text: string): number | null {
  if (/\b(?:a )?couple(?: of)? hours\b/i.test(text)) return 120;
  if (/\b(?:a )?few hours\b/i.test(text)) return 180;
  if (/\bstudy(?:ing)? (?:for )?(?:the )?(?:all|whole|full|entire) day\b|\b(?:all|whole|full) day stud/i.test(text)) return 360;
  return lengthIn(text)?.minutes ?? null;
}
const EACH = /\b(\d{1,3}(?:\.5)?) ?(hours?|hrs?|minutes?|mins?)(?: (?:for )?(?:each|every|per)\b(?: (?:subject|session|block|one))?| (?:sessions?|blocks?))|\b(?:each|every (?:subject|session)|sessions? of|blocks? of)(?: for)? (\d{1,3}(?:\.5)?) ?(hours?|hrs?|minutes?|mins?)\b/i;
const eachIn = (text: string) => {
  const m = text.match(EACH);
  if (!m) return null;
  const minutes = Number(m[1] ?? m[3]) * (/^h/i.test(m[2] ?? m[4]) ? 60 : 1);
  return minutes >= 10 && minutes <= 180 ? { minutes, rest: text.replace(m[0], " ") } : null;
};

const NOTHING =
  /^(?:(?:a |the |my )?(?:lots? of |so much |too much |much |many |some |all |other |important )*(?:work|works|tasks?|things?|stuff|to do|everything|plan|plans|day|schedule|time|it|them|this|that|free|busy|much|exam|exams|test))?$/i;

/** What should happen on that day: "gym at 6, homework and call mom". */
export function thingsIn(rest: string, date: string, world: World): PlanItem[] {
  const plain = rest
    // Browsers often write "gym" as "Jim".
    .replace(/(?<!\b(?:call|meet|with|to|for|from|and|email|text|visit|see|ask|tell) )\bjim\b(?!'s)/gi, "gym")
    .replace(new RegExp(ASKS_NOUN.source, "gi"), " ; ")
    .replace(new RegExp(ASKS_END.source, "i"), " ")
    .replace(/\b(?:plan|organi[sz]e|arrange|manage) my (?:time|work|morning|afternoon|evening|night)\b/gi, " ; ")
    .replace(/\b(?:after that|and then|then|plus|also|as well as)\b/gi, " ; ")
    .replace(/\b(?:because|since|so|but|where|which|that) (?=i\b)/gi, " ; ")
    .replace(/\b(?:plan|schedule|arrange|organi[sz]e|give|get|set|put)(?: me| in)? (?=(?:for |about )*\d)/gi, " ; ")
    .replace(/^(?:please )?(?:plan|organi[sz]e|arrange)(?: out)?(?: my| the)?(?: weekend)?(?: for me| please)*(?=$|,| (?:i|i'm|we|with|and|because|so|where)\b)/i, " ; ")
    .replace(/\b(?:divide|split|break(?: down| up)?) (?:my |the |up )*(?:day|time|evening|morning|afternoon|hours?) (?:between|into|for|with|in)\b/gi, " ; ")
    // "Two meetings at 10 and 3" are two things.
    .replace(/\b(?:(?:two|three|2|3|some|a few) )?(meeting|class|call|lecture|session|appointment)(?:e?s)? at (\d{1,2}(?::\d\d)?(?: ?[ap]m)?)((?:(?:,| and|, and) (?:at )?\d{1,2}(?::\d\d)?(?: ?[ap]m)?)+)\b/gi, (_, what: string, one: string, more: string) => [one, ...(more.match(/\d{1,2}(?::\d\d)?(?: ?[ap]m)?/gi) ?? [])].map((t) => ` ; ${what} at ${t.trim()} ; `).join(""))
    .replace(NEXT_WORK, "$1 ; ")
    .replace(AFTER_TIME, "$1 ; ")
    .replace(TOUCHING, "$1 ; ");
  const items: PlanItem[] = [];
  for (const piece of plain.split(/[;,\n]|\s(?:and|&)\s|\.\s/i)) {
    let text = piece.trim();
    for (let before = ""; before !== text; ) {
      before = text;
      text = text
        .replace(/^(\d+(?:\.5)? (?:hours?|minutes?|mins?)) of (?=\S)/i, "$1 ")
        .replace(/^(?:(?:short |small |little )?breaks? for(?= [a-z])|for|with|of|to|i|i'm|i'll|i've|we|have|has|got|want|wanna|need|needs|must|should|will|would|like|love|do|doing|my|the|a|an|be|am|is|are|going|include|including|includes|in it|it|please|so|some|just|there|me|day|on|in|at|today|tomorrow|also|and|then|things?|tasks?|such as|as|get)\s+(?=\S)/i, "")
        .replace(/^(?:this|in the) (?:morning|afternoon|evening|night)\s+(?=(?:i|we)\b)/i, "")
        .replace(/\s+(?:(?:and|so|please|now|then) )*(?:i (?:want|need|would like)(?: you)?|okay|ok|well|can you|could you|will you|would you|help me|let'?s|you should|you)(?: to| and| please| so)*$/i, "")
        .replace(/\s+(?:and|for|to|with|in|on|at|it|please|too|also|as well|today|in it)$/i, "")
        .trim();
    }
    // "Go" was the only useful word in "have to go gym".
    if (NOTHING.test(text)) continue;
    const activity = !HAS_EXAM.test(text) && (IS_ACTIVITY.test(text) || IS_WORK.test(text) || (DOES.test(text) && !/^(?:plan|make|prepare|organi[sz]e|get|give|complete it|finish it)\b(?! \w+ing\b)/i.test(text)));
    if (!activity && !STUDY.test(text) && !subjectsIn(text).length) continue;
    // "Sleep by 11" is at 11 at night.
    const bed = text.match(/^(sleep|go to (?:sleep|bed)|be in bed) (?:by|before|at) (\d{1,2})(?::(\d\d))?(?: ?pm)?$/i);
    if (bed && Number(bed[2]) >= 7 && Number(bed[2]) <= 11) {
      items.push({ title: "Go to sleep", length: 30, at: (Number(bed[2]) + 12) * 60 + Number(bed[3] ?? 0), study: false });
      continue;
    }
    const till = text.match(new RegExp(`^(.+?)\\s+(?:is )?(?:till|until|ends? at|up to)\\s+(${TIME})$`, "i"));
    // "At 10" is in the morning when the day has not begun yet.
    const parsed = read(`${till ? till[1] : text}${date === world.today ? "" : " tomorrow"}`, world);
    if (!parsed.hasTitle) continue;
    const name = parsed.title.replace(/^(?:my|the|a|an)\s+/i, "");
    const end = till ? minutesOf(till[2].toLowerCase(), date, world) : timeToMinutes(parsed.endTime);
    const last = items.at(-1);
    // "Wake up at 6 study till 8": it starts when the one before ends.
    const start = till && last?.at != null && end !== null && last.at + last.length < end ? last.at + last.length : till ? Math.max(8 * 60, date === world.today ? quarter(world.now) : 0) : timeToMinutes(parsed.startTime);
    const study = STUDY.test(name) || (subjectsIn(name).length > 0 && !activity);
    items.push({
      title: upper(study ? studyItem(name) : name),
      length: /^(?:wake|get) up\b/i.test(name) ? 15 : start !== null && end !== null && end > start ? end - start : (parsed.durationMinutes ?? usualLength(name)),
      at: start !== null && (!till || (end !== null && end > start)) ? start : null,
      study,
    });
  }
  return items.slice(0, 10);
}
const studyItem = (name: string) => {
  const subjects = subjectsIn(name);
  if (HAS_EXAM.test(name)) return `Study for ${examName(name) || "exam"}`;
  return subjects.length ? `Study ${list(subjects)}` : name;
};

/** Work that is not about an exam, and the steps that lead through it. */
const STEPS: [RegExp, string[]][] = [
  [/\bhomework\b/i, ["the hardest part first", "the rest", "check it"]],
  [/\bassignments?\b/i, ["read it and make a list", "the main part", "finish and check"]],
  [/\b(?:presentation|seminar)\b/i, ["write the main points", "make the slides", "practise aloud"]],
  [/\b(?:speech|debate)\b/i, ["write the main points", "write it out", "practise aloud"]],
  [/\binterview\b/i, ["learn about the place", "likely questions and answers", "practise aloud"]],
  [/\bcompetition\b/i, ["what to practise", "practise", "practise once more"]],
  [/\b(?:essay|report|article)\b/i, ["collect ideas and make an outline", "write it", "read it again and correct it"]],
  [/\bprojects?\b/i, ["list the steps", "the main part", "finish and check"]],
];

/** Does the sentence ask for a plan, in whatever words? */
export function asksForPlan(message: string): boolean {
  const text = tidy(message);
  return !OTHER.test(text) && !PAST.test(text) && asking(text);
}

export const tidy = (message: string) =>
  tidySpeech(message)
    .replace(/[?!]+/g, " ")
    .replace(/\btime[ -]table\b/gi, "timetable")
    .replace(/\btodays\b/gi, "today's")
    .replace(/\btomorrows\b/gi, "tomorrow's")
    .replace(/\b(?:tommorow|tomorow|tommorrow|tmrw|tmr)\b/gi, "tomorrow")
    .replace(/\bexamination\b/gi, "exam")
    // "I have a physics paper on Wednesday."
    .replace(new RegExp(`\\b((?:${SUBJECTS}|board|final|unit|half[ -]yearly|annual|term) )papers?\\b(?! (?:bag|clip|on the))`, "gi"), "$1exam")
    .replace(/\s+/g, " ")
    .trim();

/** Trips and parties need steps on the days before. */
const EVENTS: { say: RegExp; steps: string[] }[] = [
  { say: /\b(?:picnic|outing|day out)\b/i, steps: ["Choose the place", "Invite everyone", "Buy snacks and drinks", "Pack the bag"] },
  { say: /\b(?:guests?|visitors?|relatives)\b/i, steps: ["Choose what to cook", "Buy food and drinks", "Tidy the rooms", "Get everything ready"] },
  { say: /\b(?:trip|tour|vacation|holiday|journey|travel)\b/i, steps: ["Book the travel", "Book a place to stay", "Write a packing list", "Pack the bags"] },
  { say: /\b(?:party|birthday|wedding|anniversary|celebration|function|get[ -]together|farewell|reception)\b/i, steps: ["Make the guest list", "Choose the place and the food", "Invite everyone", "Buy what is missing", "Get everything ready"] },
];

/** The steps towards a trip or a party, spread over the days before it. */
export function event(name: string, day: string, world: World): Turn {
  const kind = EVENTS.find((e) => e.say.test(name)) ?? EVENTS.at(-1)!;
  const left = daysBetween(world.today, day);
  if (left < 0) return { reply: "That day has passed. Which day do you mean?", memory: { waiting: { for: "event-day", name } } };
  const near = left <= 1 || kind.steps.length > left * 2;
  const steps = near ? kind.steps.slice(-Math.max(1, left * 2)) : kind.steps;
  const taken: Record<string, { from: number; to: number }[]> = {};
  const rows = steps.flatMap((title, i) => {
    const wanted = i === steps.length - 1 ? Math.max(0, left - 1) : Math.floor((i * Math.max(0, left - 1)) / steps.length);
    for (let n = wanted; n <= left; n++) {
      const date = addDays(world.today, n);
      const [at] = starts(date, 30, 18 * 60, world, taken[date] ?? []);
      if (at === undefined) continue;
      (taken[date] ??= []).push({ from: at, to: at + 30 + BREAK });
      return [{ title, date, at }];
    }
    return [];
  }).sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
  const [known] = best(words(name), world.tasks.filter((t) => isOpen(t) && t.scheduled_date === day));
  return offer(
    {
      lead: `Here are the steps for "${name}" ${onDay(day, world.today)}:`,
      done: `Done! ${count(rows.length, "step")} and "${name}" are in your plan.`,
      rows,
      length: 30,
      study: false,
      extra: known ? [] : [{ ...newTask(name, day, null, 60, world), category: "Personal", color_label: "plum", priority: "high" }],
    },
    world
  );
}

/** Fixed small routines for the two ends of the day. */
function routine(text: string, said: string | null, world: World): Turn | null {
  const m = text.match(/\b(morning|evening|night|bedtime)(?: time)? routine\b/i);
  if (!m) return null;
  const early = /morning/i.test(m[1]);
  const date = said ?? (early ? (world.now < 6 * 60 ? world.today : addDays(world.today, 1)) : world.now < 20 * 60 ? world.today : addDays(world.today, 1));
  const items: PlanItem[] = (early
    ? [["Wake up and drink water", 390, 15], ["Stretch or take a short walk", 405, 30], ["Wash up and have breakfast", 435, 45], ["Look at the plan for the day", 480, 15]]
    : [["Tidy up and pack for tomorrow", 1230, 30], ["Read a few pages, without a screen", 1260, 30], ["Lights out", 1320, 30]]
  ).map(([title, at, length]) => ({ title: String(title), at: Number(at), length: Number(length), study: false }));
  return propose({ ...EMPTY, kind: "things", date, items, name: early ? "morning routine" : "evening routine" }, world);
}

export const EMPTY: DayPlan = { kind: "study", date: "", name: "", subjects: [], length: 60, minutes: null, many: null, from: null, until: null, exam: null, items: [] };

/** "I need to study but I also have football at 6" is about two things to do. */
export const BUT = /,? but (?:i )?(?:also )?(?=(?:have|need|want|must)\b)(?!(?:have|need) (?:no|not|only|little|less|to be|never|nothing)\b)/i;

/**
 * The plan somebody asks for in a loose sentence, or null when it is about something else.
 * @param strict Only when the sentence really asks for a plan.
 */
export function planWish(message: string, world: World, strict = false): Turn | null {
  // "How do I plan my day?": the main assistant just does it.
  const text = strict ? tidy(message) : tidy(message).replace(/^how (?:do|can|should|to) (?:i )?(?:best |better )?(?=(?:plan|organi[sz]e|manage|arrange|make|create)\b)/i, "")
    .replace(/^(?:tell|show|teach) me (?=(?:what|how) (?:to|should|do i|can i)\b)/i, "")
    // "My day is a mess, fix it."
    .replace(/^(?:my |the )?(?:whole )?(?:day|schedule|plan|timetable|routine)(?: today)? (?:is|looks|has become) (?:so |very |really |too |all |a |such |totally |completely )*(?:mess(?:y|ed up)?|chaos|chaotic|(?:un|dis)organi[sz]ed|out of control|all over the place)\b.*$/i, "plan my day")
    // "I am weak in chemistry, help me prepare it."
    .replace(new RegExp(`\\b(?:i(?:'m| am) )?(?:so |very |really |a bit |quite )*(?:weak|bad|poor|not (?:so |very )?good|struggling|behind) (?:in|at|with) (?:my )?((?:${SUBJECTS})(?:(?:,| and|, and) (?:${SUBJECTS}))*)\\b(?:,? (?:so |and |please |can you |could you )*help me(?: (?:to |with |in )?(?:prepare|study|learn|improve|it|this|that|them|for it))*)?`, "i"), "help me study $1")
    .replace(/\bwake(?: me)? up early\b(?! at)((?: tomorrow| today| on \w+day)?)(?: and(?= [a-z]))?/i, "wake up at 6 am$1")
    .replace(/\bmy (?:work(?:ing)?(?: from home)?|office|school|college|off|free|holiday|busy|lazy|normal|usual) day\b/i, "my day")
    .replace(BUT, " and i ")
    .replace(/\b(?:make|create|give me|do) (?:my |a )?weekend plan\b/i, "plan the weekend")
    .replace(/\bplan my morning$/i, (all) => (world.now > 11 * 60 ? "plan my day tomorrow" : all))
    // Said on a Sunday, "my Sunday" is today.
    .replace(new RegExp(`\\bmy ${new Date(`${world.today}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" })}\\b`, "i"), "my day today");
  if (!strict && /^(?:don'?t|do not|please don'?t) (?:plan|add|schedule|put|make) (?:anything|any plans?|me anything)\b/i.test(text)) {
    const on = days(text, world)?.day ?? world.today;
    return { reply: `Okay, I add nothing ${onDay(on, world.today)}. Enjoy the free time!`, choices: on === world.today ? ["Clear my day"] : [], memory: {} };
  }
  const bare = !strict && BARE.test(text);
  if (!strict && /^(?:my |a )?(?:time ?table|schedule|day plan)$/i.test(text)) return planDay("plan my day", world, true);
  if (!strict && /^(?:call|email|text|buy|pay|book)\b/i.test(text) && !/\?/.test(message)) {
    const run = inOneBreath(text, world);
    if (run) return run;
  }
  if ((text.split(" ").length < 2 && !bare) || text.length > 400 || OTHER.test(text) || MEDICAL.test(text)) return null;
  if (!strict && /^(?:i(?:'m| am| have)|today|tomorrow|it'?s)\b.*\b(?:busy|packed|hectic)\b/i.test(text)) {
    const on = days(text, world)?.day ?? world.today;
    return {
      reply: `Then let's put it in order. What do you have ${onDay(on, world.today)}? Tell me all of it in one go, like "meeting at 4, meeting at 6 and homework", and I find a time for everything.`,
      choices: ["Clear my day", "What do I have today?"].filter(() => on === world.today),
      memory: { waiting: { for: "things", date: on } },
    };
  }
  const worried = HAS_EXAM.test(text) && WORRY.test(text);
  if (PAST.test(text) && !worried) return null;
  const asks = asking(text) || (!strict && ASKS_SPLIT.test(text));
  const exam = HAS_EXAM.test(text);
  const studies = exam || STUDY.test(text) || Boolean(famous(text));
  const party = /\b(?:plan|organi[sz]e|arrange)\b/i.test(text) ? EVENTS.find((e) => e.say.test(text)) : undefined;
  const train = /\b(?:plan|organi[sz]e|arrange|make|create|give|suggest)\b.*\b(?:workout|exercise|training|gym) ?(?:session|plan|routine|schedule|time)?\b/i.test(text) && text.split(" ").length <= 8;
  const task = STEPS.find(([say]) => say.test(text));
  const soon = exam && !/\bi(?:'m| am) (?:all |fully |so )?ready\b/i.test(text) && (/\b(?:near|nearby|soon|around the corner|approaching|coming(?: up)?|starting|start)\b.*\b(?:plan|help|prepare|ready|study|studies|need|want|do)\b/i.test(text) || (READY.test(text) && /\b(?:i|i'm|need|have|must|be|get)\b/i.test(text) && days(text, world)?.examDay));
  const little = STUDY.test(text) && (FREE.test(text) || NO_TIME.test(text));
  // "Plan my meals", "plan my cleaning tomorrow".
  const single = !strict && !train && text.match(/^(?:please )?(?:plan|organi[sz]e|arrange) (?:my |some |out |all |the )+(.+)$/i);
  const plain = single ? (days(single[1], world)?.rest ?? "") : "";
  const meals = /^(?:meals?|food|diet|eating)(?: (?:times?|plan))?$/i.test(plain);
  const chore = new RegExp(`^(?:${ACTIVITY})$`, "i").test(plain) && !/^(?:homework|assignment|project|work|meetings?)$/i.test(plain);
  const wants = meals || chore || bare || (!strict && (soon || little || (task && (PLEA.test(text) || ASKS_HELP.test(text))))) || asks || (!strict && (party || train)) || (!strict && ((studies && (ASKS_HELP.test(text) || ASKS_ADVICE.test(text) || (exam && PLEA.test(text)))) || worried));
  if (strict && !asks) return null;

  const when = days(text, world);
  if (!when) return null;
  const { rest, day, examDay } = when;
  const each = eachIn(rest);
  const minutes = totalIn(each?.rest ?? rest) ?? (NO_TIME.test(text) ? 60 : null);
  const subjects = subjectsIn(rest);
  const date = day ?? world.today;
  const timed = read(text, world).startTime !== null;
  // "Schedule english homework for tonight at 8" is one thing at one time.
  if (timed && !ASKS_NOUN.test(text) && /\b(?:study|revise|revision) with \w+/i.test(text)) return null;
  if (timed && !ASKS_NOUN.test(text) && !ASKS_END.test(text) && !ASKS_HOURS.test(text) && /\bschedule\b/i.test(text)) return null;

  if (!wants) {
    const run = strict ? null : inOneBreath(text, world) ?? inTurn(text, world);
    if (run) return run;
    if (!strict && !examDay && BUT.test(tidy(message))) {
      const both = thingsIn(rest, date, world).map((item) => ({ ...item, title: item.title.replace(/ too$/i, "") }));
      if (both.length > 1 && both.every((item) => item.study || IS_ACTIVITY.test(item.title) || DOES.test(item.title) || IS_WORK.test(item.title))) {
        return propose({ ...EMPTY, kind: "things", date, items: both.flatMap(inHours) }, world);
      }
    }
    // "Study from 5 to 8" is too long for one block.
    const span = strict || examDay || !/\b(?:study|studying|revise)\b.*\b(?:from|between) \d/i.test(text) ? null : hoursIn(rest, date, world);
    if (span && span.from !== null && span.until !== null && span.until - span.from >= 150 && (day !== null || span.from > world.now) && !thingsIn(rest, date, world).some((item) => !item.study)) {
      return propose({ ...EMPTY, date, subjects, name: exam ? examName(rest) : "", from: span.from, until: span.until, minutes: span.until - span.from }, world);
    }
    // "Finish my homework before dinner".
    const early = strict || day || exam ? null : text.match(new RegExp(`^(?:(?:i|we) (?:want|need|have|must|should)(?: to)? |let me |help me(?: to)? )?((?:finish|complete|do|write|clean|submit) (?:all )?(?:my |the )?[a-z ]{3,30}?) (?:before|by) (?:${TIME})(?: today)?$`, "i"));
    const by = early ? hoursIn(rest, date, world).until : null;
    if (early && by !== null && by > world.now + 30) return propose({ ...EMPTY, kind: "things", date, until: by, items: [{ title: upper(early[1]), at: null, length: usualLength(early[1]), study: false }] }, world);
    // "I'm preparing for an exam", "study physics and maths today", "I have to study 4 hours".
    if (!strict && examDay && !timed && daysBetween(world.today, examDay) > 1 && /^(?:(?:i|we) (?:want|need|have|must|should)(?: to)? |let me |let's )?(?:study|prepare|revise|practi[sc]e|get ready) for\b/i.test(text)) {
      return towards("Study", upper(examName(rest) || "exam"), examDay, false, world, { subjects: subjects.length > 1 ? subjects : [] });
    }
    const verb = STUDY.test(text) || (READY.test(text) && exam && !/\bi(?:'m| am) (?:all |fully |so )?ready\b/i.test(text));
    const mine = /\b(?:i|i'm|we|need|have|want|must|let's)\b/i.test(text);
    const long = minutes !== null && minutes >= 90;
    if (!verb || timed || examDay || /\b(?:in the|this) (?:morning|afternoon|evening|night)\b|\btonight\b/i.test(text)) return null;
    if (!(subjects.length > 1 || long || (exam && mine && (day === null || day === world.today)))) return null;
    if (thingsIn(rest, date, world).some((item) => !item.study)) return null;
  }

  const made = routine(text, day, world);
  if (made) return made;
  const { from, until } = hoursIn(/\btonight\b/i.test(text) ? `${rest} tonight` : rest, date, world);
  const base: DayPlan = { ...EMPTY, date, subjects, length: each?.minutes ?? (NO_TIME.test(text) ? 30 : 60), minutes, from, until };

  if (meals) {
    const all = ([["Breakfast", 480], ["Lunch", 780], ["Dinner", 1200]] as const).map(([title, at]) => ({ title, at, length: 30, study: false }));
    const left = date === world.today ? all.filter((i) => i.at > world.now + 5) : all;
    return propose({ ...EMPTY, kind: "things", date: left.length ? date : addDays(world.today, 1), items: left.length ? left : all, name: "meal plan" }, world);
  }
  if (chore && !timed) return propose({ ...base, kind: "things", minutes: null, items: [{ title: upper(plain), at: null, length: usualLength(plain), study: false }], name: "" }, world);

  // A day with other things in it.
  const things = /\b(?:week|month)\b/i.test(text) ? [] : thingsIn(rest, date, world);
  const own = STEPS.find(([say]) => say.test(text));
  const others = things.filter((item) => !item.study && !(own && own[0].test(item.title)));
  if (when.exams.length > 1 && new Set(when.exams.map((e) => e.day)).size > 1) return severalExams(when.exams, world);

  const list = (ASKS_NOUN.test(text) || /\b(?:plan|organi[sz]e|arrange|manage) my (?:time|work|morning|afternoon|evening|night)\b/i.test(text) || ASKS_DAY.test(text) || GIVES_HOURS.test(text) || ASKS_SPLIT.test(text) || ASKS_HOURS.test(text) || ASKS_END.test(text)) && (others.length > 0 || (things.length > 1 && !studies));
  if (list) return propose({ ...base, kind: "things", items: things.flatMap(inHours), minutes: null, from: things.some((i) => i.at !== null) ? null : from, name: /\b(?:then|after that)\b/i.test(text) ? "in turn" : "" }, world);

  // A "study plan" for a presentation is about the presentation.
  const learns = exam || Boolean(famous(text)) || STUDY.test(text.replace(/\bstud(?:y|ies) (?=(?:plan|schedule|timetable|routine)\b)/gi, ""));
  if (own ? learns : studies || subjects.length) {
    const name = exam ? examName(rest) : famous(rest);
    const known = exam ? knownExam(name, subjects, world) : null;
    const goal = /^(?:exams?|tests?|)$/.test(name) && subjects.length === 1 && exam ? `${subjects[0]} ${name || "exam"}` : name;
    const on = examDay ?? known?.scheduled_date ?? null;
    const title = known?.title ?? (exam ? upper(goal || "exam") : "");
    const plan: DayPlan = { ...base, kind: "study", name: goal, exam: on ? { title, day: on, known: Boolean(known) } : null };
    // The whole way to the exam, unless one day was asked for.
    if (on && day === null && daysBetween(world.today, on) > 1 && minutes === null && !/\b(?:my day|day plan|schedule)\b/i.test(text)) {
      return towards("Study", title, on, Boolean(known), world, { subjects: subjects.length > 1 ? subjects : [] });
    }
    return propose(plan, world);
  }

  if (own) {
    const due = examDay ?? (day && day !== world.today && /\b(?:due|submit|submission|deadline|before|by|in \w+ days)\b/i.test(text) ? day : null);
    const named = rest.match(new RegExp(`((?:[a-z]+ )?)(${own[0].source})`, "i"));
    const first = named?.[1].trim().toLowerCase() ?? "";
    const name = `${/^(?:|my|the|a|an|for|plan|of|this|our|to|on|with|make|and|have|study|do|is|schedule|manage|organi[sz]e|arrange)$/.test(first) ? "" : `${first} `}${named?.[2].toLowerCase() ?? "work"}`.trim();
    if (due && daysBetween(world.today, due) > 1) return towards(new RegExp(SHOW, "i").test(name) ? "Prepare" : "Work", upper(name), due, false, world);
    return propose({ ...base, kind: "steps", name, date: due ? world.today : date, exam: due ? { title: upper(name), day: due, known: false } : null }, world);
  }

  if (party && !timed) {
    const named = rest.match(/\b(?:plan|organi[sz]e|arrange)(?: out)?(?: (?:a|an|my|the|our|for|me|us))* (.+)$/i)?.[1].replace(/\b(?:please|for me|with me)\b.*$/i, "").replace(/\s+(?:on|for|in|at)$/i, "").trim();
    const name = named && named.split(" ").length <= 6 ? upper(named) : null;
    if (name) {
      return day
        ? event(name, day, world)
        : { reply: `Nice! Which day is "${name}"? Then I plan the steps before it.`, choices: ["This weekend", "In 2 weeks"], memory: { waiting: { for: "event-day", name } } };
    }
  }

  if (train && !timed) {
    const early = /\bmorning\b/i.test(text);
    const on = day ?? (early && world.now > 9 * 60 ? addDays(world.today, 1) : world.today);
    const [at] = starts(on, 45, early ? 480 : 17.5 * 60, world);
    const items = at === undefined ? [] : [["Warm up", 10], ["Workout: main part", 25], ["Stretch and drink water", 10]].map(([title, length], i) => ({ title: String(title), length: Number(length), at: at + [0, 10, 35][i], study: false }));
    if (items.length) return propose({ ...EMPTY, kind: "things", date: on, items, name: "workout plan" }, world);
  }

  // It asks for a day, and the rest of the sentence says nothing to put in it.
  return asks && !timed && /\b(?:day|schedule|timetable|routine|planning|everything|work|time|weekend|all of (?:it|this))\b/i.test(text) ? planDay(text, world, true) : null;
}

/** Three hours of study become three sessions, with breaks between them. */
const inHours = (item: PlanItem): PlanItem[] =>
  item.study && item.at === null && item.length > 120
    ? Array.from({ length: Math.ceil(item.length / 60) }, (_, i) => ({ ...item, length: Math.min(60, item.length - i * 60) }))
    : [item];

/** "I want to wake up at 6 study till 8 and go to school": speech has no commas. */
function inOneBreath(text: string, world: World): Turn | null {
  const when = days(text, world);
  if (!when || when.examDay || when.rest.search(AFTER_TIME) < 0) return null;
  const date = when.day ?? world.today;
  const items = thingsIn(when.rest, date, world);
  return items.length > 1 && items.some((i) => i.at !== null) ? propose({ ...EMPTY, kind: "things", date, items }, world) : null;
}

/** "Study physics, then take rest, then maths": one after the other, each with its time. */
function inTurn(text: string, world: World): Turn | null {
  if (!STUDY.test(text) || !/\bthen\b/i.test(text)) return null;
  const when = days(text, world);
  if (!when || when.examDay) return null;
  const date = when.day ?? world.today;
  const items = thingsIn(when.rest, date, world);
  return items.length > 1 && items.every((i) => i.at === null) ? propose({ ...EMPTY, kind: "things", date, items: items.flatMap(inHours), name: "in turn" }, world) : null;
}

/** Exams on different days: every day has one session, for the next ones to come. */
function severalExams(said: Said["exams"], world: World): Turn {
  const exams = said.slice(0, 8).sort((a, b) => a.day.localeCompare(b.day));
  const first = freeTime(world.today, world, [], 60).length && world.now < 19 * 60 ? 0 : 1;
  const rows: Row[] = [];
  const many = exams.map(() => 0);
  for (let n = first; n < daysBetween(world.today, exams.at(-1)!.day) && rows.length < 14; n++) {
    const date = addDays(world.today, n);
    // The day before an exam is for that exam. Before that, the one that had the least time.
    const next = exams.findIndex((e) => e.day === addDays(date, 1));
    const open = exams.map((_, i) => i).filter((i) => exams[i].day > date);
    const i = next >= 0 ? next : open.sort((a, b) => many[a] - many[b] || a - b)[0];
    const [at] = starts(date, 60, 17 * 60, world);
    if (i === undefined || at === undefined) continue;
    many[i]++;
    rows.push({ date, at, title: `Study for ${exams[i].name}` });
  }
  const own = exams.filter((e) => !world.tasks.some((t) => isOpen(t) && t.scheduled_date === e.day && HAS_EXAM.test(t.title)));
  return offer(
    {
      lead: `Here is a plan for your ${exams.length} exams, {each} a day:`,
      done: `Done! ${count(rows.length, "session")}${own.length ? " and your exams" : ""} are in your plan. You can do it!`,
      rows,
      length: 60,
      study: true,
      tail: own.length ? `I also write down ${list(own.map((e) => `"${upper(e.name)}" (${shortDay(e.day, world.today)})`))}.` : "",
      extra: own.map((e) => ({ ...newTask(upper(e.name), e.day, null, 60, world), category: "Study", color_label: "cobalt", priority: "high" })),
    },
    world
  );
}

/** "Cancel my study plan" and "move my study to tomorrow" are about all its sessions. */
export function wholePlan(message: string, world: World): Turn | null {
  const text = tidy(message);
  const m = text.match(/^(cancel|delete|remove|clear|drop|move|shift|postpone|push) (?:all )?(?:of )?(?:my |the |today's |tomorrow's )*(study|studies|studying|revision|exam|homework|project|workout)(?: (?:plan|schedule|timetable|sessions?|time|blocks?))?(?: (?:for |on |to |until |till )*(.*))?$/i);
  if (!m) return null;
  const say = /^(?:stud|rev|exam)/i.test(m[2]) ? /^(?:study|practise|quick review of everything|look at your notes)\b/i : new RegExp(`^${m[2]}: `, "i");
  const moves = /^(?:move|shift|postpone|push)$/i.test(m[1]);
  const when = m[3] ? read(m[3], world) : null;
  if (when && (!when.hasDate || when.badDate || when.hasTitle || when.startTime || when.scheduledDate < world.today)) return null;
  const coming = world.tasks.filter((t) => isOpen(t) && t.scheduled_date >= world.today && say.test(t.title)).sort(inOrder(world));
  const that = moves ? coming.filter((t) => t.scheduled_date === (coming[0]?.scheduled_date ?? "")) : when ? coming.filter((t) => t.scheduled_date === when.scheduledDate) : coming;
  const whole = /\b(?:plan|schedule|timetable|sessions?|blocks?)\b/i.test(text);
  if (!that.length && whole) return { reply: `I can't find ${say.test("study") ? "study sessions" : `${m[2].toLowerCase()} steps`} in your plan${when && !moves ? ` ${onDay(when.scheduledDate, world.today)}` : ""}.`, choices: ["What do I have today?", "What do I have this week?"], memory: {} };
  if (that.length < (whole ? 1 : 2) || (moves && !when)) return null;
  const [one, some] = [count(that.length, say.test("study") ? "study session" : `${m[2].toLowerCase()} step`), that.map((t) => t.id)];
  const to = when?.scheduledDate;
  return {
    reply: moves ? `Shall I move your ${one} to ${dayName(to!, world.today)}?` : `Shall I delete your ${one}${when ? ` ${onDay(to!, world.today)}` : ""}?`,
    show: some,
    choices: [moves ? "Yes, move them" : "Yes, delete them", NO],
    memory: {
      about: some,
      waiting: {
        for: "yes",
        actions: that.map((t): Action => (moves ? { do: "change", id: t.id, patch: { scheduled_date: to! } } : { do: "delete", id: t.id })),
        reply: moves ? `Done! Your ${one} ${that.length === 1 ? "is" : "are"} planned for ${dayName(to!, world.today)}.` : `Done! I deleted your ${one}.`,
        no: "Okay, I left your plan as it is.",
      },
    },
  };
}

const famous = (rest: string) => {
  const m = rest.match(new RegExp(`\\bfor (?:the |my )?(${FAMOUS})\\b`, "i")) ?? rest.match(/\b(neet|jee|upsc|ssc|ielts|toefl|gmat|cuet|clat)\b/i);
  return m ? cased(m[1]) : "";
};

/** The exam may be in the plan already. */
function knownExam(name: string, subjects: string[], world: World) {
  const coming = world.tasks.filter((t) => isOpen(t) && t.scheduled_date > world.today && HAS_EXAM.test(t.title) && !MEDICAL.test(t.title)).sort(inOrder(world));
  if (subjects.length) return coming.find((t) => subjects.some((s) => t.title.toLowerCase().includes(s.toLowerCase()))) ?? null;
  return /^(?:exams?|tests?|)$/.test(name) ? (coming.length === 1 ? coming[0] : null) : (best(words(name), coming)[0] ?? null);
}

/** What the person answers to "What do you want to get done?" */
export function planThings(message: string, date: string, world: World): Turn | null {
  const items = thingsIn(tidy(message), date, world);
  return items.length > 1 ? propose({ ...EMPTY, kind: "things", date, items, name: /\bthen\b/i.test(message) ? "in turn" : "" }, world) : null;
}

// --- Building the day --------------------------------------------------------

interface Block {
  title: string;
  length: number;
  at: number;
  study: boolean;
}

/** The sessions of a study day, or the steps of a piece of work. */
function sessions(plan: DayPlan, many: number): PlanItem[] {
  const lengths: number[] = [];
  if (plan.minutes !== null && plan.many === null) {
    for (let left = plan.minutes; left >= 15; left -= plan.length) lengths.push(Math.min(left, plan.length));
    // Three subjects in two hours: every subject gets its share of the time.
    const share = Math.floor(plan.minutes / Math.max(1, plan.subjects.length) / 5) * 5;
    if (plan.kind === "study" && lengths.length < plan.subjects.length && share >= 15) lengths.splice(0, lengths.length, ...plan.subjects.map(() => share));
  }
  const n = lengths.length || many;
  const long = (i: number) => lengths[i] ?? plan.length;
  const item = (title: string, length: number): PlanItem => ({ title, length, at: null, study: plan.kind === "study" });

  if (plan.kind === "steps") {
    const steps = STEPS.find(([say]) => say.test(plan.name))?.[1] ?? STEPS.at(-1)![1];
    const title = upper(plan.name);
    if (n === 1) return [item(title, long(0))];
    return Array.from({ length: n }, (_, i) => item(`${title}: ${i === n - 1 ? steps[2] : i === 0 ? steps[0] : steps[1]}`, i === n - 1 && !lengths.length ? Math.min(30, plan.length) : long(i)));
  }

  const several = plan.subjects.length > 1;
  if (several) {
    return Array.from({ length: n }, (_, i) => {
      const subject = plan.subjects[i % plan.subjects.length];
      if (i >= plan.subjects.length && i === n - 1 && !lengths.length) return item("Quick review of everything", Math.min(30, plan.length));
      return item(`${i < plan.subjects.length ? "Study" : "Practise"} ${subject}`, long(i));
    });
  }
  const base = plan.name ? `Study for ${plan.name}` : plan.subjects.length ? `Study ${plan.subjects[0]}` : "Study";
  if (n === 1) return [item(base, long(0))];
  const middle = ["next topic", "another topic", "one more topic", "last topic"];
  return Array.from({ length: n }, (_, i) => {
    if (i === 0) return item(`${base}: hardest topic`, long(i));
    if (i === n - 1 && n > 2) return item(`${base}: quick review`, lengths.length ? long(i) : Math.min(30, plan.length));
    if (i === n - (n > 2 ? 2 : 1)) return item(`${base}: practice questions`, long(i));
    return item(`${base}: ${middle[Math.min(i - 1, middle.length - 1)]}`, long(i));
  });
}

const MEALS = [{ from: 13 * 60, to: 13.75 * 60 }, { from: 20 * 60, to: 20.75 * 60 }];
const USUAL: [RegExp, number][] = [[/^wake\b/i, 390], [/^breakfast\b/i, 480], [/^lunch\b/i, 780], [/^dinner\b/i, 1200], [/^(?:go to )?(?:sleep|bed)\b/i, 1320]];

/** Gives each item a time, one after the other, around what is planned already. */
function place(items: PlanItem[], plan: DayPlan, world: World, meals: boolean): { blocks: Block[]; over: PlanItem[] } {
  const today = plan.date === world.today;
  const soon = today ? quarter(world.now + 5) : 0;
  const taken = world.tasks
    .filter((t) => isOpen(t) && t.scheduled_date === plan.date && t.start_time)
    .map((t) => ({ from: timeToMinutes(t.start_time)!, to: (timeToMinutes(t.end_time) ?? timeToMinutes(t.start_time)! + 60) + BREAK }))
    .concat(meals ? MEALS : []);
  const blocks: Block[] = [];
  const over: PlanItem[] = [];
  const known = items.map((item) => ({ item, at: item.at ?? USUAL.find(([say]) => say.test(item.title))?.[1] ?? null }));
  for (const { item, at } of known) {
    if (at === null) continue;
    if (at < soon) {
      over.push(item);
      continue;
    }
    blocks.push({ ...item, at });
    taken.push({ from: at, to: at + item.length + BREAK });
  }
  const inTurn = plan.kind !== "things" || plan.name === "in turn";
  let after = plan.from ?? (today ? soon : 9 * 60);
  for (const { item, at } of known) {
    if (at !== null) {
      if (inTurn && !over.includes(item)) after = Math.max(after, at + item.length + BREAK);
      continue;
    }
    const spot = freeTime(plan.date, world, taken, item.length, { since: Math.min(plan.from ?? 480, 480), until: plan.until ?? NIGHT })
      .map((gap) => ({ start: quarter(Math.max(gap.from, after)), end: gap.to }))
      .find(({ start, end }) => start + item.length <= end);
    if (!spot) {
      over.push(item);
      continue;
    }
    blocks.push({ ...item, at: spot.start });
    taken.push({ from: spot.start, to: spot.start + item.length + BREAK });
    if (inTurn) after = spot.start + item.length + BREAK;
  }
  return { blocks: blocks.sort((a, b) => a.at - b.at), over };
}

/** As much as fits, with room for meals when there is any. */
function fill(plan: DayPlan, world: World): { blocks: Block[]; over: PlanItem[]; length: number } {
  if (plan.kind === "things") {
    const easy = place(plan.items, plan, world, !plan.items.some((i) => /\b(?:lunch|dinner)\b/i.test(i.title)));
    return { ...(easy.over.length ? place(plan.items, plan, world, false) : easy), length: 60 };
  }
  const soon = plan.exam && daysBetween(world.today, plan.exam.day) <= 1;
  const wish = plan.many ?? (plan.kind === "steps" ? 3 : plan.subjects.length > 1 ? Math.min(6, plan.subjects.length + (plan.name ? 1 : 0)) : soon ? 5 : 4);
  if (plan.minutes !== null && plan.many === null) {
    const items = sessions(plan, wish);
    const easy = place(items, plan, world, true);
    return { ...(easy.over.length ? place(items, plan, world, false) : easy), length: plan.length };
  }
  const least = plan.subjects.length > 1 ? Math.min(plan.subjects.length, wish) : 1;
  for (const length of plan.length > 30 ? [plan.length, 30] : [plan.length]) {
    for (let n = wish; n >= least; n--) {
      const items = sessions({ ...plan, length }, n);
      for (const meals of [true, false]) {
        const found = place(items, { ...plan, length }, world, meals);
        if (!found.over.length) return { ...found, length };
      }
    }
  }
  return { ...place(sessions({ ...plan, length: 30 }, least), plan, world, false), length: 30 };
}

const LESS = "Only 2 hours";
const LATER = "Start later";
const DAILY = "Every day until the exam";
const NOT_TODAY = "The exam is later";

/** Shows the plan and asks. Whatever is said next may still change it. */
export function propose(wish: DayPlan, world: World): Turn {
  let plan = wish;
  const examToday = plan.exam?.day === world.today && plan.date === world.today;
  if (examToday && plan.many === null) plan = { ...plan, many: 1, minutes: null, length: 30 };
  let { blocks, over } = fill(plan, world);
  let note = "";
  if (!blocks.length && plan.exam && plan.date === world.today && daysBetween(world.today, plan.exam.day) === 1 && plan.from === null) {
    return { reply: "It is late, and your exam is tomorrow. Look at your notes for a few minutes, pack your bag and sleep well. That helps more than a long night.", choices: ["What do I have tomorrow?"], memory: {} };
  }
  if (!blocks.length && plan.date === world.today && !examToday) {
    // Too late for today, so it looks at tomorrow.
    const next = { ...plan, date: addDays(world.today, 1), from: null, until: null };
    const found = fill(next, world);
    if (found.blocks.length) {
      note = plan.from !== null ? "There is no room at that time today, so this is for tomorrow. " : "There is no room left today, so this is for tomorrow. ";
      plan = next;
      ({ blocks, over } = found);
    }
  }
  const day = onDay(plan.date, world.today);
  if (!blocks.length) return { reply: `There is no free time ${plan.date === world.today ? "left today" : day} for that. Shall we look at another day?`, choices: ["Plan my study for tomorrow", "Show my week"], memory: {} };
  if (examToday) blocks = blocks.map((b) => ({ ...b, title: "Look at your notes calmly" }));

  const extra = plan.exam && !plan.exam.known && plan.exam.day >= world.today ? plan.exam : null;
  const actions: Action[] = [
    ...blocks.map((b): Action => ({ do: "add", task: { ...newTask(b.title, plan.date, b.at, b.length, world), ...(b.study ? { category: "Study", color_label: "cobalt" as const } : {}) } })),
    ...(extra ? [{ do: "add" as const, task: { ...newTask(extra.title, extra.day, null, 60, world), category: "Study", color_label: "cobalt" as const, priority: "high" as const } }] : []),
  ];
  const before = world.tasks
    .filter((t) => isOpen(t) && t.scheduled_date === plan.date && t.start_time && (plan.date !== world.today || timeToMinutes(t.start_time)! >= world.now))
    .map((t) => ({ at: timeToMinutes(t.start_time)!, text: `${t.title} (as before)` }));
  const size = (n: number) => (n % 60 === 0 ? count(n / 60, "hour") : n > 60 ? `${Math.floor(n / 60)} h ${n % 60} min` : `${n} min`);
  const rows = [...blocks.map((b) => ({ at: b.at, text: `${b.title} (${size(b.length)})` })), ...before].sort((a, b) => a.at - b.at);

  const study = plan.kind === "study";
  const total = blocks.reduce((sum, b) => sum + b.length, 0);
  const what = study ? "study plan" : plan.kind === "steps" ? `${plan.name} plan` : / (?:routine|plan)$/.test(plan.name) ? plan.name : "plan";
  const lead = `${note}${examToday ? "Your exam is today, so keep it light" : `Here is your ${what} ${day}`}${plan.kind !== "things" && blocks.length > 1 ? `, ${count(blocks.length, "session")} with breaks` : ""}:`;
  const left = over.filter((i) => i.at === null);
  const short = !over.length ? "" : study && plan.minutes !== null ? ` Only ${size(total)} fit ${plan.date === world.today ? "today" : "that day"}.` : ` There is no room for ${list((left.length ? left : over).map((i) => `"${i.title}"`))}.`;
  const clash = blocks.find((b) => before.some((t) => t.at >= b.at && t.at < b.at + b.length));
  const same = clash && before.find((t) => t.at >= clash.at && t.at < clash.at + clash.length);
  const both = same ? ` "${clash!.title}" is at the same time as "${same.text.replace(" (as before)", "")}".` : "";
  const also = extra && !examToday ? ` I also write down "${extra.title}" ${onDay(extra.day, world.today)}.` : "";
  const asksDay = study && !plan.exam && !note;
  const hint = examToday
    ? ""
    : asksDay
      ? !plan.name
        ? ` Is it for an exam? Tell me the day${plan.subjects.length ? "" : " or the subjects"}, and I make it fit even better.`
        : plan.subjects.length || plan.name.split(" ").length > 1
          ? " When is the exam? Tell me the day, and I plan the days before it too."
          : " Tell me the subjects or the day of the exam, and I make it fit even better."
      : "";
  const [first] = blocks;
  const choices = [
    "Yes, add it",
    ...(examToday
      ? [NOT_TODAY]
      : [
          ...(study && plan.exam && daysBetween(world.today, plan.exam.day) > 1 ? [DAILY] : plan.kind !== "things" && total > 120 ? [LESS] : []),
          ...(first.at + total + 120 < NIGHT && !blocks.some((b) => plan.items.some((i) => i.at === b.at)) ? [LATER] : []),
        ]),
    NO,
  ];
  return {
    reply: `${lead}\n${rows.map((r) => `• ${hour(r.at, world)} ${r.text}`).join("\n")}\n${`${short}${both}${also}`.trim()}${short || both || also ? " " : ""}Shall I add it?${hint}`,
    speech: `${lead.replace(/:$/, ".")} ${blocks.length > 4 ? `It starts at ${hour(first.at, world)} and ends at ${hour(blocks.at(-1)!.at + blocks.at(-1)!.length, world)}.` : blocks.map((b) => `${hour(b.at, world)}, ${b.title.replace(/^Study for [^:]+: /, "")}.`).join(" ")}${short}${both}${also} Shall I add it?${hint}`,
    choices,
    memory: {
      waiting: {
        for: "yes",
        actions,
        reply: `Done! Your ${what} is in: ${count(blocks.length, plan.kind === "things" ? "task" : "session")} ${plan.date === world.today ? "today" : onDay(plan.date, world.today)}, ${blocks.length > 1 ? "the first " : ""}at ${hour(first.at, world)}.${study ? " You can do it!" : ""}`,
        no: "Okay, I planned nothing.",
        plan,
      },
    },
  };
}

// --- Changing it by talking --------------------------------------------------

const START =
  /^(?:(?:no|nope|yes|yeah|yep|ok|okay|but|and|please|can you|could you|sure|well|actually|hmm+|umm?|uhh?|sorry|wait|good|great|fine|nice|i want to|i want|i need|i said|i mean|i meant|let'?s|let me|just|also)\b[\s,.]*)+/i;

/** Is everything in it about the time? "Call the bank at 11" is a new task, "start at 11" is not. */
export const onlyTime = (text: string) =>
  !text
    .toLowerCase()
    .replace(/\b(?:at|in|the|from|after|before|around|about|by|till|until|to|between|and|start|starts|starting|begin|end|finish|it|them|this|that|plan|study|studying|sessions?|all|every|each|day|days|a|an|bit|little|instead|rather|not|minutes?|mins?|hours?|half|for|later|earlier|morning|evening|afternoon|night|noon|midnight|tonight|today|school|college|work|office|lunch|dinner|breakfast|class|classes|tuition|am|pm|one|two|only|just|o'?clock|move|make|put|do|shift|i|i'm|am|is|have|free|want|can|time|my|when|come|home|back|time)s?\b|[\d:.,]/g, "")
    .trim();

/** "Start at 5", "only 2 hours", "maths and physics", "the exam is on Friday". */
export function adjust(message: string, plan: DayPlan, world: World): Turn | null {
  const whole = tidy(message).toLowerCase().replace(/[.!]+$/, "");
  const text = whole.replace(START, "").trim();
  if (!text || text.split(" ").length > 14 || asksForPlan(text) || /^(?:add|save|do) (?:it|them|that|this)$/.test(text)) return null;
  if (plan.kind === "days") return adjustDays(text, plan, world);
  const again = (change: Partial<DayPlan>) => propose({ ...plan, ...change }, world);
  const study = plan.kind === "study";
  const current = fill(plan, world).blocks;
  const first = current[0]?.at ?? world.now;

  if (study && plan.exam && /\bevery ?day\b|\buntil (?:then|the exam|my exam)\b|\bdays before\b/.test(text)) {
    return towards("Study", plan.exam.title, plan.exam.day, plan.exam.known, world, { subjects: plan.subjects.length > 1 ? plan.subjects : [] });
  }
  if (/\b(?:exam|test|it)\b.*\b(?:is|'s)\b.*\b(?:later|not today)\b|^not today$/.test(text) && plan.exam?.day === world.today) return again({ exam: null, many: null, length: 60 });

  if (/^(?:(?:it|this|that|the (?:plan|schedule|time|times))(?:'s| is| are|) )?(?:wrong|not (?:good|right|what i want(?:ed)?)|bad|no good)$|^i (?:don'?t|do not) (?:like|want) (?:it|this|that)(?: like (?:this|that))?$|^(?:change|edit|fix) (?:it|this|that|the (?:plan|schedule|times?))$|^(?:something|make it) (?:else|different|better)$/.test(text)) {
    return {
      ...propose(plan, world),
      reply: 'Okay, what should I change? Say it in your own words, like "start at 5", "only 2 hours", "tomorrow instead", or name the subjects.',
      speech: undefined,
      choices: ["Start later", ...(plan.kind === "things" ? [] : [LESS]), "Tomorrow instead", NO],
    };
  }

  const when = days(text, world);
  if (!when) return null;
  const found = when.day ?? when.examDay;
  const rest = when.rest;
  if (found) {
    const small = rest.replace(/\b(?:exams?|tests?|papers?|my|the|it's|its|it|is|on|that|plan|do|instead|not|today|for|start|move|to|make|put|only|session|study|by|will be|then|day|of)\b/g, "").trim();
    if (small) return null;
    const moves = /\b(?:instead|move|do|plan|start|put|make|not today|for)\b/.test(text) && !/\b(?:exam|test)\b/.test(text);
    if (study && !plan.exam && !moves) {
      const exam = { title: upper(plan.name || (plan.subjects.length === 1 ? `${plan.subjects[0]} exam` : "exam")), day: found, known: false };
      return daysBetween(world.today, found) > 1 ? towards("Study", exam.title, found, false, world, { subjects: plan.subjects.length > 1 ? plan.subjects : [] }) : again({ exam, date: world.today });
    }
    return again({ date: found, from: found === plan.date ? plan.from : null });
  }

  const each = eachIn(text) ?? (/\b(?:them|sessions?|blocks?)\b/.test(text) ? lengthIn(text) : null);
  if (each && each.minutes >= 10 && each.minutes <= 180) return again({ length: each.minutes, minutes: null, many: plan.many ?? (plan.kind === "things" ? null : Math.max(1, current.length)), items: plan.items.map((i) => (i.at === null ? { ...i, length: each.minutes } : i)) });
  if (plan.kind !== "things") {
    const total = totalIn(text);
    if (total !== null && total >= 15 && !/\b(?:later|earlier|before|after)\b/.test(text)) return again({ minutes: total, many: null, length: total < plan.length ? total : plan.length });
    if (/^(?:shorter|less|fewer|too (?:much|long|many)|(?:that'?s|it'?s|this is) (?:too )?(?:much|long|a lot)|make it (?:shorter|less)|reduce)\b/.test(text)) return again({ many: Math.max(1, current.length - 1), minutes: null });
    if (/^(?:more|longer|one more|another|add (?:one|another|more)\b(?! \w+ (?:to|for))|too (?:little|short|less)|(?:that'?s|it'?s) (?:too (?:little|short|less)|not enough)|not enough|make it longer|increase)\b/.test(text)) return again({ many: Math.min(8, current.length + 1), minutes: null });
  }

  if (/\b(?:later|afterwards)\b/.test(text) && text.split(" ").length <= 7) return again({ from: first + (lengthIn(text)?.minutes ?? 60) });
  if (/\bearlier\b/.test(text) && text.split(" ").length <= 7) return again({ from: Math.max(0, first - (lengthIn(text)?.minutes ?? 60)) });
  const hours = hoursIn(text.replace(/^(\d{1,2}(?::\d\d)?(?: ?[ap]m)?)$/, "at $1").replace(/^(morning|evening|afternoon|night)\b/, "in the $1"), plan.date, world);
  if ((hours.from !== null || hours.until !== null) && !IS_ACTIVITY.test(text.replace(/\b(?:school|college|class|classes|office|lunch|dinner|breakfast|tuition)\b/g, "")) && onlyTime(text)) {
    return again({ from: hours.from ?? plan.from, until: hours.until ?? (hours.from !== null && hours.from >= 20 * 60 ? 23.5 * 60 : plan.until) });
  }

  const without = text.match(/^(?:without|remove|delete|no|skip|drop|leave out|not|take out|cancel) (?:the )?(.+)$/) ?? whole.match(/^no (?!need)(?:the )?(\w+)$/);
  if (without) {
    const gone = words(without[1]);
    const items = plan.items.filter((i) => !gone.some((w) => i.title.toLowerCase().includes(w)));
    if (items.length && items.length < plan.items.length) return again({ items });
    const subjects = plan.subjects.filter((s) => !gone.includes(s.toLowerCase()));
    if (subjects.length && subjects.length < plan.subjects.length) return again({ subjects });
    return null;
  }

  const more = /\b(?:too|as well|also)\b/.test(whole) || /^(?:add|and|include)\b/.test(text);
  if (study) {
    const told = text.match(/^(?:the |my )?(?:subjects?|it|exam|test|topics?|papers?)(?: (?:is|are)|'s) (?:about |on |in |of )?(.+)$/)?.[1];
    const subjects = subjectsIn(text);
    const spare = text.replace(new RegExp(`\\b(?:${SUBJECTS})\\b`, "gi"), "").replace(/\b(?:and|also|too|as well|add|include|the|my|subjects?|are|it's|it|is|for|exams?|tests?|of|study|in|on|papers?|to|have|i|only|some|with|need|today)\b|[,&']/g, "").trim();
    if (subjects.length && !spare) return again({ subjects: more ? [...new Set([...plan.subjects, ...subjects])] : subjects, name: named(plan.name, subjects), many: plan.many === 1 && subjects.length === 1 ? 1 : null });
    if (told && !subjects.length && told.split(" ").length <= 8 && !/\b(?:hard|easy|difficult|good|bad|fine|okay|wrong|not|too|very|so)\b/.test(told)) {
      return again({ subjects: told.split(/,| and | & /).map((s) => cased(s.trim())).filter(Boolean), many: null });
    }
  }
  if (plan.kind === "things" && more) {
    const items = thingsIn(text.replace(/^(?:add|and|include|also)\s+/, ""), plan.date, world);
    if (items.length) return again({ items: [...plan.items, ...items] });
  }
  return null;
}

/** The same for a plan that runs over several days. */
function adjustDays(text: string, plan: DayPlan, world: World): Turn | null {
  const exam = plan.exam!;
  const again = (change: Partial<DayPlan>, to = exam) => {
    const next = { ...plan, ...change };
    return towards(plan.name, to.title, to.day, to.known, world, { subjects: next.subjects, from: next.from ?? undefined, length: next.length });
  };
  if (/^(?:only |just )?(?:for )?today(?: only)?$/.test(text)) {
    return propose({ ...EMPTY, date: world.today, name: exam.title && !/^exams?$/i.test(exam.title) ? exam.title : "exam", subjects: plan.subjects, exam }, world);
  }
  const when = days(text, world);
  const found = when?.examDay ?? when?.day;
  if (found && !when!.rest.replace(/\b(?:exams?|tests?|my|the|it's|it|is|on|no|not|by|till|until)\b/g, "").trim()) return again({}, { ...exam, day: found, known: false });
  const each = lengthIn(text);
  if (each && each.minutes >= 15 && each.minutes <= 180 && text.split(" ").length <= 8 && !/\b(?:later|earlier)\b/.test(text)) return again({ length: each.minutes });
  if (/^(?:start )?(?:a (?:bit|little) )?later\b|^start (?:it |them )?later$/.test(text)) return again({ from: (plan.from ?? 17 * 60) + 60 });
  if (/\bearlier\b/.test(text) && text.split(" ").length <= 5) return again({ from: (plan.from ?? 17 * 60) - 60 });
  const hours = hoursIn(text.replace(/^(\d{1,2}(?::\d\d)?(?: ?[ap]m)?)$/, "at $1").replace(/^(?:every )?(morning|evening|afternoon|night)s?\b/, "in the $1").replace(/^in the (\w+?)s$/, "in the $1"), addDays(world.today, 1), world);
  // "At 7" for a plan in the evening is 7 in the evening.
  const evening = hours.from !== null && hours.from <= 8 * 60 && (plan.from ?? 17 * 60) >= 12 * 60 && !/\bam\b|morning/.test(text);
  if (hours.from !== null && onlyTime(text)) return again({ from: hours.from + (evening ? 720 : 0) });
  const subjects = subjectsIn(text);
  const spare = text.replace(new RegExp(`\\b(?:${SUBJECTS})\\b`, "gi"), "").replace(/\b(?:and|also|too|as well|add|the|my|subjects?|are|it's|it|is|for|exams?|tests?|of|study|in|to|have|i|only|with)\b|[,&']/g, "").trim();
  if (!subjects.length || spare) return null;
  const title = subjects.length === 1 && !exam.known && /^(?:my )?(?:exams?|tests?|)$/i.test(exam.title) ? `${upper(subjects[0])} ${exam.title.replace(/^my /i, "").toLowerCase() || "exam"}` : exam.title;
  return again({ subjects: subjects.length > 1 ? subjects : [] }, { ...exam, title });
}

/** "Study, gym and dinner" alone: a day with exactly that in it. */
export function bareList(message: string, world: World): Turn | null {
  const text = tidy(message);
  const when = days(text, world);
  if (!when || when.examDay || read(text, world).startTime || EVERY_DAY.test(text)) return null;
  const parts = when.rest.split(/,|;|\s(?:and|then|&)\s|,? and then /i).flatMap((p) => p.replace(TOUCHING, "$1;").split(";")).map((p) => p.trim()).filter(Boolean);
  const pure = new RegExp(`^(?:(?:the|my|some|do|go to|go for|go|a|have) )*(?:${ACTIVITY}|study|studying|studies|(?:study )?(?:${SUBJECTS})(?: (?:${SUBJECTS}))*)$`, "i");
  if ((parts.length < 2 && subjectsIn(when.rest).length < 2) || !parts.every((p) => pure.test(p))) return null;
  // Only subjects make a study plan.
  if (parts.every((p) => subjectsIn(p).length) && !parts.some((p) => IS_ACTIVITY.test(p))) return propose({ ...EMPTY, date: when.day ?? world.today, subjects: subjectsIn(when.rest) }, world);
  return planThings(when.rest, when.day ?? world.today, world);
}
const EVERY_DAY = /\b(?:every|each|daily|weekly|habit)\b/i;

/** "Physics and chemistry" and nothing else. */
export const bareSubjects = (text: string) => !text.replace(new RegExp(`\\b(?:${SUBJECTS})\\b`, "gi"), "").replace(/\b(?:and|also|my|the|only|just)\b|[,&]/gi, "").trim();

/** "Exam" becomes "maths exam" once the subject is known. */
const named = (name: string, subjects: string[]) =>
  subjects.length === 1 && /^(?:exams?|tests?)$/.test(name) ? `${subjects[0]} ${name}` : name;

