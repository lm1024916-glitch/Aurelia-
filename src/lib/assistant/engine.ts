import type { Topic } from "@/lib/assistant/knowledge";
import { cleanText, MAX_SUBJECT, type SupportCategory } from "@/lib/support";

/**
 * The support assistant. It runs inside the app and sends nothing to an outside AI
 * company: it compares a message with every topic it knows, answers when it is sure,
 * asks when it isn't, and otherwise collects the details for a report.
 */

export type Step = "start" | "check" | "choose" | "describe" | "device" | "done";

export interface AssistantState {
  step: Step;
  topic?: string;
  options?: string[];
  category?: SupportCategory;
  urgent?: boolean;
  /** Questions in a row that it did not understand. */
  misses?: number;
  /** What it did not understand, so the admin can teach it. */
  missed?: string[];
  tried?: string[];
  details?: string[];
  device?: string;
  outcome?: "solved" | "reported";
}

export interface AssistantReport {
  category: SupportCategory;
  subject: string;
  summary: string;
  urgent: boolean;
}

export interface AssistantTurn {
  reply: string;
  choices: string[];
  link: { label: string; href: string } | null;
  state: AssistantState;
  report: AssistantReport | null;
}

export const START_CHOICES = [
  "Something isn't working",
  "Payment or Pro",
  "How do I use something?",
  "I have an idea",
  "Talk to a person",
];
const YES = "Yes, thanks";
const NO = "No, I still need help";
const NONE = "None of these";
const SEND = "Send it to the team";

// --- Understanding -----------------------------------------------------------

const STOP = new Set(
  "a an the i im ive me my mine we you your it its this that these those is are was were be been am do does did to of in on at for from with and or so if as by can could would should will please pls plz hey hi hello there here just really very too also about want need like get got have has had how what where when why which who tell know help any some then than into up out now s t m re ve ll d see use thing things stuff go goes going way there cant dont didnt doesnt isnt wont not no but still even only already every all each am pm help thank".split(
    " "
  )
);

/** Different words for the same thing. */
const SAME: Record<string, string> = Object.fromEntries(
  Object.entries({
    task: "todo todos to-do chore assignment item work homework",
    delete: "remove erase clear bin trash",
    change: "edit modify update switch rename adjust",
    add: "create make new insert write schedule plan",
    reminder: "remind alert alarm notification notify notif notifs ringtone",
    sound: "audio volume music melody song tone ring noise",
    silent: "mute muted quiet",
    broken: "bug glitch crash crashe crashing freeze frozen fail failed failing error buggy",
    pay: "payment purchase buy bought paid checkout",
    charge: "bill billed debit debited deducted deduct",
    subscription: "subscribe subscribed plan membership premium",
    refund: "moneyback reimburse reimbursement",
    cancel: "stop end unsubscribe quit",
    block: "blocker blocking restrict shield",
    reel: "short tiktok feed video",
    login: "signin logon log-in sign-in logged",
    parent: "mother father mum mom dad guardian",
    dark: "night black",
    theme: "color colour background look wallpaper",
    phone: "mobile android cellphone smartphone",
    computer: "laptop pc desktop",
    slow: "lag lagging laggy sluggish hang hanging",
    disappear: "vanish vanished gone lost missing",
    twice: "double doubled",
    month: "monthly",
    private: "privacy secure safe security",
    unfinished: "incomplete overdue pending",
    age: "birthday",
    price: "cost costs much expensive fee",
    download: "export backup copy",
    habit: "routine",
    hack: "hacked stolen compromised hacker",
    limit: "cap restrict-time",
    blank: "white empty",
    page: "screen",
    timer: "pomodoro countdown",
    calendar: "calender schedule-view",
    finish: "tick check complete completed done",
    january: "february march april june july august september october november december",
    study: "studying revision revise concentrate concentration exam",
    idea: "suggestion suggest feature feedback request",
  }).flatMap(([main, others]) => others.split(" ").map((w) => [w, main]))
);

