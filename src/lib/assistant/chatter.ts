import {
  atTime,
  clean,
  COMMON,
  count,
  dayName,
  describe,
  DOING,
  inOrder,
  isOpen,
  near,
  read,
  upper,
  words,
  type Turn,
  type Waiting,
  type World,
} from "@/lib/assistant/basics";
import { brief } from "@/lib/assistant/planner";
import { OPEN_MAIN, START_CHOICES } from "@/lib/assistant/settings";
import { addDays, formatTime, getTimeGreeting, timeToMinutes } from "@/lib/date";

/**
 * Everyday talk, and what to say when a sentence isn't clear. The assistant never
 * stops at "I don't understand": it always offers something to press or to say next.
 */

export type Who = "main" | "support";

export const ASK_TEAM = "Talk to a person";
export const VOICE_CHOICE = "Change the voice";
const DO_SOMETHING = ["What do I have today?", "Plan my day", "What can you do?"];
const HELP_WITH = START_CHOICES.slice(0, 3);

const GREETINGS = /\b(?:good ?(?:morning|afternoon|evening|night|day)|hi+|hey+|hello+|hola|namaste|namaskar|yo|hiya|greetings)\b/gi;
const TO_WHOM = /\b(?:a|an|and|or|very|to|you|too|all|there|it'?s me|its me|this is me|aurelia|assistant|my|dear|friend|buddy|bro|brother|man|dude|sir|ma'?am|madam|boss|mate|yaar|everyone|again)\b/gi;
/** Greetings and nothing else, in any mix: "good morning, good evening my friend". */
const isHello = (text: string) => /^(?:morning|evening|afternoon)$/i.test(text) || (text.match(GREETINGS) ?? []).length > 0 && !/\p{L}/u.test(text.replace(GREETINGS, "").replace(TO_WHOM, ""));
const onlyNight = (text: string) => /night/i.test(text) && (text.match(GREETINGS) ?? []).every((word) => /night/i.test(word));
const PAL = "(?: (?:today|now|right now|then|man|bro|buddy|dude|dear|friend|my friend|aurelia|sir|mate|yaar))*";
const LEAD = /^(?:(?:hi+|hey+|hello+|ok(?:ay)?|so|well|aurelia|assistant|please|umm?|uhh?)[\s,.!]+)+(?=\S)/i;
const HOW_ARE_YOU =
  new RegExp(`^(?:how(?:'s| is| are| r|re|'re) (?:you|u|things|it|it going|everything|life|your day)(?: doing| going| feeling| all)*|what'?s up|what is up|wass?up|sup|how do you (?:do|feel)|how have you been|how was your (?:day|night|sleep|morning|weekend)|what are you (?:doing|up to)|(?:what|how) about you|and you|(?:are )?you (?:good|okay|ok|fine|alright|all right)|(?:did|have) you (?:sleep|slept)(?: well)?|how did you sleep|what(?:'s| is) happening)${PAL}$`, "i");
