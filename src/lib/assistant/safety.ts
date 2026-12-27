/**
 * Signs that someone may be hurt or unsafe. It is better to ask a person to look once
 * too often than to miss one.
 */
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

export function inDanger(message: string): boolean {
  const text = message.replace(/[‘’`]/g, "'");
  return DANGER.some((sign) => sign.test(text));
}