const PROBLEM =
  /\b(not|n[o']t|never|no longer|won'?t|can'?t|cannot|cant|dont|don'?t|doesn'?t|doesnt|didn'?t|didnt|isn'?t|isnt|stopped|stuck|broken|bug|error|crash\w*|fail\w*|wrong|problem|issue|blank|freez\w*|frozen|slow|lag\w*|missing|gone|lost|disappear\w*|vanish\w*|nothing|keeps?|but|declin\w*|no|glitch\w*|still|silent|muted?|quiet)\b/i;
// Signs that someone may be hurt or unsafe. It is better to ask a person to look once
// too often than to miss one.
const DANGER = [
  /\b(suicidal|(commit\w*|attempt\w*|think\w* (of|about)|about|feel\w*) suicide|suicide(?! squad))\b/i,
  /\b(kill\w*|harm\w*|hurt\w*|cut+(ing)?|burn\w*|starv\w*) (my ?self|me)\b(?! (lol|haha|lmao))/i,
  /\b(want|wanna|going|ready|wish|try\w*|rather)( to)? (die|be dead|disappear forever)\b/i,
  /\b(end (it all|my (own )?life)|ending (it all|my (own )?life)|take my (own )?life|self.?harm\w*|overdos\w*|better off dead|wish i (was|were) dead)\b/i,
  /\b(no reason|(do not|don'?t|dont|not) want|can'?t|cant|cannot|tired of)( to)? (live|living|be alive|being alive|go on)( anymore| any more| like this|[.!]*$)/i,
  /\bno reason to (live|go on)\b/i,
  /\b(rap(e|ed|ing)|molest\w*|sexual(ly)? (abuse\w*|assault\w*|harass\w*)|abus(es|ed|ing) me|being (abused|bullied|stalked|blackmailed|threatened)|blackmail\w*|groom(ed|ing) me)\b/i,
  /\b(hits|beats|hurts|hit|beat|threaten\w*|stalk\w*|follow(s|ing)|touch(ed|es|ing)) me\b(?=.*\b(home|scared|afraid|dad|father|mom|mum|mother|brother|sister|uncle|aunt|teacher|man|boy\w*|girl\w*|husband|wife|partner|someone|somebody|he|she|they)\b)/i,
  /\b(dad|father|mom|mum|mother|brother|sister|uncle|aunt|teacher|man|boy\w*|girl\w*|husband|wife|partner|someone|somebody|he|she|they)\b.*\b(hits|beats|hurts|hit|beat|threaten\w*|stalk\w*|touch(ed|es|ing)) me\b/i,
  /\b(nudes?|naked)\b.*\b(me|my|pictures?|photos?|pics?|videos?)\b/i,
  /\b(not|n'?t|dont|un) ?(feel )?safe (at|in|with) (home|my|him|her|them|school)\b|\bin danger\b/i,
];
const PERSON =
  /\b(?<!are you (a |an )?)(human|real person|a person|somebody|someone|agent|representative|staff|support team|customer (care|service|support)|the team|contact (you|us|support)|call me|speak to|talk to|email (you|support))\b/i;
const THANKS = /^(ok(ay)?[ ,.!]*)?(thanks?( you)?|thank u|thx|ty|great|perfect|awesome|cool|nice)( so much| a lot| very much)?[ .!]*$/i;
const HELLO = /^(hi+|hey+|hello+|hola|namaste|good (morning|afternoon|evening)|yo)( there| aurelia)?[ .!?]*$/i;
const BYE = /^(bye+|goodbye|see you|no thanks?( you)?|nothing( else)?|that'?s all|that is all|no,? that'?s (all|it))[ .!]*$/i;
const YES_RE = /^(yes|yeah|yep|yup|ya|sure|it (did|worked|works)|works( now)?|worked|solved|fixed|done|ok(ay)?|yes,? .{0,40})[ .!]*$/i;
const NO_RE = /^(no|nope|nah|not (really|yet)|still (not|no|doesn'?t|the same).*|it (didn'?t|doesn'?t|did not|does not)( work| help)?|didn'?t (work|help)|same( problem)?|no,? .{0,60})[ .!]*$/i;
const IDEA = /\b(idea|suggest\w*|feature request|it would be (nice|great|good|cool)|you should add|please add|wish (it|you|the app|there))\b/i;
const DEVICE =
  /\b(iphone|ipad|ios|android|samsung|galaxy|redmi|xiaomi|oppo|vivo|realme|oneplus|pixel|motorola|nokia|huawei|windows|mac(book)?|macos|linux|chromebook|laptop|computer|pc|tablet|chrome|safari|firefox|edge|brave|opera)\b/i;

function stem(word: string): string {
  let w = word;
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3).replace(/([^aeiouls])\1$/, "$1");
  else if (w.length > 4 && w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2).replace(/([^aeiouls])\1$/, "$1");
  else if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  return w.length > 4 && w.endsWith("e") ? w.slice(0, -1) : w;
}
const canonical = (word: string) => stem(SAME[word] ?? SAME[word.replace(/s$/, "")] ?? word);
const SAME_STEMS = new Map(Object.entries(SAME).map(([from, to]) => [stem(from), stem(to)]));

function words(text: string): string[] {
  const raw = text
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\bto[ -]do\b/g, "todo")
    .replace(/\blog(ging)? ?(in|on)\b|\bsign(ing)? ?in\b/g, "login")
    .replace(/\bmoney back\b/g, "refund")
    .replace(/\b(two|2) times\b/g, "twice")
    .replace(/\b(did not|didn'?t|not) (finish|complete)(ed|d)?\b/g, "unfinished")
    .replace(/n't\b/g, " ")
    .replace(/'(s|m|re|ve|ll|d)\b/g, " ")
    .match(/[\p{L}\p{M}\p{N}]+/gu);
  return (raw ?? [])
    .filter((w) => !STOP.has(w))
    .map((w) => {
      const c = canonical(w);
      return SAME_STEMS.get(c) ?? c;
    });
}

/** Letters to change to turn one word into another, up to a limit. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        next[j] = Math.min(next[j], before[j - 2] + 1);
      }
    }
    before = row;
    row = next;
  }
  return row[b.length];
}

export interface Match {
  topic: Topic;
  score: number;
}

const SURE = 0.54;
const MAYBE = 0.36;

/** The same phrase whatever its capitals, spaces and punctuation. */
const exactly = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

export class Matcher {
  private exact = new Map<string, Topic>();
  private phrases: { topic: Topic; words: Set<string>; weight: number }[] = [];
  private weights = new Map<string, number>();
  private vocabulary = new Map<string, Set<string>>();
  readonly topics: Topic[];

  constructor(topics: Topic[]) {
    this.topics = topics;
    const seenIn = new Map<string, Set<string>>();
    for (const topic of topics) {
      for (const text of [topic.title, ...topic.examples]) {
        const phrase = exactly(text);
        // The admin's own answers come first.
        if (phrase && (topic.custom || !this.exact.has(phrase))) this.exact.set(phrase, topic);
        const set = new Set(words(text));
        if (!set.size) continue;
        this.phrases.push({ topic, words: set, weight: 0 });
        const vocabulary = this.vocabulary.get(topic.id) ?? new Set<string>();
        this.vocabulary.set(topic.id, vocabulary);
        for (const w of set) {
          vocabulary.add(w);
          seenIn.set(w, (seenIn.get(w) ?? new Set()).add(topic.id));
        }
      }
    }
    // A word used by few topics says more than one used by many.
    for (const [w, ids] of seenIn) {
      this.weights.set(w, Math.log(1 + topics.length / ids.size));
    }
    for (const p of this.phrases) p.weight = this.sum(p.words);
  }

  private sum(set: Iterable<string>): number {
    let total = 0;
    for (const w of set) total += this.weights.get(w) ?? 2;
    return total;
  }

  /** Uses the nearest known word for a misspelt one. */
  private known(word: string): string {
    if (this.weights.has(word) || word.length < 4) return word;
    const max = word.length > 7 ? 2 : 1;
    let best = word;
    let bestDistance = max + 1;
    for (const w of this.weights.keys()) {
      if (w.length < 4 || w[0] !== word[0]) continue;
      const d = distance(word, w, max);
      if (d < bestDistance) [best, bestDistance] = [w, d];
    }
    return best;
  }

  find(message: string): Match[] {
    const parts = [message, ...message.split(/[.!?\n]+/)].filter((p) => p.trim());
    const problem = PROBLEM.test(message.replace(/’/g, "'"));
    const best = new Map<string, Match>();
    const same = this.exact.get(exactly(message));
    for (const part of parts) {
      const asked = new Set(words(part).map((w) => this.known(w)));
      if (!asked.size) continue;
      const askedWeight = this.sum(asked);
      for (const p of this.phrases) {
        let shared = 0;
        let count = 0;
        for (const w of p.words) {
          if (!asked.has(w)) continue;
          shared += this.weights.get(w) ?? 0;
          count++;
        }
        if (!count) continue;
        let score = (2 * shared) / (askedWeight + p.weight);
        // A long message can hold a whole known phrase.
        if (count > 1 && shared > 0.75 * p.weight) score = Math.max(score, 0.8 * (shared / p.weight));
        // How much of the message this topic knows about, in any of its phrases.
        const vocabulary = this.vocabulary.get(p.topic.id);
        const knownWords = [...asked].filter((w) => vocabulary?.has(w));
        const covered = this.sum(knownWords);
        score = 0.75 * score + 0.25 * (covered / askedWeight);
        // One shared word out of several is a hint, never proof. Then it asks.
        if (knownWords.length === 1 && asked.size > 1) score = Math.min(score, SURE - 0.09);
        // "The calendar is blank" is a problem, not a question about calendars.
        if (problem && p.topic.kind === "howto" && !p.topic.custom) score *= 0.72;
        if (!problem && p.topic.kind === "fix") score *= 0.85;
        if (p.topic.custom) score *= 1.1;
        const old = best.get(p.topic.id);
        if (!old || score > old.score) best.set(p.topic.id, { topic: p.topic, score });
      }
    }
    if (same) best.set(same.id, { topic: same, score: 2 });
    return [...best.values()].sort((a, b) => b.score - a.score).slice(0, 5);
  }

  /** The one topic it is sure about, or null. */
  sure(message: string): Topic | null {
    const [first, second] = this.find(message);
    if (!first || first.score < SURE - (second && second.score >= MAYBE ? 0 : 0.08)) return null;
    return second && first.score - second.score < (first.score < 0.85 ? 0.06 : 0.02) ? null : first.topic;
  }
}

// --- Private numbers ---------------------------------------------------------

/** Words that often follow "my password is" without being the password. */
const NOT_A_PASSWORD =
  /^(not|never|no|wrong|incorrect|correct|right|too|in|on|for|the|a|my|same|invalid|forgotten|lost|gone|weak|strong|short|long|expired|rejected|refused|saved|required|needed|always|still|being|showing|asked|what|very|really|working|changed|reset|safe|visible|hidden|also|but|only|unknown)[.,!?]*$/i;

/** Hides card numbers and passwords, so they are never saved or passed on. */
export function hideSecrets(text: string): { text: string; found: boolean } {
  let found = false;
  const hide = () => {
    found = true;
    return "[hidden]";
  };
  const safe = text
    .replace(/\b\d(?:[ -]?\d){12,18}\b/g, (number) => {
      const digits = number.replace(/\D/g, "");
      let sum = 0;
      for (let i = 0; i < digits.length; i++) {
        let d = Number(digits[digits.length - 1 - i]);
        if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
        sum += d;
      }
      return sum % 10 === 0 ? hide() : number;
    })
    // Keys that apps and websites use.
    .replace(/\b(sk|pk|rk|ghp|gho|whsec|xox[a-z])[_-][\w-]{12,}|\beyJ[\w-]{10,}\.[\w.-]+/g, hide)
    .replace(/\b(cvv|cvc|otp|pin|passcode)(\s*(?:is|:|=|code)?\s*)(\d{3,8})\b/gi, (_, a, b) => `${a}${b}${hide()}`)
    .replace(/\b(password|passcode|pass|pwd)(\s*(?:is|:|=)\s*)(\S+)/gi, (all, a, b, value) => {
      const plainWord = /^[a-z']+[.,!?]*$/i.test(value);
      const short = /^pass$/i.test(a);
      return plainWord && (short || NOT_A_PASSWORD.test(value)) ? all : `${a}${b}${hide()}`;
    });
  return { text: safe, found };
}

// --- Conversation ------------------------------------------------------------

export interface AssistantContext {
  appTitle: string;
  isPro: boolean;
  /** Already written as a date, for example "January 4, 2027". */
  renewsOn: string | null;
}

export function readState(value: unknown): AssistantState {
  const s = (value && typeof value === "object" ? value : {}) as Partial<AssistantState>;
  const steps: Step[] = ["start", "check", "choose", "describe", "device", "done"];
  return { ...s, step: steps.find((x) => x === s.step) ?? "start" };
}

export function fillAnswer(answer: string, ctx: AssistantContext): string {
  return answer
    .replaceAll("{app}", ctx.appTitle)
    .replaceAll("{plan}", ctx.isPro ? "You are on Pro." : "You are on the free plan.")
    .replaceAll(
      "{renewal}",
      ctx.isPro
        ? ctx.renewsOn
          ? `The time you paid for runs until ${ctx.renewsOn}. Manage Billing, under Subscription in Settings, shows whether it renews.`
          : "Manage Billing, under Subscription in Settings, shows your payments."
        : "Nothing will be charged."
    )
    .trim();
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.toLowerCase();
const add = (list: string[] | undefined, item: string, max: number) =>
  [...(list ?? []), Array.from(item).slice(0, 500).join("")].slice(-max);

export function respond(input: {
  message: string;
  state: AssistantState;
  matcher: Matcher;
  ctx: AssistantContext;
}): AssistantTurn {
  const { matcher, ctx } = input;
  const message = input.message.replace(/’/g, "'").trim();
  const state: AssistantState = { ...input.state };
  const reported = state.outcome === "reported";

  const say = (
    reply: string,
    next: Partial<AssistantState>,
    choices: string[] = [],
    link: AssistantTurn["link"] = null,
    report: AssistantReport | null = null
  ): AssistantTurn => ({ reply, choices, link, state: { ...state, ...next }, report });

  const send = (lead = "Thank you."): AssistantTurn => {
    const topic = matcher.topics.find((t) => t.id === state.topic);
    const details = state.details ?? [];
    const category = state.category ?? topic?.category ?? "question";
    const summary = [
      topic && `About: ${topic.title}`,
      `They wrote:\n${details.map((d) => `- ${d}`).join("\n") || "- (nothing more)"}`,
      state.device && `Device: ${state.device}`,
      state.tried?.length ? `Already suggested: ${state.tried.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    return say(
      `${lead} I've sent this to the team with everything you told me. Their reply will appear under My messages on this page. Is there anything else?`,
      { step: "done", outcome: "reported", misses: 0 },
      [],
      null,
      {
        category,
        subject: cleanText(details[0] ?? topic?.title ?? "Help needed", Math.min(80, MAX_SUBJECT)) || "Help needed",
        summary: cleanText(summary, 2000, true),
        urgent: state.urgent === true,
      }
    );
  };

  /** Asks for whatever the report still needs, then sends it. */
  const collect = (lead?: string): AssistantTurn => {
    if (!state.details?.length) {
      return say(`${lead ?? "I'm sorry it isn't solved yet."} What happened? Tell me what you did and what you saw.`, { step: "describe" });
    }
    const known = state.device ?? state.details.join(" ").match(DEVICE)?.[0];
    if (known) state.device = known;
    if ((state.category ?? "question") === "bug" && !state.device) {
      return say(`${lead ?? "Thank you."} Which phone or computer do you use, and which browser if you know it?`, { step: "device" }, ["Android phone", "iPhone", "Computer", "I don't know"]);
    }
    return send(lead);
  };

  const answer = (topic: Topic): AssistantTurn => {
    state.topic = topic.id;
    state.misses = 0;
    if (topic.kind === "escalate") {
      return say(fillAnswer(topic.answer, ctx), {
        step: "describe",
        category: topic.category,
        urgent: topic.urgent === true || state.urgent,
        details: message === topic.title ? state.details : add(state.details, message, 6),
      });
    }
    return say(
      `${fillAnswer(topic.answer, ctx)}\n\n${topic.kind === "fix" ? "Did that fix it?" : "Does that help?"}`,
      {
        step: "check",
        category: topic.category,
        tried: add(state.tried, topic.title, 5),
        details: message === topic.title ? state.details : add(state.details, message, 6),
      },
      [YES, NO],
      topic.link ?? null
    );
  };

  // Safety comes first, whatever else is going on.
  if (DANGER.some((sign) => sign.test(message))) {
    state.topic = undefined;
    state.category = "safety";
    state.urgent = true;
    state.details = add(state.details, message, 6);
    const turn = send();
    return {
      ...turn,
      reply:
        "I'm really sorry you're going through this. I'm only an automatic helper, so please talk to a person now. If you may be in danger, call your local emergency number. If you can, tell someone you trust how you feel, or search for a helpline in your country. I've also told our team, but they may not see it right away, so please don't wait for them.",
    };
  }

  if (HELLO.test(message)) {
    return say("Hi! What can I help you with?", { step: reported ? "done" : "start" }, START_CHOICES);
  }

  // Buttons and short answers that depend on the last question.
  if (state.step === "check") {
    if (same(message, YES) || YES_RE.test(message) || THANKS.test(message)) {
      return say("Great! Is there anything else I can help with?", { step: "start", outcome: state.outcome ?? "solved", topic: undefined, details: [], tried: [] });
    }
    if (same(message, NO)) {
      state.details = state.details?.slice(-6);
      const topic = matcher.topics.find((t) => t.id === state.topic);
      // A question needs more words. A problem has been described already.
      if (topic?.kind === "howto") {
        return say("Sorry that didn't help. What are you trying to do, and where do you get stuck? I'll pass it to the team if I can't solve it.", { step: "describe" });
      }
      return collect("I'm sorry it isn't solved yet.");
    }
    if (NO_RE.test(message)) {
      state.details = add(state.details, message, 6);
      return collect("I'm sorry it isn't solved yet.");
    }
  }

  if (state.step === "device") {
    state.device = Array.from(message).slice(0, 120).join("");
    return send();
  }

  if (state.step === "describe" && !same(message, SEND)) {
    // A clear new question gets its answer instead of being taken as a detail.
    const other = state.category === "idea" ? null : matcher.sure(message);
    if (other && other.id !== state.topic && !state.tried?.includes(other.title) && !state.details?.length) {
      return answer(other);
    }
    state.details = add(state.details, message, 6);
    return state.category === "idea" ? send("Thank you for the idea!") : collect();
  }

  if (state.step === "choose") {
    if (same(message, NONE) || /^no(pe|ne)?\b.{0,20}$/i.test(message)) {
      return state.details?.length && (state.misses ?? 0) > 0
        ? collect("Okay, I'll ask the team.")
        : say("No problem. Can you tell me a little more? What were you trying to do?", { step: "start", options: undefined, misses: 1 });
    }
    const chosen = matcher.topics.find((t) => state.options?.includes(t.id) && same(message, t.title));
    if (chosen) return answer(chosen);
  }

  if (same(message, SEND)) return collect("Of course.");
  if (THANKS.test(message)) return say("You're welcome! I'm here if you need anything else.", { step: reported ? "done" : "start" });
  if (BYE.test(message) || (state.step !== "check" && /^no[ .!]*$/i.test(message))) {
    return say("Okay. Have a good day!", { step: reported ? "done" : "start" });
  }

  // The first buttons.
  if (same(message, START_CHOICES[0])) {
    return say("I'm sorry about that. What isn't working? Tell me which page you were on and what happened.", { step: "start", category: "bug" });
  }
  if (same(message, START_CHOICES[1])) {
    const options = ["pro-missing", "payment-failed", "cancel-pro", "refund", "what-is-pro"]
      .map((id) => matcher.topics.find((t) => t.id === id))
      .filter((t): t is Topic => Boolean(t));
    return say("Sure. What is it about?", { step: "choose", category: "billing", options: options.map((t) => t.id), misses: 0 }, [...options.map((t) => t.title), NONE]);
  }
  if (same(message, START_CHOICES[2])) {
    return say("Sure! What would you like to do? For example, \"set a reminder\" or \"block Reels\".", { step: "start" });
  }
  if (same(message, START_CHOICES[3])) {
    return say("I'd love to hear it. What would you like to see in the app, and how would it help you?", { step: "describe", category: "idea", topic: undefined, details: [] });
  }

  const matches = matcher.find(message);
  const sure = matcher.sure(message);
  const long = words(message).length >= 5;

  if (PERSON.test(message) && !(sure && sure.kind === "escalate")) {
    const asksOnly = !long;
    if (asksOnly) {
      return say("Of course. What should I tell the team? Write everything they need to know, and I'll send it.", { step: "describe" });
    }
    if (!sure) {
      state.details = add(state.details, message, 6);
      if (PROBLEM.test(message)) state.category = "bug";
      return collect("Of course.");
    }
  }
  if (IDEA.test(message) && long && !sure) {
    state.category = "idea";
    state.topic = undefined;
    state.details = [message];
    return send("Thank you for the idea!");
  }
  if (sure && !(state.step === "check" && sure.id === state.topic)) return answer(sure);

  if (reported) {
    return say("I've added that to your report, and the team will see it. Is there anything else?", { step: "done" });
  }
  if (state.step === "check") {
    // More words about the same thing after an answer: it did not solve it.
    state.details = add(state.details, message, 6);
    return collect("Thank you, that helps.");
  }

  state.missed = add(state.missed, message, 5);
  state.details = add(state.details, message, 6);
  const maybe = matches.filter((m) => m.score >= MAYBE).slice(0, 3);
  if (maybe.length && !(state.misses ?? 0)) {
    return say("I want to get this right. Is it one of these?", { step: "choose", options: maybe.map((m) => m.topic.id), misses: 1 }, [...maybe.map((m) => m.topic.title), NONE]);
  }
  // A problem that it can't place still gets the usual first steps.
  const general = matcher.topics.find((t) => t.id === "page-broken");
  if ((PROBLEM.test(message) || state.category === "bug") && general && !state.tried?.includes(general.title)) {
    state.details = state.details.slice(0, -1);
    return answer(general);
  }
  if ((state.misses ?? 0) >= 1) {
    return collect("Thank you. I don't know the answer to this one, so I'll ask the team.");
  }
  return say(
    "I'm not sure I understood. Can you say it in other words? Tell me what you want to do, or what went wrong. I understand English best.",
    { step: "start", misses: 1 },
    [SEND]
  );
}