const FINE = /^(?:i(?:'m| am) |we(?:'re| are) |it(?:'s| is| was) |all |pretty |very |also |doing |quite |just )*(?:good|fine|great|okay|ok|well|happy|amazing|not bad|excited)(?:[ ,]+(?:today|too|as well|thanks|thank you|and|you|what about you|how about you|and you|how are you|man|bro))*$/i;
const THANKS =
  /^(?:ok(?:ay)?[ ,.!]*)?(?:thanks?(?: you)?|thank u|thx|ty|great|perfect|awesome|cool|nice|good|wonderful|excellent|well done|good job|nice work|you(?:'re| are) (?:the best|(?:doing )?(?:really )?(?:great|well|good)|amazing|awesome|my (?:best )?friend|so (?:good|helpful|smart|kind)|very (?:good|helpful|smart))|i (?:love|like) (?:you|this|it|this app|aurelia|your voice))(?: so much| a lot| very much| for (?:that|this|everything|your help|the help|helping(?: me)?)| aurelia| man| bro| buddy| dude| dear| my friend| sir| mate| yaar)*$/i;
const BYE =
  /^(?:bye+(?: bye)?|goodbye|see you(?: later| soon| tomorrow)?|no thanks?(?: you)?|that'?s (?:all|it)(?: for now| thanks?)?|that is all|stop(?: listening| talking| it)?|be quiet|ok(?:ay)?|nothing(?: else)?|never ?mind(?: that| it)?|forget (?:it|that|about it)|leave it|i'?m done|that will be all)$/i;
const OKAY = /^ok(?:ay)?$/i;

const plain = (message: string) => clean(message).replace(/[\s.!?]+$/, "");
/** The talk is over, so voice mode can stop listening. "Never mind" may only answer the open question. */
export const saysBye = (message: string, waiting?: Waiting) =>
  BYE.test(plain(message)) &&
  !OKAY.test(plain(message)) &&
  !(waiting && !(waiting.for === "things" && waiting.soft) && /^(?:never|forget|leave|no|nothing)\b/i.test(plain(message)));

/** Says the last answer again. */
export const saysAgain = (message: string) =>
  /^(?:(?:can you |please )*(?:repeat|say)(?: (?:that|it|this))?(?: again| once more)?(?: please)?|what did you (?:just )?say|(?:sorry|pardon|excuse me|what|huh|come again|once more|say again|again)(?: please)?|i (?:didn'?t|did not) (?:hear|catch|get) (?:that|you|it))$/i.test(plain(message));

/** Wishes about how it sounds. They come before everything else. */
export function voiceWish(message: string): Turn | null {
  const text = plain(message).replace(LEAD, "");
  if (
    /^(?:(?:can|could) you )?(?:please )?(?:speak|talk|read|go)(?: (?:a )?(?:bit|little))?(?: more)? (?:slower|faster|slowly|quickly|louder|quieter|clearer|clearly|up)\b/i.test(text) ||
    /^(?:slower|faster|louder|quieter)(?: please)?$/i.test(text) ||
    /\b(?:change|choose|pick|select|switch|different|another|other|better|nicer|new) (?:(?:the|your|a|to|of|an) )*(?:voice|voices|accent)\b/i.test(text) ||
    /^(?:open |show )?(?:the )?voice (?:settings|options|speed)$/i.test(text) ||
    /\byour (?:voice|accent) (?:is|sounds)\b.*\b(?:bad|robot\w*|weird|strange|boring|ugly|fast|slow|terrible|horrible)\b/i.test(text)
  ) {
    const loud = /\b(?:louder|quieter|speak up|talk up)\b/i.test(text);
    return {
      reply: loud ? "You set how loud I am with the volume buttons of your device. My voice and my speed you can choose here." : "Here you can choose my voice and how fast I speak. Press play to hear one.",
      panel: "voice",
      memory: {},
    };
  }
  return null;
}

const JOKES = [
  "Why did the calendar go on a diet? It had too many dates.",
  "Why was the maths book sad? It had too many problems.",
  "What did one wall say to the other? I'll meet you at the corner.",
  "Why did the student eat the homework? The teacher said it was a piece of cake.",
  "I wanted to tell you a joke about time travel, but you didn't like it.",
];
const CHEERS = [
  "You don't have to do it all. Do one small thing, and the next one gets easier.",
  "Ten minutes now is worth more than a perfect hour later.",
  "You have finished hard days before. This one counts too.",
];
let turnOf = 0;
const oneOf = (items: string[]) => items[turnOf++ % items.length];

/** Small sums, like "25 times 4" and "15% of 200". */
function sum(text: string): string | null {
  const asked = text.replace(/^(?:what(?:'s| is)|how much is|calculate|work out|solve|compute)\s+/i, "");
  const share = asked.match(/^(\d+(?:\.\d+)?) ?(?:%|percent) of (\d[\d,]*(?:\.\d+)?)$/i);
  const pretty = (n: number) => (Number.isFinite(n) && Math.abs(n) < 1e15 ? Number(n.toFixed(6)).toLocaleString("en-US", { maximumFractionDigits: 6 }) : null);
  if (share) return pretty((Number(share[1]) * Number(share[2].replace(/,/g, ""))) / 100);
  const parts = asked
    .replace(/,(?=\d{3})/g, "")
    .replace(/\bplus\b|\band\b/gi, "+")
    .replace(/\bminus\b/gi, "-")
    .replace(/\b(?:times|multiplied by|into)\b|[x×](?=\s*\d)/gi, "*")
    .replace(/\b(?:divided by|over)\b|÷/gi, "/")
    .replace(/\s+/g, "")
    .match(/^(-?\d+(?:\.\d+)?)((?:[-+*/]\d+(?:\.\d+)?)+)$/);
  // "5/1" and "3-4" alone may be a day or hours, so a sum needs a question around it.
  if (!parts || (asked === text && !/[*+]/.test(parts[2]))) return null;
  const numbers = [Number(parts[1])];
  const signs: string[] = [];
  for (const [, sign, n] of parts[2].matchAll(/([-+*/])(\d+(?:\.\d+)?)/g)) {
    if (sign === "*") numbers.push(numbers.pop()! * Number(n));
    else if (sign === "/") numbers.push(numbers.pop()! / Number(n));
    else {
      signs.push(sign);
      numbers.push(Number(n));
    }
  }
  return pretty(numbers.reduce((total, n, i) => (signs[i - 1] === "-" ? total - n : total + n)));
}

/** Letters of other alphabets, or Hindi written with English letters. */
const otherLanguage = (text: string) =>
  /[\u0600-\u06ff\u0900-\u0dff\u3040-\u30ff\u4e00-\u9fff\u0400-\u04ff]/.test(text) ||
  (text.toLowerCase().match(/\b(?:mujhe|mera|meri|mere|kal|aaj|parso|hai|hain|kya|kaise|kaam|karo|karna|karni|jana|jaana|baje|subah|shaam|raat|nahi|nahin|acha|accha|bhai|yaad|dila|dilana|dena|chahiye|kab|kahan|kyu|kyun|theek|matlab|samajh|batao|bolo)\b/g) ?? []).length >= 2;

const OUTSIDE =
  /\b(?:weather|temperature|rain(?:ing)?|forecast|news|headlines?|cricket score|score of|stock|share price|bitcoin|exchange rate|president|prime minister|capital (?:city )?of|population|translate|meaning of|definition of|synonym|recipe|lyrics|movie|google|youtube video|wikipedia|search (?:the )?(?:web|internet|online)|who (?:is|was|invented|discovered|won)|write (?:me )?(?:an? )?(?:essay|poem|story|letter|email|code|song)|(?:what|which) (?:is|are) (?:the )?(?:best|largest|biggest|smallest|tallest|fastest) \w+ in)\b/i;

const HEAVY = /\b(?:sad|down|lonely|low|upset|depressed|hopeless|heartbroken)\b/i;
const FEEL =
  /^i(?:'m| am| feel| am feeling|'m feeling| have been| was)(?: so| very| really| a bit| a little| too| feeling| just| all)* (?:tired|sleepy|exhausted|stressed|anxious|nervous|worried|sad|down|lonely|angry|upset|low|overwhelmed|depressed|hopeless|heartbroken|burn(?:ed|t) out)\b/i;
const BAD_DAY =
  /^(?:(?:i(?:'ve| have)? (?:had|got)|it(?:'s| is| was| has been)|this (?:is|was)|today (?:is|was)|my day (?:is|was)|what)(?: been)?(?: such)?(?: an?)?(?: so| very| really| pretty)? (?:bad|terrible|awful|rough|hard|horrible|tough|long|horrible|stressful|worst)(?: (?:day|week|time|morning|night))?(?: today| ever)?|nothing (?:went|is going) (?:right|well)(?: today)?)$/i;
const FAILED =
  /^i(?:'ve| have)? (?:just )?(?:failed|lost|messed up|screwed up|did(?:n'?t| not) (?:do well|pass|get)|did (?:bad(?:ly)?|poorly))\b.{0,30}\b(?:exam|test|interview|job|match|game|competition|presentation|result|marks|class|paper)s?\b.{0,20}$/i;
const GOOD_NEWS =
  /^(?:i(?:'ve| have)? (?:just )?(?:passed|won|aced|topped|cracked|did (?:very |really |so )?(?:well|great|good)|got (?:(?:the|a|that|my|my dream) (?:new )?(?:job|offer|role|promotion|scholarship|prize|award|medal|visa|internship)|(?:an? )?(?:a\+?|good|great|full|top|high|the best|\d+%?) (?:marks?|grades?|scores?|results?|news|in)|into (?!bed|trouble|an? (?:fight|accident|argument))|selected|promoted|hired|engaged)|(?:had|have had) (?:an? )?(?:great|good|amazing|wonderful|nice|lovely|perfect|awesome|productive) (?:day|week|time|morning))\b(?! (?:to|at \d|on \w+day|tomorrow)).{0,40}|(?:today|it|my day) (?:is|was)(?: an?| so| very| really)* (?:great|good|amazing|wonderful|nice|lovely|perfect|awesome|productive)(?: day)?(?: today)?|i(?:'m| am| feel)(?: so| very| really)* (?:happy|excited|proud|great)(?: today| now)?)$/i;

/** Feelings and the language. These are never tasks, so they are looked at first. */
export function heart(message: string, who: Who, world: World): Turn | null {
  const text = plain(message).replace(LEAD, "");
  const main = who === "main";
  const next = main ? DO_SOMETHING : HELP_WITH;
  const say = (reply: string, choices: string[]): Turn => ({ reply, choices, memory: {} });
  const name = world.name ? `, ${world.name}` : "";
  const lighter = main ? [/\b(?:exam|exams|test|tests)\b/i.test(text) ? "Make me a study plan" : "Clear my day", "What should I do first?", "Start a focus session"] : ["How do I start a focus timer?", ...HELP_WITH.slice(0, 2)];

  if (/^(?:can|do) you (?:speak|talk|understand|know)(?: in)? english\b|^(?:i(?:'m| am)?|we(?:'re| are)?) (?:speak(?:ing)?|talk(?:ing)?)(?: in)? english\b|^(?:speak|talk) (?:in )?english$/i.test(text)) {
    return say("Yes, of course! Just talk to me the way you talk to a friend.", next);
  }
  if (otherLanguage(text) || /^(?:can|do) you (?:speak|talk|understand|know)(?: in)? (?:hindi|bengali|bangla|assamese|tamil|telugu|marathi|gujarati|punjabi|urdu|spanish|french|german|arabic|chinese|\w+ese|other languages?)\b|^(?:speak|talk) (?:in )?(?:hindi|bengali|assamese|spanish|french|urdu)$/i.test(text)) {
    return say("I only know English so far. Say it in simple English, and names or places in your own language are fine.", main ? ["What do I have today?", "Add a task", ASK_TEAM] : [...HELP_WITH, ASK_TEAM]);
  }

  if (FEEL.test(text)) {
    return say(
      HEAVY.test(text)
        ? `I'm sorry you feel that way${name}. A short walk, some water or talking to someone you trust can help.${main ? " I'm only a program, but I can make your day lighter." : " I'm only a program, but you are not alone with it."}`
        : `That sounds hard${name}. Take a slow breath and a short break first.${main ? " Then I can help you make the day lighter." : " A few calm minutes in Focus Studio can help too."}`,
      lighter
    );
  }
  if (BAD_DAY.test(text)) return say(`I'm sorry it was like that${name}. One hard day doesn't undo the good ones.${main ? " Shall I make the rest of it lighter?" : " Rest a little, and start small tomorrow."}`, lighter);
  if (FAILED.test(text)) return say(`I'm sorry${name}, that hurts. It says something about one day, not about you. Rest first, and then we plan the next try.`, main ? ["Make me a study plan", "Clear my day", "What should I do first?"] : lighter);
  if (GOOD_NEWS.test(text)) return say(`That is wonderful${name}! Well done. Take a moment to enjoy it.`, main ? ["What's next?", "Plan my day", "Tell me a joke"] : HELP_WITH);
  if (/^(?:give|tell|say)(?: me)? (?:(?:some|a|any|good) )*(?:advice|tips?)$|^(?:tell|say)(?: me)? something (?:nice|good|kind|positive|motivating)$|^any (?:advice|tips)$/i.test(text)) {
    return say(oneOf(CHEERS), main ? ["What should I do first?", "Plan my day", "Start a focus session"] : lighter);
  }
  if (/^(?:how (?:can|do|should|to) ?(?:i )?(?:stop procrastinating|focus(?: better| more)?|concentrate(?: better| more)?|be (?:more )?productive|study better)|i (?:can'?t|cannot|can not|am not able to) (?:focus|concentrate|study)|i keep (?:procrastinating|getting distracted)|i(?:'m| am) (?:procrastinating|distracted))(?: today| now| on anything| at all)?$/i.test(text)) {
    return say("Pick one small thing and give it 25 minutes, with the phone out of reach. Then take 5 minutes off. The first two minutes are the hardest.", main ? ["Start a focus session", "What should I do first?", "Block Reels and Shorts"] : ["How do I start a focus timer?", "Block Reels and Shorts"]);
  }
  if (/^(?:how (?:can|do|should|to) ?(?:i )?(?:sleep (?:better|early|earlier|well|faster)|fall asleep(?: faster)?|wake up early)|i (?:can'?t|cannot) sleep)$/i.test(text)) {
    return say("Go to bed at the same time each day, keep the last half hour free of screens, and keep the room cool and dark. If it goes on for weeks, a doctor can help.", main ? ["Remind me to sleep at 10 pm", "Show my habits", "What's next?"] : ["How do I set a reminder?", "How do I write down my sleep?"]);
  }
  return null;
}

/** Everyday talk. Returns null when the sentence is about something else. */
export function chatter(message: string, who: Who, world: World, isPro: boolean): Turn | null {
  const whole = plain(message);
  const text = isHello(whole) ? whole : whole.replace(LEAD, "");
  const main = who === "main";
  const name = world.name ? `, ${world.name}` : "";
  const next = main ? DO_SOMETHING : HELP_WITH;
  const say = (reply: string, choices: string[] = [], more: Partial<Turn> = {}): Turn => ({ reply, choices, memory: {}, ...more });

  if (isHello(text) && !onlyNight(text)) {
    const greeting = /\bgood ?(?:morning|afternoon|evening)/i.test(text) ? getTimeGreeting(Math.floor(world.now / 60)) : "Hi";
    return main ? whatNow(world, `${greeting}${name}!`) : say(`${greeting}${name}! What can I help you with?`, START_CHOICES);
  }
  if (isHello(text) || /^(?:sleep well|i(?:'m| am) going to (?:bed|sleep))$/i.test(text)) {
    return main ? say(`Good night${name}! ${brief(world, addDays(world.today, 1)).reply} Sleep well.`) : say(`Good night${name}! Sleep well.`);
  }
  if (HOW_ARE_YOU.test(text)) {
    const fine = /\bhow was\b|\bsle(?:ep|pt)\b/i.test(text) ? "All good here, thank you for asking!" : /\bup\b|\bsup\b|what are you/i.test(text) ? "All good, I'm here for you!" : "I'm doing well, thank you!";
    return main ? whatNow(world, fine) : say(`${fine} What can I help you with?`, START_CHOICES);
  }
  if (FINE.test(text) && !/^(?:good|great|okay|ok|well)$/i.test(text)) {
    const back = /\b(?:about|and|how are) you\b/i.test(text) ? "I'm glad to hear that! I'm doing well too." : "I'm glad to hear that!";
    return main ? whatNow(world, back) : say(`${back} What can I help you with?`, next);
  }
  if (/^(?:(?:it(?:'s| is) )?(?:very |so )?(?:nice|good|great|pleased|glad|happy)|pleasure) to (?:meet|see|talk to|hear) (?:you|from you)(?: too| again)?$/i.test(text)) {
    return main ? whatNow(world, `Nice to meet you too${name}!`) : say(`Nice to meet you too${name}! What can I help you with?`, START_CHOICES);
  }
  if (/^(?:i(?:'m| am| was)?(?: just| only)* (?:testing|checking|trying|playing with)(?: you| this| it| out| the app| your voice| something)*|(?:this is|it's) (?:just |only )?a test|test(?:ing)?(?: test(?:ing)?| one| two| three| 1| 2| 3)+|just (?:testing|checking))$/i.test(text)) {
    return say("Go ahead, I'm ready! Tell me something you have to do and when, or ask what is planned for today.", next);
  }
  if (/^(?:(?:can you |please |just )*(?:talk|speak)(?: (?:to|with) me)?(?: please| now)?|(?:say|tell me|tell) something(?: else| new)?|let'?s (?:talk|chat)|(?:can|could) (?:we|i) (?:talk|chat)(?: (?:to|with) you)?|i (?:want|need|would like) to (?:talk|chat)(?: (?:to|with) you)?)$/i.test(text)) {
    return main ? whatNow(world, `Sure${name}, I'm listening!`) : say(`Sure${name}, I'm listening! What is it about?`, START_CHOICES);
  }
  if (/^(?:no[, ]+)*(?:(?:that|this|it)(?:'s| is| was) )?(?:totally |completely |all )?(?:wrong|not right|not correct|incorrect|not that|not like that|not it)$/i.test(text)) {
    return main ? say("Sorry about that. What should I do instead?", ["Add a task", "What do I have today?", ASK_TEAM]) : say("Sorry about that. What do you need?", [...HELP_WITH, ASK_TEAM]);
  }
  if (main && /^why (?:did|have|do) (?:you )?(?:you )?(?:add|put|plan|move|change|delete|write|save|schedule|do|make|create|added|done|made|saved)(?: (?:that|this|it|them|a task|the task|so))*$/i.test(text)) {
    return say("Because I understood that you wanted it. If that was wrong, I take it back at once.", ["Undo", "What do I have today?"]);
  }
  if (/^(?:(?:i(?:'m| am) )?not (?:so )?sure|i (?:do(?:n'?t| not)|have no) (?:know|idea)|no idea|dunno|idk)(?: (?:yet|now|today|really|man|bro))*$/i.test(text)) {
    return main
      ? say("No problem! Shall I plan your day for you, or tell you what to start with?", ["Plan my day", "What should I do now?", "What do I have today?"])
      : say("No problem! Choose one of these, or tell me in your own words.", START_CHOICES);
  }
  const called = text.match(/^(?:my name is|you can call me|call me) (\p{L}[\p{L}'-]{1,20})$/iu);
  if (/^(?:(?:i(?:'m| am) )?(?:so )?sorry(?: about that| for that)?|(?:my|that was my) (?:mistake|fault|bad)|sorry,? my (?:mistake|fault|bad)|oops)$/i.test(text)) return say("No problem at all! What would you like to do?", next);
  if (/^(?:long time no see|i missed you|i hope you(?:'re| are) (?:well|good|fine|okay|doing (?:well|good|fine|okay))|have a (?:nice|good|great|lovely) day)(?: too)?$/i.test(text)) {
    return main ? whatNow(world, /hope|have a/i.test(text) ? "Thank you, the same to you!" : `Good to see you again${name}!`) : say("Thank you! What can I help you with?", START_CHOICES);
  }
  if (called) {
    const hi = `Nice to meet you, ${upper(called[1])}!`;
    return main ? whatNow(world, hi) : say(`${hi} What can I help you with?`, START_CHOICES);
  }
  // "I said task, not text."
  if (main && text.split(" ").length < 11 && /\btasks?\b.*\bnot\b.*\b(?:te[xs]t|tax|desk|task)s?\b|\bnot\b.*\b(?:te[xs]t|tax|desk|task)s?\b.*\btasks?\b/i.test(text)) {
    return say("Got it, a task! What is it, and when?", [], { memory: { waiting: { for: "title", date: null, start: null, end: null } } });
  }
  if (/^(?:not much|nothing (?:much|special|really|yet)|not really|no plans?|i(?:'ve| have)? (?:got )?(?:no plans?|nothing(?: to do| planned)?))(?: today| yet| really| now)*$/i.test(text)) {
    return say("A quiet day is nice too! Tell me when something comes up.", main ? ["Plan my day", "Add a task", "Tell me a joke"] : []);
  }
  if (/^(?:i(?:'m| am) (?:back|here|home|ready|awake|up)|i (?:just )?(?:woke|got) up|i(?:'ve| have)? (?:just )?(?:come|came|got) (?:back|home))(?: again| now)*$/i.test(text)) {
    return main ? whatNow(world, `${/\b(?:back|home|here)\b/i.test(text) ? "Welcome back" : "Good to hear"}${name}!`) : say(`Hi${name}! What can I help you with?`, START_CHOICES);
  }
  if (/\b(?:thanks|thank (?:you|u)|thx)\b/i.test(text) && text.split(" ").length < 9 && !/\b(?:but|add|remind|delete|move|send|write|card|note|letter|say|call|email|how|what|why|when|where|can|could|not)\b/i.test(text) && !read(text, world).hasDate) return say("You're welcome!");
  if (THANKS.test(text)) return say(/\b(?:you|voice|app|aurelia)\b/i.test(text) && !/thank/i.test(text) ? "Thank you, that is kind! What else can I do for you?" : "You're welcome!");
  if (BYE.test(text)) return say(OKAY.test(text) ? "Okay. What shall we do next?" : "Okay. I'm here when you need me.", OKAY.test(text) ? next : []);
  if (/^(?:yes|yeah|yep|sure|no|nope|nah)$/i.test(text)) {
    return say(/^(?:n)/i.test(text) ? "Okay. Is there something else?" : "Good! What would you like?", next);
  }

  if (/^(?:can|do|did|are) you (?:able to )?(?:hear|listen(?:ing)?(?: to)?) ?(?:me)?(?: now)?$|^(?:are you there|you there|is anyone there|testing|mic(?:rophone)? test|test)$/i.test(text)) {
    return say(`Yes, I'm here${name}. Go ahead.`, next);
  }
  if (/^(?:who|what) are you$|^what(?:'s| is) your name$|^(?:tell me about|introduce) yourself$|^are you (?:an? )?(?:real )?(?:ai|a\.i\.|robot|bot|human|person|real|chatgpt|siri|alexa|gemini|program|machine|artificial intelligence)(?: person| human)?$|^(?:is this|am i talking to) (?:an? )?(?:real )?(?:ai|bot|robot|human|person)$|^who (?:made|built|created) you$/i.test(text)) {
    return main
      ? say("I'm your planning assistant. I'm a program, not a person. I can plan your day, add and move tasks, find free time, make study plans and track your habits. Just tell me what you need.", DO_SOMETHING)
      : say("I'm the support assistant. I'm a program, not a person. I explain how the app works and help when something goes wrong. If I can't solve it, our team will.", START_CHOICES);
  }
  if (/^(?:tell|say|give)(?: me)? (?:a|another|one more|some) (?:funny )?jokes?$|^(?:make me laugh|joke|another one)$/i.test(text)) return say(oneOf(JOKES), ["Tell me another joke", ...next.slice(0, 2)]);
  if (/^(?:motivate|encourage|inspire|cheer) me(?: up)?$|^(?:i need|give me)(?: some)? (?:motivation|encouragement|energy)$|^i (?:have no|don'?t have(?: any)?) (?:motivation|energy)$|^i(?:'m| am| feel)(?: so| very| really| a bit| feeling)* (?:lazy|unmotivated)$/i.test(text)) {
    return say(oneOf(CHEERS), main ? ["What should I do first?", "Start a focus session"] : []);
  }
  if (/^i(?:'m| am| feel)(?: so| very| really| a bit| feeling| just)* (?:bored|free)(?: today| now)?$/i.test(text)) {
    return main ? say("Then this is a good moment for something you like, or for one small task.", ["What should I do first?", "Tell me a joke"]) : say("Have a look around the app! My Year and Goals & Forest are the prettiest places.", HELP_WITH);
  }
  if (/\b(?:you(?:'re| are)(?: so| very| really)? (?:stupid|dumb|useless|bad|slow|wrong|terrible|annoying|not (?:good|smart|helpful))|you (?:don'?t|do not|didn'?t|did not|never|can'?t) (?:understand|get|listen|help)|that(?:'s| is) not what i (?:said|asked|meant|want(?:ed)?)|you(?:'re| are) (?:not |never )(?:understanding|getting|listening|hearing|helping)|i (?:didn'?t|did not|never) (?:say|said|ask|mean|want) (?:that|this|it)|this is (?:useless|not working|so bad)|why (?:do(?:n'?t| not)|can(?:'?t|not)|are(?:n'?t| not)) you (?:listen\w*|understand\w*|get\w*|hear\w*|help\w*|answer\w*)|(?:that|it) was (?:wrong|not right)|you got (?:it|me) wrong|you (?:heard|understood)(?: me| it| that)? wrong|you mis(?:heard|understood)|wrong answer|i hate (?:you|this))\b/i.test(text)) {
    return main
      ? say("I'm sorry, I got that wrong. Let's try again: what would you like me to do?", ["Add a task", "What do I have today?", "Undo", ASK_TEAM])
      : say("I'm sorry about that. Tell me in a few short words what you need, and I'll try again. A person can help you too.", [...HELP_WITH, ASK_TEAM]);
  }
  if (/^(?:(?:but |so |sorry )?what (?:do|did|does) (?:you|that|this|it) (?:mean|say)(?: by (?:that|this|it))?|what(?:'s| is| was) (?:this|that|the meaning|the meaning of (?:this|that)|it)(?: supposed to mean| about| thing)?|what are you (?:saying|talking about|telling)(?: me)?|i (?:do(?:n'?t| not)|did(?:n'?t| not)|can(?:'?t|not)) (?:understand|get|follow)(?: (?:you|that|what you (?:say|said|mean|are saying)))?|why (?:are|do|did) you (?:say(?:ing)?|ask(?:ing)?|tell(?:ing)?)(?: me)?(?: that| this| it| like that)?|(?:that|this|it)(?: does| do)?(?:n'?t| not) make(?:s)? (?:any )?sense|(?:that|this) makes no sense)$/i.test(text)) {
    return main
      ? say("Sorry, that was confusing. It's simple: you tell me what you have to do and when, and I put it in your plan. What would you like to do?", ["Add a task", "What do I have today?", "What can you do?"])
      : say("Sorry, that was confusing. Tell me what you want to do in the app, or what went wrong, and I explain it step by step.", [...HELP_WITH, ASK_TEAM]);
  }

  if (/^i(?:'m| am| feel)(?: so| very| really| a bit| just| completely| totally)* (?:confused|lost|stuck)$|^i (?:don'?t|do not|can'?t|cannot) (?:understand|get)(?: (?:it|this|that|anything|this app|the app|how (?:this|it|the app) works))?$|^i (?:don'?t|do not) know (?:what to do|where to (?:start|begin)|how (?:this app|this|it|the app) works|how to use (?:this app|this|it|the app))(?: now| here| next)?$|^(?:this|it|that|everything|the app|this app)(?:'s| is)(?: too| so| very| really| a bit| all)* (?:confusing|hard|difficult|complicated)(?: to (?:use|understand))?(?: for me)?$/i.test(text)) {
    return main
      ? say("No problem, we go step by step. Shall we look at your day, or do you want to know how something works?", ["What do I have today?", "Plan my day", "How do I use something?", ASK_TEAM])
      : say("No problem, we go step by step. Which part is unclear?", ["How do I add a task?", "What is the forest?", "What is the Not-To-Do List?", "What does this app do?", ASK_TEAM]);
  }
  if (/^what(?:'s| is) this (?:page|screen|place|tab|part)(?: for| about)?$|^where am i$/i.test(text)) {
    return say("Which page do you mean? I can explain each of them.", ["What is the forest?", "What is the Not-To-Do List?", "What is Focus Studio?", "What is Digital Wellbeing?"]);
  }

  const result = sum(text);
  if (result) return say(`That is ${result}.`);
  if (/^(?:play|put on|start)(?: me)?(?: some| a| the)? (?:\w+ )?(?:music|song|songs|sounds?|rain|lofi|lo-fi)\b/i.test(text)) {
    return main
      ? say("I can't play songs, but Focus Studio has calm sounds.", ["Start a focus session"])
      : say("The app has calm sounds in Focus Studio, the headphones button.", ["How do I use calm sounds?"]);
  }
  if (OUTSIDE.test(text) && !/\b(?:app|aurelia|my (?:task|plan|account)s?)\b/i.test(text)) {
    return say(
      main ? "I can't look that up. I know your plans, your habits and this app." : "I can't look that up. I know everything about this app, so ask me how something works or what went wrong.",
      main ? DO_SOMETHING : START_CHOICES.slice(0, 4)
    );
  }
  if (/^(?:what (?:all )?(?:can|do) (?:you|u) (?:do|know)(?: (?:for me|here))?|how (?:can|do) you help(?: me)?|what are you (?:able to do|for|good at)|what can i (?:ask|say)(?: (?:you|here))?)$/i.test(text) && !main) {
    return say(
      `I explain the app and help when something goes wrong. Ask me things like "How do I set a reminder?", "What is the Not-To-Do List?" or "Why didn't my alarm ring?". If I can't solve it, I send it to our team.\nI don't change your planner. ${isPro ? "Your main assistant, in the top right corner, does that." : "The main assistant, in the top right corner, does that. It is part of Pro."}`,
      HELP_WITH
    );
  }
  if (/^(?:help|help me|i need help|i have a question|can you help(?: me)?|i need (?:some )?assistance)$/i.test(text)) {
    return main ? say("Of course. What do you need?", ["Plan my day", "Add a task", "How do I use something?", ASK_TEAM]) : say("Of course. What is it about?", START_CHOICES);
  }
  return null;
}

/** How the day stands, in a sentence or two, and the question a friend would ask. */
function whatNow(world: World, lead: string): Turn {
  const late = world.now >= 21 * 60;
  const open = world.tasks.filter((t) => isOpen(t) && t.scheduled_date === world.today).sort(inOrder(world));
  const next = open.find((t) => (timeToMinutes(t.start_time) ?? -1) >= world.now);
  const stands = open.length
    ? `You have ${count(open.length, "task")} left today.${next ? ` Next is "${next.title}" at ${formatTime(next.start_time, world.timeFormat)}.` : ""}`
    : late
      ? "Nothing is left for today."
      : "Your day is still free.";
  const day = late ? addDays(world.today, 1) : world.today;
  const ask = late ? "Shall we plan tomorrow?" : "What shall we do today?";
  return {
    reply: `${lead} ${stands} ${ask}`,
    // Said aloud it is short, so the person is soon heard again.
    speech: `${lead} ${ask}`,
    // A few, starting with the next one. A long list would push the question off a phone.
    show: open.slice(next ? open.indexOf(next) : 0).slice(0, 3).map((t) => t.id),
    choices: late ? ["Plan my day for tomorrow", "Add a task", "What do I have tomorrow?"] : ["Plan my day", "Add a task", "What do I have today?"],
    memory: { about: open.length === 1 ? [open[0].id] : [], listed: true, waiting: { for: "things", date: day, soft: true } },
  };
}

/** The first words of the main assistant. */
export const greeting = (world: World): Turn => whatNow(world, `${getTimeGreeting(Math.floor(world.now / 60))}${world.name ? `, ${world.name}` : ""}!`);

const TO_DO = new RegExp(`^(?:${DOING})\\b`, "i");

/** The main assistant isn't sure what is meant: it offers the likely wishes. */
export function guess(message: string, world: World, tidy: (title: string) => string): Turn {
  const text = plain(message).replace(LEAD, "");
  const spoken = words(text);
  const asks = /\?\s*$|^(?:who|what|when|where|why|how|which|can|could|is|are|do|does|did|will|should|tell me|explain)\b/i.test(message.trim());

  // It names a task: what should happen with it?
  const known = world.tasks
    .filter(isOpen)
    .map((task) => ({ task, own: words(task.title) }))
    .filter(({ own }) => {
      // "Yoga" is enough for "Yoga class", and so is "something with the yoga class".
      const telling = own.filter((w) => !COMMON.has(w));
      const named = (list: string[], by: string[]) => list.length > 0 && list.every((w) => by.some((x) => near(w, x)));
      return (named(spoken, own) && spoken.some((w) => !COMMON.has(w))) || (named(telling, spoken) && spoken.length <= own.length + 4);
    })
    .map(({ task }) => task)
    .sort(inOrder(world));
  if (known.length) {
    const [task] = known;
    const soon = task.scheduled_date > world.today;
    return {
      unsure: true,
      reply: `Do you mean ${describe(task, world)}? What shall I do with it?`,
      show: [task.id],
      choices: ["It's done", soon ? "Move it to another day" : "Move it to tomorrow", "Delete it"],
      memory: { about: [task.id] },
    };
  }

  // News about something that is not in the plan.
  if (/^i(?:'ve| have)? (?:just |already )?(?:studied|finished|completed|revised|practi[sc]ed|exercised|cleaned|cooked|wrote|gave)\b/i.test(text)) {
    return { reply: "Well done! It isn't among your open tasks, so there is nothing to tick off.", choices: ["What's next?", "What do I have today?"], memory: {} };
  }

  const ready = text.match(/^i(?:'m| am) (?:all |fully |so )?(?:ready|prepared) for (?:my |the |an? )?(.{3,40})$/i);
  if (ready) return { reply: `That's great! Good luck with your ${ready[1].toLowerCase()}!`, choices: ["What's next?", "What do I have today?"], memory: {} };

  // It may be something to do.
  const parsed = read(text, world);
  const title = parsed.hasTitle ? tidy(parsed.title) : "";
  const length = title.split(" ").length;
  const aboutMe = /^(?:i|i'm|im|you|he|she|we|they|it|this|that|there|not|my)\b/i.test(title);
  if (title.length > 2 && length <= 8 && !asks && !aboutMe && !parsed.badDate && /[\p{L}]{3}/u.test(title)) {
    const date = parsed.hasDate && parsed.scheduledDate >= world.today ? parsed.scheduledDate : world.today;
    const task = (day: string) => ({ do: "add" as const, task: { title, scheduled_date: day, start_time: parsed.startTime, end_time: parsed.endTime, category: parsed.category, color_label: parsed.colorLabel, priority: parsed.priority } });
    const tomorrow = addDays(world.today, 1);
    const named = `"${title}"`;
    return {
      unsure: true,
      reply: `${parsed.hasDate || parsed.startTime || TO_DO.test(title) ? "" : `I heard ${named}. `}Shall I add ${parsed.hasDate || parsed.startTime || TO_DO.test(title) ? named : "it"} to your plan for ${dayName(date, world.today)}${atTime(parsed.startTime, world)}?${parsed.hasDate || parsed.startTime ? "" : " Or did you mean something else?"}`,
      choices: ["Yes, add it", ...(date === world.today ? ["Add it tomorrow"] : []), "What can you do?", ASK_TEAM],
      memory: {
        waiting: {
          for: "yes",
          actions: [task(date)],
          reply: `Done! ${named} is planned for ${dayName(date, world.today)}.`,
          no: "Okay, I didn't add it. What shall I do?",
          or: { "Add it tomorrow": { actions: [task(tomorrow)], reply: `Done! ${named} is planned for tomorrow.` } },
        },
      },
    };
  }
  return {
    unsure: true,
    reply: asks
      ? "Sorry, I don't know that one. I know your plans, your habits and this app. Do you want to add a task, or hear what is planned today?"
      : "Sorry, I didn't catch that. Do you want to add a task, or hear what is planned today?",
    choices: ["Add a task", "What do I have today?", "What can you do?", ASK_TEAM],
    memory: {},
  };
}

// --- Support only explains ---------------------------------------------------

/** What the support assistant says when someone asks it to do the work itself. */
export function howInstead(turn: Turn, message: string, isPro: boolean): Turn {
  const { waiting } = turn.memory;
  const steps = waiting?.for === "yes" && waiting.actions.length > 1 && waiting.actions.every((a) => a.do === "add");
  const plans = waiting?.for === "event-day" || steps || (waiting?.for === "yes" && Boolean(waiting.plan));
  if (plans || /\b(?:plan|arrange|organi[sz]e) my (?:day|week|schedule|time)\b/i.test(message)) {
    return {
      reply: `I explain things here, but I don't plan for you. To do it yourself, press the plus button and add each part with its time, like "Study maths at 5".\n${isPro ? "Your main assistant, in the top right corner, can build the whole plan for you." : "Or let the main assistant build the whole plan for you. It is in the top right corner and part of Pro."}`,
      choices: [OPEN_MAIN, "How do I add a task?"],
      link: { label: "Open Today", href: "/today" },
      memory: {},
    };
  }
  const kind =
    turn.actions?.[0]?.do ??
    (!waiting ? "list" : waiting.for === "yes" ? waiting.actions[0]?.do : waiting.for === "target" || waiting.for === "pick" ? "change" : "add");
  const line = upper(
    clean(message)
      .replace(/^(?:(?:please|can you|could you|i want to|i need to|i have to|i have(?: got)?|i've got|i got)\s+)*(?:(?:an?|the)\s+(?!(?:new )?(?:task|event|reminder)))?(?:(?:add|create|schedule|put|set|make|remind me(?: to| about)?)\s+)?(?:(?:a|an|the|my) (?:new )?(?:task|event|reminder)s?\b(?: (?:to|for|called))?\s*)?/i, "")
      .replace(/"/g, "")
  ).slice(0, 60);
  const example = turn.actions || waiting?.for === "yes" ? line : "Dentist on Friday at 4";
  const [text, choice, link]: [string, string | null, Turn["link"] | null] =
    kind === "add"
      ? [`press the plus button, write "${example || "Dentist on Friday at 4"}" in one line, and save it`, "How do I add a task?", { label: "Open Today", href: "/today" }]
      : kind === "change" || kind === "delete"
        ? ["press the task. There you can change its day and time, finish it or delete it", "How do I change a task?", { label: "Open All Tasks Hub", href: "/tasks" }]
        : kind === "add-habit" || kind === "tick-habit" || kind === "delete-habit" || kind === "add-goal" || kind === "delete-goal"
          ? ["open Goals & Forest. Your habits and goals are there", "How do habits work?", { label: "Open Goals & Forest", href: "/goals" }]
          : kind === "checkin"
            ? ["open Today. Water, sleep and steps are below your tasks", "How do I track water?", { label: "Open Today", href: "/today" }]
            : kind === "theme"
              ? ["press the palette button and pick a look", "How do I change the theme?", { label: "Open Settings", href: "/settings" }]
              : kind === "focus"
                ? ["press the headphones button. Focus Studio opens", "How do I start a focus timer?", null]
                : ["open Today for this day, or Calendar for any other day", null, { label: "Open Calendar", href: "/calendar" }];
  return {
    reply: `I explain things here, but I don't change or read your planner. To do it yourself, ${text}.\n${isPro ? "Your main assistant, in the top right corner, can do it for you." : "Or let the main assistant do it for you. It is in the top right corner and part of Pro."}`,
    choices: [OPEN_MAIN, ...(choice ? [choice] : [])],
    link: link ?? undefined,
    memory: {},
  };
}
