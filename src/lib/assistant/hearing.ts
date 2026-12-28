import { clean, DOING, type Waiting } from "@/lib/assistant/basics";

/**
 * What a spoken sentence really says. People don't talk in commands: they greet, start
 * twice, say "okay so basically" and "just add that". And a phone writes "text" where
 * they said "task". This takes all of that away, so that what is left can be understood.
 * It never adds anything of its own.
 */

export interface Heard {
  text: string;
  /** It began with a greeting, which deserves one back. */
  hello: boolean;
}

const WEEKDAY = "monday|tuesday|wednesday|thursday|friday|saturday|sunday";
const NAMES = "there|aurelia|assistant|buddy|friend|my friend|dear|my dear|bro|brother|man|dude|sir|ma'?am|madam|boss|everyone|again|yaar|mate";
const GREETING = `(?:(?:a )?(?:very )?good (?:morning|afternoon|evening|day)|hi+|hey+|hello+|hola|namaste|namaskar|greetings)(?: to you)?(?: (?:${NAMES}))*`;
const DAY = `(?:(?:for|on|by|this|next) )*(?:today|tomorrow|tonight|${WEEKDAY})(?: (?:morning|afternoon|evening|night))?`;
const TIME = "(?:at |around |by )?\\d{1,2}(?::\\d\\d)?(?: ?[ap]\\.?m\\.?| ?o'clock)?(?: in the (?:morning|afternoon|evening)| at night)?";
const WHEN = `(?:${DAY}(?:,? ${TIME})?|at ${TIME.replace("(?:at |around |by )?", "")}(?: ${DAY})?)`;
const A_TASK = "(?:(?:an?|one|another|one more|some|new|this|that|the|my|single|simple|quick|small) )*(?:tasks?|to-?dos?|entry|event|thing)";

const find = (source: string, flags = "gi") => new RegExp(source, flags);

// --- Words the phone gets wrong ------------------------------------------------

