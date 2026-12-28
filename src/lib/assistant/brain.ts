import { NO, YES, type Memory, type Turn, type World } from "@/lib/assistant/basics";
import { chatter, guess, heart, howInstead, voiceWish, type Who } from "@/lib/assistant/chatter";
import { readCommand, tidyTitle } from "@/lib/assistant/commands";
import {
  continues,
  Matcher,
  respond,
  type AssistantContext,
  type AssistantState,
  type AssistantTurn,
} from "@/lib/assistant/engine";
import { hear } from "@/lib/assistant/hearing";
import { mergeTopics } from "@/lib/assistant/merge";
import { inDanger } from "@/lib/assistant/safety";
import { getTimeGreeting } from "@/lib/date";

/**
 * Decides what to answer. It runs on the person's own device, so the answer is there
 * at once. The main assistant does things. The support assistant only explains.
 */

export { greeting, saysAgain, saysBye } from "@/lib/assistant/chatter";
export { remember, takeBack } from "@/lib/assistant/commands";
export { repair } from "@/lib/assistant/hearing";

export const learn = (taught: Parameters<typeof mergeTopics>[0]) => new Matcher(mergeTopics(taught));

export interface Knowledge {
  matcher: Matcher;
  state: AssistantState;
  ctx: AssistantContext;
}

/** Either something to do or say here, or a step of a support chat, which the team can read. */
export type Thought = { turn: Turn } | { support: AssistantTurn };

/** It asks about the app or reports a fault, rather than telling the assistant to do something. */
const ABOUT_APP =
  /\?\s*$|^(?:how|why|what|where|when|who|which|can|could|is|are|does|do|did|will|should)\b|n't\b|\b(?:not|cannot|cant|wont|doesnt|didnt|isnt|never|problem|issue|error|bug|broken|crash\w*|stuck|wrong|missing|disappear\w*|gone|app|aurelia|account|password|email|log ?in|sign ?in|login|plan|pro|pay\w*|paid|money|refund|charged?|subscription|parent|team|support|person|human)\b/i;