const DO = `(?:${DOING})\\b`;
/** What often comes before an order: "okay", "can you", "I want to". */
const ASKING = "((?:(?:ok(?:ay)?|please|yes|yeah|hey|so|now|and|just|(?:can|could|will) you|(?:i|we)(?:'ll|'d)?(?: (?:will|was|want|need|would like|have))?(?: (?:just|only|you|to)){0,3})[ ,]+){0,4})";
const SOON = `(?:today|tomorrow|tonight|on (?:${WEEKDAY})|at \\d)`;
const WRONG: [RegExp, string][] = [
  // Written down by real Android phones for "add a task", "plan my day" and "undo that".
  [find(`^${ASKING}(?:adidas|(?:edit|ad|add|at|had|added|and) (?:an? )?ask|(?:ad|at) tasks?|add (?:attached|attach|attacks?)|attached|attack)(?= for me\\b| please$|$|[ ,]+(?:(?:for|to|called) |${SOON}|${DO}))`, "i"), "$1add a task"],
  [find(`^${ASKING}ad(?:d |d? ?)just (?=(?:by|buy|for|to|${DO}) ?)`, "i"), "$1add a task to "],
  [/^((?:ok(?:ay)? )?(?:i|we) (?:want|need|would like) to|(?:can|could) you) adjust(?= for me$|$)/i, "$1 add a task"],
  [/^(add a task) to (?=(?:to|for)\b)/i, "$1 "],
  [/\b(add(?: a task)?(?: to)?|ad) by (?=[a-z])(?!(?:today|tomorrow|tonight|noon|then|the|next|mon|tues|wednes|thurs|fri|satur|sun))/gi, "$1 buy "],
  [/^ad (?=[a-z])/i, "add "],
  [/\bi haven (?=(?:an? )?(?:exam|appointment|interview|event|assignment|idea|hour)\b)/gi, "I have an "],
  [/\bi have been (?=(?:exam|appointment|interview|event|assignment)\b)/gi, "I have an "],
  [/^at (?=.+ (?:to|on|in|into) (?:my|the) (?:list|to-?do list|calendar|tasks?|plan|planner|schedule)\b)/i, "add "],
  [/^had (?=(?:an?|one|my) .*\b(?:tomorrow|tonight|next)\b)/i, "add "],
  [find(`^(?:amazing|a mating) (?=(?:tomorrow|on (?:${WEEKDAY})|(?:today )?at \\d))`, "i"), "a meeting "],
  [/\b(at|(?:move|change|shift) (?:it|this|that|them) to) sex\b/gi, "$1 6"],
  [/^(?:movie|movies|move) sex$/i, "move it to 6"],
  [/^(add a task|(?:add|at|create|make|new) (?:a )?(?:new )?task) called (?=(?:the|my|mom|mum|mummy|dad|papa|mother|father|sister|brother|grandma|grandpa|doctor|dentist|bank)\b)/i, "add a task call "],
  [/^(?:movie|movies|moving|move eat) (?:to|two|2|too) (?=\d)/i, "move it to "],
  [find(`^will ((?:the|my|this|that) (?:\\S+ ){1,4}?(?:to|for) (?:today|tomorrow|${WEEKDAY}|\\d{1,2}(?::\\d\\d)?(?: ?[ap]\\.?m\\.?| o'clock)?))$`, "i"), "move $1"],
  [/^((?:ok(?:ay)? |please |can you |now )*)(?:lion|line|when|find|fine|blind|land|lan|play|glen|climb|pan|plan|planned) my (?:day|die|dye|they)(?=$|,? (?:for )?(?:today|tomorrow|please)$)/i, "$1plan my day"],
  [/\b(delete|remove|move|finish|edit|change|cancel|open|undo) ((?:the |my |this |that )(?:last |first |next )?)ask\b/gi, "$1 $2task"],
  [/^(?:watch|which|what|whats|was) next$/i, "what's next"],
  [/^(?:once|ones|one's|was|watch) on my (?=(?:schedule|plan|list|calendar)\b)/i, "what's on my "],
  [/(?<!\b(?:morning|afternoon|evening|night)) and (?=(?:morning|evening|afternoon)$)/i, " in the "],
  [find(`^((?!.*\\b(?:today|tomorrow|${WEEKDAY})\\b.* and ).+) and (?=(?:${WEEKDAY}) at \\d)`, "i"), "$1 on "],
  [/\bactually (?:a|i|o|the|eye)'? ?clock\b/gi, "at 3 o'clock"],
  [/^(?:what|march|marc|mac|mock|marked) ((?!(?:is|are|all|else|tasks?|day|time)\b)\S+(?: \S+)?) (?:is|as) done$/i, "mark $1 as done"],
  [/^(?:set|put|create|add|make)(?: me)? (?:an? |the |my )?alarm (?:for|at) (\d{1,2}(?::\d\d)?(?: ?a\.?m\.?| o'clock)?(?: in the morning| tomorrow morning| tomorrow)?)$/i, "wake me up at $1"],
  [/\b(?:to|two|2)[ -]?mor+ow\b/gi, "tomorrow"],
  [/\b(?:tommorow|tomorow|tommorrow|tomarrow|tmrw|tmr)\b/gi, "tomorrow"],
  [/(\d) ?(?:o|oh|a|of|0) ?clock\b/gi, "$1 o'clock"],
  [/\b(\d{1,2}:\d\d) ?o'? ?clock\b/gi, "$1"],
  [/\b(?:meting|meating|mitting|meetin|metting)\b/gi, "meeting"],
  [/\b(dentist|dentist's|dentists|doctor|doctor's|doctors|hair|eye|clinic|hospital) apartment\b/gi, "$1 appointment"],
  // "Add a text" is "add a task", but a text message is a text message.
  [/\b(add|adding|create|make|new|schedule|put|set|save|have|got|insert|at|had|ad|and|edit) ((?:(?:an?|one|another|one more|some|new|this|the|my|two|three|\d) )*)(?:text|tax|tusk|tast|tact|tag|dusk|taste|ask|tasks|texts)(?!'| (?:message|book|return|payment|file|office|to (?!be )[A-Z]))\b/g, "$1 $2task"],
  [find(`\\b(add|create|make|new|at|had|ad) ((?:(?:an?|one|another|new|my) )*)(?:test|desk|disk|text|tax)(?= (?:(?:to|for) )?${DO})`), "$1 $2task"],
  [/^(?:at|had|ad|and|hat|edit|aad|odd) (?=(?:(?:an?|one|another|new|my|one more) )*tasks?\b)/i, "add "],
  [/\b(my|all|the|any|many|today's|missed|open|these|those|left|unfinished) (?:texts|tusks|tasts|tasts|taxes)\b(?! message)/gi, "$1 tasks"],
  [/\b(delete|remove|move|finish|edit|change|rename|undo|cancel|open) (this|that|the|my|the last|my last) (?:text|tusk|tast|desk|tax)$/gi, "$1 $2 task"],
  [/^(?:remained|remain|rewind|reminded|remind|remint|remand|the mind|remember) (?:me|mi|my|may|be|we|mean) (?=to\b)/i, "remind me "],
  [/^(?:remained|remain|rewind|reminded|remint|remind) (?:me|mi) (?=\w)/i, "remind me "],
  [/^remind me (?:two|too|2|do|the) (?!days?\b|hours?\b|minutes?\b|mins?\b|weeks?\b|times?\b)(?=[a-z]+ \w)/i, "remind me to "],
  [/\b(set|add|create|make|give me|need|want|put) ((?:an? |the |one |my )?(?:new )?)remainder(s?)\b/gi, "$1 $2reminder$3"],
  [/^(?:shed|sched|sketch|said|scared|skid) you(?:'ll| will|ll)? (?=(?:an?|the|my|one)\b)/i, "schedule "],
  [/^(?:schedual|scheduled|shedule|skedule) (?=(?:an?|the|my|one)\b)/i, "schedule "],
  [/^(?:plane|plain|plant|planned|clan|plans|blend) (?=(?:my|our|the|out my) (?:\w+ )?(?:day|week|schedule|evening|morning|afternoon)\b)/i, "plan "],
  [/\bto by (?=\w)/gi, "to buy "],
  [/\b(go(?:ing)? to (?:the )?)(?:gem|jim|jym|gim)\b/gi, "$1gym"],
  [/\bmats (?=(?:exam|test|homework|class|tuition)\b)/gi, "maths "],
  [/\bmark (it|this|that|\S+ \S+|\S+) (?:has|is|us) done\b/gi, "mark $1 as done"],
];

// --- What people say around it ---------------------------------------------------

/** What is told after "I want to say that": a plan, an order or a greeting. */
const TELLS = `(?=(?:i|we|there|there's|tomorrow|today|tonight|add|schedule|remind|good (?:morning|evening|afternoon|night)|hello|hi|on (?:${WEEKDAY})|(?:my|the) (?:\\S+ ){1,3}(?:is|are|has)|(?:an?|the|my) (?:meeting|class|exam|appointment))\\b)`;
const START = [
  "(?:just |wait )?(?:a|one) (?:second|minute|moment|sec)|hold on",
  "ok(?:ay)?|alright|all right|so|well|now|and|also|then|means?|actually|basically|see(?! you\\b)|look|listen|yes|yeah|yep|umm?|uhh?|oh|wait|please|just|sorry|like",
  `(?:${NAMES})`,
  "first of all|by the way|you know what|you know|guess what|the thing is|i mean|i think|listen to me|look here|see here|one thing|one more thing|do one thing|(?:can|could|will) you do one thing|let'?s do one thing|for your information|as i said|like i said",
].join("|");
/** These start real orders too: "see my tasks", "just add it". So they go only before a new start. */
const CAREFUL = /^(?:yes|yeah|yep|see|look|like|now|wait|just|listen|one thing|i think|i mean|then|and|also|well|sorry|please|oh)$/i;
const NEW_START = find(`^(?:i|i'm|i've|i'll|we|we're|there|there's|my|add|schedule|remind|create|put|set|make|can|could|will|tomorrow|today|tonight|the task|thank|thanks|that|this|you|no|yes|what|how|good (?:morning|evening|afternoon)|okay|ok|so|basically|actually|listen|just|please|on (?:${WEEKDAY})|${WEEKDAY})\\b`, "i");

const SAYING = [
  // "I will text I have ...", "I'm gonna say I have ...", "I was saying I have ..."
  `(?:no,? |yes,? |see,? )?i(?:'ll|'m|'d|'ve)?(?: (?:will|am|was|would|want|wanted|have|had|need|just|only|now|going|gonna|wanna|like|trying|to|also|again|already|here|forgot|should))* (?:say(?:ing)?|said|tell(?:ing)?(?: you)?|told(?: you)?|mention(?:ing)?|inform(?:ing)?(?: you)?|let you know|asked(?: you)?)(?: you)?(?: that| this|,|:| like)* ${TELLS}`,
  "i(?:'ll|'m|'d)?(?: (?:will|am|want|just|going|gonna|to|now))* (?:text(?:ing)?|typ(?:e|ing)|write|writing|speak(?:ing)?|add(?:ing)?|task)(?: you)?(?: that| this|,|:)* (?=(?:i|we|there)\\b)",
  `(?:i(?:'ll| will|'m going to|'m gonna| want to)|let me) (?:tell|give|say|show)(?: you)? (?=(?:an?|one|another|the|my|some)(?: new| more)? tasks?\\b.{4})`,
  `(?:let me|allow me to|let us) (?:tell you|say|inform you|add|explain)(?: that| this|,|:)* ${TELLS}`,
  `(?:did i tell you|you should know|you have to know|i want you to know|what i (?:mean|meant|want to say|am saying|said) (?:is|was))(?: that|,|:)* ${TELLS}`,
].map((source) => find(`^${source}`, "i"));

const END = find(
  "(?:[\\s,.]+(?:ok(?:ay)?|right|alright|bro|yaar|dude|buddy|sir|please|pls|you know|got it|understood|understand|that'?s it|that'?s all|(?<!\\b(?:the|an?|old|young|delivery|that|this|post|milk|iron|spider|super|bat|good|best|tv|repair|gas|water|handy|my|our|another|other|one|same|every|wise|bus|sales) )man)[?!.]*)+$",
  "i"
);
const ADD_IT =
  /[\s,.]+(?:(?:and|so|then|please|kindly|now|just|also|okay|ok)[\s,]+)*(?:(?:can|could|will|would) you |i want you to |you (?:can|should|have to) )?(?:please |just |also |kindly )*(?:add|save|note|write|put|schedule|keep|store|insert|record) (?:it|that|this|this one)(?: down| in| up)?(?: (?:for me|please|now|(?:to|in|on|into) (?:my|the) (?:list|tasks?|calendar|plan|planner|schedule|app)))*[?!.]*$/i;
/** Whole sentences that sound like something else. Only while it waits for no answer. */
const ALONE: [RegExp, string][] = [
  [/^(?:(?:and|anju|under|on|an|end|i am|i'm|hundred) (?:you|do|to|due) that|(?:and|anju|under|on) that|undo dat|undue(?: that)?|until|and do|and you)$/i, "undo that"],
  [/^(?:i |a |the |one )?(?:task|tusk|ask)$/i, "add a task"],
];
const ANSWERS = /^(?:yes|yeah|yep|yup|ya|no|nope|nah|sure|ok|okay|please|go ahead|of course|don'?t|do not|and|just|then)\b/i;

/** Says the same again: "I have I have a meeting", "tomorrow tomorrow at 5". */
const TWICE = /\b(\w+(?:'\w+)? \w+(?:'\w+)?(?: \w+)?)[, ]+\1\b/gi;
const WORD_TWICE = /\b(?!(?:bye|hello|hi|hey|very|so|really|no|yes|ha|blah|la|knock|good|now|testing|one|two|\d+)\b)([a-z']+)[, ]+\1\b/gi;

/** These can't be the answer to a question either. */
const UNDO_HEARD = /^(?:(?:anju|hundred) (?:(?:you|do|to|due) )?that|and you that|undo dat|undue that)$/i;

/** Whole sentences are only repaired while no question is open. */
function alone(text: string, waiting: Waiting | undefined): string {
  if (waiting && !(waiting.for === "things" && waiting.soft)) return text.replace(UNDO_HEARD, "undo that");
  return ALONE.reduce((now, [wrong, right]) => now.replace(wrong, right), text);
}

/** The sentence as it was said, for the chat: "Adidas for tomorrow" is "add a task for tomorrow". */
export function repair(message: string, waiting?: Waiting): string {
  const said = clean(message);
  return alone(WRONG.reduce((now, [wrong, right]) => now.replace(wrong, right), said), waiting);
}

function trimmed(message: string, waiting: Waiting | undefined): Heard {
  let text = clean(message)
    .replace(/\b(?:umm+|uhh+|um|uh|erm|hmm+|mmm+)\b[,.]?\s*/gi, "")
    .replace(/(?<=\b(?:have|need|got|add|want|is|at)) like (?=an?\b|to\b|\d)/gi, " ")
    .replace(/(?<!\b(?:do|did|if|as|what|how|don't|didn't))[\s,]+you know,?\s+(?!what|how|why|where|when|who|the|about|that|me|my|if)/gi, " ")
    .trim();
  for (const [wrong, right] of WRONG) text = text.replace(wrong, right);
  text = text.replace(TWICE, "$1").replace(WORD_TWICE, "$1");
  // Before and after the "okay" and "and" are gone: "and you that" is "undo that".
  text = alone(text, waiting);

  let hello = false;
  const greet = find(`^${GREETING}(?:[\\s,.!]+(?:and )?|$)`, "i");
  const lead = find(`^(${START})(?:[\\s,.!:]+)(?=\\S)`, "i");
  for (let before = ""; before !== text; ) {
    before = text;
    const greeted = text.match(greet);
    if (greeted && greeted[0].length < text.length) {
      text = text.slice(greeted[0].length);
      hello = true;
      continue;
    }
    const first = /^one (?:more )?thing (?:that )?(?:i|we) .+ is /i.test(text) ? null : text.match(lead);
    // While it waits for an answer, "yes" is that answer.
    if (first && !(/^ye/i.test(first[1]) && waiting && !(waiting.for === "things" && waiting.soft))) {
      const rest = text.slice(first[0].length);
      if (!CAREFUL.test(first[1]) || NEW_START.test(rest)) text = rest;
    }
    for (const saying of SAYING) text = text.replace(saying, "");
    text = text
      .replace(/^(?:i|we)(?:'d)?(?: just| only| also| would| really)* (?:want|need|like) (?:you|u) to (?!know|tell|explain|understand|stop|be\b)/i, "")
      .replace(/^(i|we)(?: (?:also|just|really|actually|basically|already))+ (?=(?:have|need|want|got|must)\b)/i, "$1 ");
  }
  if (!text) return { text: clean(message), hello: false };
  text = alone(text, waiting);

  // "... okay?" and "... so just add it" at the end.
  for (let before = ""; before !== text; ) {
    before = text;
    const short = text.replace(END, "");
    if (short.split(" ").length > 2 && !/^(?:is|am|are|was|that'?s|all|it'?s)\b.*\bright\W*$|\b(?:not|all|turn|the|is|that's) right\W*$/i.test(text)) text = short;
    const told = text.replace(ADD_IT, "");
    if (told !== text && told.split(" ").length > 2 && !ANSWERS.test(told) && !/^(?:delete|remove|move|cancel|show|what|how|why|can|could)\b/i.test(told)) text = told;
  }
  return { text, hello };
}

// --- The same thing in fewer words ------------------------------------------------

const ADDING = "(?:add|create|schedule|make|put|set|enter|insert|note|write|save|include|keep)(?: down| up| in)?";
/** Things a task can be, rather than be called: "the task is not showing". */
const STATE = /^(?:not|done|finished|completed?|over|gone|missing|wrong|late|still|too|very|so|already|showing|no|never|on|in|at|for|due|important|urgent|hard|easy|difficult|boring|lost|deleted|there|here|overdue|open|empty|pending|high|low|medium)\b/i;

function shorter(text: string, waiting: Waiting | undefined): string {
  const naming = waiting?.for === "title";
  const again = (next: string) => shorter(next, waiting);
  let m: RegExpMatchArray | null;

  // "I will just add ...", "I want to add ...", "can you just add ..."
  m = text.match(find(`^(?:(?:can|could|will|would) (?:you|u|i|we) (?:please |kindly |just |also )*(?:help me (?:to )?)?|(?:i|we)(?:'ll|'m|'d|'re)?(?: (?:will|am|are|want|wanted|would|need|have|like|going|gonna|wanna|gotta|trying|was|just|only|also|now|to|should))* |let(?:'s| me| us) (?:just |also )*|help me (?:to )?|please )(?=(?:${ADDING}) (?:me )?(?:${A_TASK}|(?:an? |one |my )?(?:reminder|alarm|meeting|appointment))\\b|(?:add|schedule) )`, "i"));
  if (m && m[0] && !/^(?:how|what)/i.test(text)) return again(text.slice(m[0].length).replace(/\?+$/, ""));

  text = text
    .replace(/^(i|we)(?:'ve| have) got (?=(?:an?|my|the|some|to)\b)/i, "$1 have ")
    .replace(/^(?:i|we) (?:plan|intend|hope|aim|am planning|'m planning|are planning) to (?=[a-z])/i, "i have to ")
    .replace(/^tell me to (?=[a-z])/i, "remind me to ")
    .replace(/^(?:do(?:n'?t| not)|never) (?:let me )?forget(?: that)? (?=(?:i|we|there|tomorrow|today)(?:'m|'ve| am| is| are| have| has| need| must) )/i, "")
    .replace(find(`^(${ADDING}) (?:in|on|to|into) (?:my|the) (?:calendar|list|to-?do list|plan|planner|schedule|diary)[,:]? (?:that )?(?!for |on |at |please)(?=[a-z]+ )`, "i"), "$1 ")
    .replace(find(`^(${ADDING}) (?:an? |one )?new (?:event|task|entry)[,:]? (?!to |for |that |which |called |named |on |at |in |by |${WHEN})(?=[a-z]+ )`, "i"), "$1 ")
    .replace(find(`^(${ADDING}) (?:one|this|another|that) (?:more )?thing[,:]? (?=[a-z]+ )(?!to |for |that |i |we |it |on |at )`, "i"), "$1 ")
    .replace(find(`\\bby (\\d{1,2}(?::\\d\\d)?(?: ?[ap]\\.?m\\.?| o'clock)?)(?=$| (?:today|tomorrow|tonight|on (?:${WEEKDAY}))\\b)`, "i"), "at $1")
    .replace(/^got (?=(?:an?|my) )/i, "i have ")
    .replace(/^(?:i|we)(?:'d| would)? (?:like|want|need|have|love) to have (?=(?:an?|my|some|lunch|dinner|breakfast|coffee|tea)\b)/i, "i have ")
    .replace(/^(?:i|we)(?:'ll| will) be (?!having|attending)(?=[a-z]{2,}ing\b)/i, "i am ")
    .replace(/^(?:make|turn) (?:it|this|that) (?:into )?a task[,:]? (?=\S)/i, "add a task ")
    .replace(/^i(?:'ve| have)? (?:just |already )?(?:booked|got|bought|reserved|made) (?:an? |the |two |my |some )?(?=(?:\S+ ){0,3}(?:tickets?|table|appointment|reservation|flight|train|slot)\b)/i, "i have a ");
  if (find(`(?:^| )${WHEN}$`, "i").test(text)) text = text.replace(/^let(?:'s|s| us) (?=(?:go|meet|have|visit|watch|play|eat|clean|cook|call|buy|do|study|finish|start|take)\b)/i, "add ");
  m = text.match(/^(.*?)\b(?:i|we)(?:'m| am|'re| are|'ll be| will be) (?:free|available),? (?:so|then|and) (?:i|we)(?:'ll| will| can| want to| am going to|'m going to) (.+)$/i);
  if (m) return again(`i have to ${m[2]} ${m[1]}`.trim());
  m = text.match(find(`^(?:(?:an?|new|set|add|set an?|add an?) )*reminders?(?: for me)?((?: ${WHEN})+)[ ,:]+(?:to )?(?!${WHEN})(\\p{L}.+)$`, "iu"));
  if (m) return `remind me to ${m[2]}${m[1]}`;
  m = text.match(find(`^(?:i|we)(?: really| just)? (?:need|want|would like)(?: to have| to get)? (?:an? |the |some |my )?(?:good |new |daily )?(?:plan|schedule|timetable|routine)(?: for (?:me|us))?(?: for (?:my |the )?(today|tomorrow|day|${WEEKDAY}))?$`, "i"));
  if (m) return `plan my day${m[1] && m[1].toLowerCase() !== "day" ? ` for ${m[1]}` : ""}`;

  // "Block one hour for reading at 9"
  m = text.match(/^(?:block|reserve|keep)(?: out| off)?(?: (?:(?:about )?(half an hour|an hour|(?:one|two|three|\d+(?:\.5)?) ?(?:hours?|minutes?|mins?))|some time|time))(?: of)? (?:for|to) (.+)$/i);
  if (m) return `schedule ${m[2]}${m[1] ? ` for ${m[1]}` : ""}`;
  if (naming) text = text.replace(/^(?:(?:no|sorry|oh|wait|actually|i (?:mean|meant|said)|it(?:'s| is)|its|that(?:'s| is))\b[\s,.]*)+(?=[a-z])/i, "");

  // "Add one more task" says nothing about it yet.
  if (find(`^(?:${ADDING} )?${A_TASK}(?: for me| please| (?:to|in|on|into) (?:my|the) (?:list|plan|planner|day|calendar|schedule|tasks))*[?.!]*$`, "i").test(text) && /task|to-?do|entry/i.test(text) && (naming || find(`^${ADDING}\\b`, "i").test(text))) return "add a task";
  if (find(`^(?:(?:${ADDING}) (?:an? |another |one )?(?:new |more )?one|${naming ? "(?:an? |the |new )*(?:reminder|alarm|task|event)" : "add a task"})$`, "i").test(text)) return "add a task";
  // "Add this task water the garden", "a task clean the kitchen"
  m = text.match(find(`^(?:${ADDING} ${A_TASK}|(?:(?:an?|one|another|new|more) )+(?:tasks?|to-?dos?))[,:]? (?=${DO})(?!.*\\b(?:is|are) (?:done|finished|complete))(.+)$`, "i"));
  if (m) return again(`add ${m[1]}`);
  // "Task tomorrow at 4 pick up the parcel", "a task for me to water the plants"
  m = text.match(find(`^(?:${ADDING} )?(?:me )?${A_TASK}(?: for me)?((?:[ ,]+${WHEN})+)[ ,]+(?:to |for )?(?!${WHEN})(\\p{L}.+)$`, "iu"));
  if (m && !find("^(?:the task|the title|the name|that|which|it|its|i|we|is|and|or|to)\\b", "i").test(m[2])) return again(`add ${m[2]}${m[1]}`);
  text = text.replace(find(`^(${ADDING} ${A_TASK}) for me (?=to\\b)`, "i"), "$1 ");
  m = text.match(find(`^(?:i|we)(?:'ve| have)(?: got)? something(?: to do)?((?: ${WHEN})+)$`, "i"));
  if (m) return `add a task${m[1]}`;
  m = text.match(find(`^(?:i|we) (?:have|need|want)(?: got)? (?:to do (?:something|(?:a|one) thing)|(?:an?|one|another|some|new)(?: new| more)? tasks?(?: for you| to (?:add|do))?)((?: ${WHEN})*)$`, "i"));
  if (m) return `add a task${m[1]}`;

  // "Set a reminder that I have to pay the rent", "I don't want to forget to ..."
  m = text.match(/^(?:put|set|add|create|make|give)(?: up)?(?: me)? (?:an? |one )?(?:reminder|alarm)(?: for me)?(?: that| to say)?(?: that)? (?:i|we)(?:'ve| have| need| must| got)+(?: to)? (.+)$/i);
  if (m) return `remind me to ${m[1]}`;
  m = text.match(/^i (?:do(?:n'?t| not) want to|must(?:n'?t| not)|should(?:n'?t| not)|can(?:'?t|not| not)|keep|always) forget(?:ting)?(?: to| about)? (.+)$/i);
  if (m) return `remind me to ${m[1]}`;
  m = text.match(/^(?:(?:i|we) (?:need|have|want|must|should)(?: to)? remember(?: to| about| that)?|make sure(?: that)? (?:i|we)(?: don'?t forget to)?|make sure to) (?!what|how|who|when|where|my name|everything)(.+)$/i);
  if (m) return `remind me to ${m[1]}`;

  // "Add a task for tomorrow, the task is ...", "add one task for me tomorrow at 5, I have to ..."
  m = text.match(find(`^(?:${ADDING} )(?:me )?${A_TASK}(?: for me)?((?:[ ,]+${WHEN})*)[ ,.:]*(?:(?:(?:(?:and|so|then) )*(?:the (?:task|title|name)|it|its name)(?:'s| is)(?: that| to)?|that(?:'s| is)|which is) |(?:that )?(?=(?:i|we)(?:'ve|'m)?\\b))(.+)$`, "i"));
  if (m) return again(/^(?:i|we)\b/i.test(m[2]) ? `${m[2]}${m[1]}` : naming ? `${m[2]}${m[1]}` : `add ${m[2]}${m[1]}`);
  m = text.match(find(`^${ADDING}(?: in)? (?:that|this)[,:]? (?=(?:i|we|there|there's|my)\\b)(.+)$`, "i"));
  if (m) return again(m[1]);
  m = text.match(/^(?:and |so )?(?:(?:(?:the|my|this|that) )?(?:task|title|name of the task|task name)|(?:the|its) name)(?:'s| is| will be| should be)(?: to| that| called)? (.+)$/i);
  if (m && !STATE.test(m[1])) return again(/^(?:i|we)\b/i.test(m[1]) || naming ? m[1] : `add ${m[1]}`);

  // "One thing I need to do tomorrow is wash the car."
  m = text.match(find(`^(?:one|another|the (?:only|first|next|main|other)) thing (?:that )?(?:i|we)(?:'ve| have| need| want| must)(?: got)?(?: to)?(?: do| finish)?((?: ${WHEN})?) is(?: to)? (.+)$`, "i"));
  if (m) return `i have to ${m[2]}${m[1]}`;

  // Plans that sound like stories.
  m = text.match(/^(?:i|we)(?:'m|'re| am| are| was| were|'ve been| have been)(?: just| also| really)* (?:thinking|planning|hoping|supposed|meant|meaning|about)(?: to| of| about| on)+ (?!it\b|that\b|this\b|you\b)(.+)$/i);
  if (m && !/^(?:i|we)(?:'m| am) (?:planning|supposed) to /i.test(text)) return `i have to ${m[1]}`;
  m = text.match(/^(?:i|we)(?:'ve| have)? (?:promised|agreed|told)(?: with)?(?: (?:my |the )?[a-z']+)? (?:that i(?:'ll| will| would)|to) (.+)$/i);
  if (m) return `i have to ${m[1]}`;
  m = text.match(/^(?:i|we)(?:'ll| will|'m| am|'re| are)(?: be)?(?: also)? (?:having|attending) (?!trouble|problems?|issues?|difficult|fun|a (?:hard|bad|good|great|tough|lovely|rough) )(.+)$/i);
  if (m) return `i have ${m[1]}`;
  m = text.match(/^(?:me and (my \w+|\w+)|(my \w+|(?!you\b)\w+) and (?:i|me|myself)) (?:are|will be|am|'re) ((?:going|meeting|having|visiting|travell?ing|watching|playing) .+)$/i);
  if (m) return again(`i am ${m[3]} with ${m[1] ?? m[2]}`);
  text = text.replace(/^we(?:'re| are) going /i, "i am going ");

  // "Fix a meeting with Anjali", "keep a call at 5"
  text = text.replace(/^(?:keep|fix|arrange|hold|set up|organi[sz]e|do) (?:an? |one |my )?(?=(?:\w+ ){0,2}(?:meeting|appointment|call|session|interview|slot)\b(?! (?:room|table|notes?|link|log)))/i, "schedule a ");

  text = text.replace(find(`\\b(?:on )?(${WEEKDAY}) (?:of )?next week\\b`), "next $1");
  // "After tomorrow, I mean the day after tomorrow", "a call for 7 this evening"
  text = text.replace(find(`^(?:on |after |by )?(?:today|tomorrow|${WEEKDAY})[ ,]+(?:no |sorry |wait |i mean )+(?=(?:the |on )?(?:day after|today|tomorrow|${WEEKDAY}))`, "i"), "");
  text = text.replace(/(?<!\b(?:table|room|seats?|tickets?|dinner|lunch|people|food|cake)) for (\d{1,2}(?::\d\d)?)(?= (?:this (?:morning|afternoon|evening)|in the|tonight|tomorrow|today|o'clock|[ap]\.?m)\b)/i, " at $1");

  // "Tomorrow 3 o'clock meeting", "tomorrow 5"
  m = text.match(find(`^((?:this )?(?:today|tomorrow|tonight|${WEEKDAY})(?: (?:morning|afternoon|evening))?),? (?:at )?(\\d{1,2}(?::\\d\\d)?(?: ?[ap]\\.?m\\.?| ?o'clock)?),? (?!(?:in|at|to|and|or|o'clock|minutes?|hours?|tasks?|days?|times|glasses|people|st|nd|rd|th)\\b)([a-z].+|[a-z]+)$`, "i"));
  if (m && !/\?$/.test(text) && waiting?.for !== "day" && !/^(?:with|at|in|about|is|was|instead|please)\b/i.test(m[3])) return `add ${m[3].replace(/^(?:i|we) have (?:an? )?/i, "")} ${m[1]} at ${m[2]}`;
  text = text.replace(find(`\\b(today|tomorrow|tonight|${WEEKDAY}|morning|afternoon|evening) (\\d{1,2})(?=$| with\\b)`), (all, day: string, hour: string) => (Number(hour) > 0 && Number(hour) < 13 ? `${day} at ${hour}` : all));

  // "What about tomorrow?"
  if (!waiting || (waiting.for === "things" && waiting.soft)) {
    m = text.match(find(`^(?:and |so )?(?:(?:what|how) about|(?:tell me|show me|what do you know|say something) (?:about|for)|what(?:'s| is| are)(?: there| all)?(?: planned| on| coming(?: up)?| happening)?(?: for me| for| on)*|what (?:all )?(?:is|are) there(?: for me| for| on)*) (?:my )?(today|tomorrow|tonight|(?:this|next) week|(?:the|this) weekend|(?:on )?(?:next |this )?(?:${WEEKDAY}))\\?*$`, "i"));
    if (m) return `what do i have ${m[1]}`;
    if (/^(?:what do you (?:suggest|recommend|think i should do)|(?:any|do you have(?: any)?|give me(?: an?| some)?) (?:suggestions?|ideas?|advice)(?: (?:for (?:me|today)|what to do|on what to do))*|suggest (?:me )?something(?: to do)?)(?: now| today| for me)*\?*$/i.test(text)) return "what should i do now";
    if (/^what (?:should|is|would)(?: be)? my (?:(?:first|top|main|biggest) )?priorit(?:y|ies)(?: be| now| today)*\?*$/i.test(text)) return "what should i do now";
    if (/^(?:what(?:'s| is| are) (?:my|our|the) )(?:plans?|schedule|day|timetable)(?: for (?:me|today)| today| now| like)*\?*$/i.test(text)) return "what do i have today";
    if (/^(?:show|tell|read|give)(?: me)? (?:my |the )?(?:plans?|schedule|day|timetable)(?: today| now| please)*$/i.test(text)) return "what do i have today";
    if (/^(?:(?:show|tell|read)(?: me)? |what(?:'s| is| are) (?:there )?(?:on |in )?)(?:my |the )?(?:(?:to-?do )?list|tasks?|agenda)(?: today| now)?\?*$/i.test(text)) return "what do i have today";
  }
  return text;
}

export function hear(message: string, waiting?: Waiting): Heard {
  const { text, hello } = trimmed(message, waiting);
  return { text: shorter(text, waiting).replace(/\s+/g, " ").trim() || text, hello };
}