const ASKS = /\?\s*$|^(?:how|why|what|where|when|which|can i|could i|is it|is there|are there|does|do i|will|should|explain)\b/i;
/** Something to do, and not a question: "I plan to visit the museum on Saturday". */
const TELLING = /^(?:(?:i|we)(?:'m| am| are|'re|'ll| will)? (?:have|need|must|should|got|gotta|plan|planning|going|go|meet|meeting|visit|visiting|attend|attending|leave|leaving)|let'?s|add|put|schedule|create|make|note|write|book)\b/i;
const FAULT = /n't\b|\b(?:cannot|cant|wont|doesnt|didnt|isnt|not|unable|problem|issue|error|bug|broken|crash\w*|stuck|slow|lag\w*|wrong|missing|disappear\w*|lost|help|password|email|account|refund|money|paid|pro|question|idea|feedback|suggestion|feature|human|person|team)\b/i;
/** Something of the app is named, or something went wrong with it. */
const IN_APP =
  /n't\b|\b(?:cannot|cant|wont|doesnt|didnt|isnt|not (?:working|showing|saving|opening|loading|ringing|able)|unable|problem|issue|error|bug|broken|crash\w*|stuck|frozen|slow|lag\w*|wrong|missing|disappear\w*|gone|lost|app|aurelia|website|account|passwords?|e-?mail|log ?in|log ?out|sign ?(?:in|out|up)|pro|premium|pay\w*|paid|card|money|refund|charged?|price|cost|subscri\w+|cancel|parents?|age|team|support|person|human|privacy|data|export|backup|download|install|offline|sync\w*|settings?|notifications?|reminders?|alarms?|sounds?|music|calendar|habits?|goals?|forest|trees?|vision|themes?|colou?rs?|dark mode|focus|timer|widgets?|reels|shorts|tiktok|instagram|youtube|block\w*|limits?|screen time|wellbeing|streaks?|not[ -]to[ -]do|boundar\w+|photos?|voice|microphone|language|friends?|share|update|version|feature|button|page|tasks?|report|feedback|idea|suggestion|complain\w*)\b/i;

/** Reads what was said. What people say around it, and what the phone heard wrong, goes first. */
export function decide(message: string, who: Who, memory: Memory, world: World, known: Knowledge): Thought {
  if (inDanger(message)) return think(message, who, memory, world, known);
  const { text, hello } = hear(message, memory.waiting);
  const thought = think(text, who, memory, world, known);
  const lost = ({ turn, support }: { turn?: Turn; support?: AssistantTurn }) => (turn ? turn.unsure : support?.unsure);
  if (text !== message && lost(thought)) {
    const other = think(message, who, memory, world, known);
    if (!lost(other)) return other;
  }
  // "Good morning, I have a meeting at 3": the greeting deserves one back.
  if (!hello || !("turn" in thought)) return thought;
  const { turn } = thought;
  const lead = `${getTimeGreeting(Math.floor(world.now / 60))}${world.name ? `, ${world.name}` : ""}!`;
  return /^(?:good (?:morning|afternoon|evening)|hi|hello)\b/i.test(turn.reply)
    ? thought
    : { turn: { ...turn, reply: `${lead} ${turn.reply}`, ...(turn.speech ? { speech: `${lead} ${turn.speech}` } : {}) } };
}

function think(message: string, who: Who, memory: Memory, world: World, known: Knowledge): Thought {
  const { matcher, state, ctx } = known;
  const talk = (): Thought => ({ support: respond({ message, state, matcher, ctx }) });
  if (inDanger(message)) return talk();
  const voice = voiceWish(message);
  if (voice) return { turn: voice };
  const asked = state.step === "describe" || state.step === "device";
  const mine = continues(message, state, matcher);

  if (!mine && !asked) {
    const felt = heart(message, who, world);
    if (felt) return { turn: felt };
    // "I finished my homework and I am tired": the first half is the news.
    const both = message.match(/^(.{6,}?)[,.]?\s+(?:and|but|so)\s+(?:now )?(i(?:'m| am| feel)\b.{3,40})$/i);
    const mood = both && heart(both[2], who, world);
    const did = mood && who === "main" ? readCommand(both[1], memory, world) : null;
    if (did?.actions?.length) return { turn: { ...did, reply: `${did.reply} Now take a break, you have earned it.`, speech: undefined } };
    if (mood) return { turn: mood };
  }

  if (who === "support") {
    if (mine) return talk();
    const small = chatter(message, who, world, ctx.isPro);
    if (small) return { turn: small };
    // It is asked to do something. It says how, and who can do it.
    const reminds = /^(?:please )?(?:do(?:n'?t| not) (?:let me )?forget|remember to)\b/i.test(message);
    const job = readCommand(message, {}, world, !reminds);
    const exact = job?.actions?.some((a) => !["open", "focus", "theme"].includes(a.do)) || job?.memory.waiting?.for === "yes";
    if (job && (exact || !matcher.sure(message))) return { turn: howInstead(job, message, ctx.isPro) };
    // "I don't have time to study" asks for a plan too, in other words.
    const loose = asked || (matcher.sure(message) && !/^(?:please )?(?:plan|arrange|organi[sz]e)\b/i.test(message)) ? null : readCommand(message, {}, world);
    if (loose?.memory.waiting?.for === "yes" && loose.memory.waiting.plan) return { turn: howInstead(loose, message, ctx.isPro) };
    const reply = respond({ message, state, matcher, ctx });
    const wish = reply.unsure ? readCommand(message, {}, world) : null;
    return wish ? { turn: howInstead(wish, message, ctx.isPro) } : { support: reply };
  }

  const turn = readCommand(message, memory, world, asked);
  if (turn) return { turn };
  if (mine) return talk();
  const small = chatter(message, who, world, ctx.isPro);
  // "Thank you" to a question is not a yes yet, so the question stays open.
  if (small && memory.waiting?.for === "yes" && /^You're welcome/.test(small.reply)) {
    return { turn: { reply: "You're welcome! Shall I do it?", choices: [YES, NO], memory: { waiting: memory.waiting } } };
  }
  if (small) return { turn: small };
  // Help articles are for questions about the app. "Hi, I am back" is not one of them.
  const named = IN_APP.test(message);
  const telling = TELLING.test(message) && !FAULT.test(message);
  if ((named || ASKS.test(message)) && !telling && matcher.sure(message)) return talk();
  if (ABOUT_APP.test(message) && !telling) {
    const reply = respond({ message, state, matcher, ctx });
    // "Is it one of these?" only helps someone who asks about the app.
    if (reply.unsure !== "no" && (named || !reply.unsure)) return { support: reply };
  }
  return { turn: guess(message, world, tidyTitle) };
}

/**
 * Browsers give several guesses for what they heard. The first one that means something
 * clear is taken, so "add Jim at 6" becomes "add gym at 6" only when that helps.
 */
export function understand(guesses: string[], who: Who, memory: Memory, world: World, known: Knowledge) {
  const all = guesses.slice(0, 5).map((message) => ({ message, thought: decide(message, who, memory, world, known) }));
  const clear = ({ thought }: (typeof all)[number]) =>
    "support" in thought ? !thought.support.unsure : !thought.turn.unsure;
  return all.find(clear) ?? all[0];
}
