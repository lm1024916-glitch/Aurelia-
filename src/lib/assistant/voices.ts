import type { Who } from "@/lib/assistant/chatter";

/**
 * Which voices this device has, how good they sound, and what the person chose. The two
 * assistants always sound different, so nobody mixes them up.
 */

export interface VoiceSettings {
  aloud: boolean;
  /** The browser's name for the voice. Null: the best one for this assistant. */
  voice: string | null;
  speed: number;
  /** The kind of English it listens for. Null: by the person's time zone. */
  accent: string | null;
}

export interface VoiceChoice {
  id: string;
  voice: SpeechSynthesisVoice;
  name: string;
  about: string;
  woman: boolean | null;
  online: boolean;
  /** How natural it sounds, up to 100. */
  quality: number;
}

export const SPEEDS = [
  { value: 0.85, label: "Slow" },
  { value: 1, label: "Normal" },
  { value: 1.2, label: "Fast" },
];
export const ACCENTS = [
  { value: "en-IN", label: "Indian" },
  { value: "en-US", label: "American" },
  { value: "en-GB", label: "British" },
  { value: "en-AU", label: "Australian" },
];

export function homeAccent(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  if (/^Asia\/(Kolkata|Calcutta)$/.test(zone)) return "en-IN";
  return /^en\b/i.test(navigator.language) ? navigator.language : "en-US";
}

// --- What the person chose ---------------------------------------------------

const key = (who: Who) => `aurelia-voice-${who}`;
const FIRST: VoiceSettings = { aloud: true, voice: null, speed: 1, accent: null };

export function loadVoice(who: Who): VoiceSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(key(who)) ?? "{}") as Partial<VoiceSettings>;
    return {
      aloud: saved.aloud ?? localStorage.getItem("aurelia-assistant-aloud") !== "no",
      voice: typeof saved.voice === "string" ? saved.voice : null,
      speed: SPEEDS.some((s) => s.value === saved.speed) ? saved.speed! : 1,
      accent: ACCENTS.some((a) => a.value === saved.accent) ? saved.accent! : null,
    };
  } catch {
    return FIRST;
  }
}
export function saveVoice(who: Who, settings: VoiceSettings) {
  try {
    localStorage.setItem(key(who), JSON.stringify(settings));
  } catch {
    // Private windows may refuse. The choice then lasts until the page closes.
  }
}

// --- The voices of this device -----------------------------------------------

const WOMEN =
  /\b(?:ava|emma|jenny|aria|michelle|ana|nancy|jane|sara|amber|ashley|cora|elizabeth|monica|phoebe|luna|sonia|libby|maisie|bella|hollie|olivia|abbi|mia|neerja|aashi|ananya|kavya|natasha|annette|carly|elsie|freya|joanne|kim|tina|clara|molly|emily|leah|ezinne|asilia|imani|rosa|yan|hazel|susan|zira|heera|catherine|linda|samantha|allison|victoria|karen|moira|tessa|fiona|veena|kate|serena|martha|nicky|female|woman)\b/i;
const MEN =
  /\b(?:andrew|brian|guy|christopher|eric|roger|steffan|davis|jason|tony|brandon|jacob|kai|ryan|thomas|alfie|elliot|ethan|noah|oliver|prabhat|aarav|kunal|rehaan|william|darren|duncan|ken|neil|tim|liam|connor|mitchell|sam|luke|wayne|james|abeo|chilemba|elimu|david|mark|ravi|george|richard|sean|daniel|alex|tom|rishi|aaron|arthur|gordon|lee|male|man)\b/i;
/** Joke voices and very old ones, which nobody wants to listen to. */
const ODD =
  /\b(?:albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|deranged|hysterical|pipe organ|princess|bruce|agnes|vicki|espeak)\b/i;

const PLACES: Record<string, string> = {
  US: "American", GB: "British", IN: "Indian", AU: "Australian", CA: "Canadian", IE: "Irish", NZ: "New Zealand",
  ZA: "South African", SG: "Singaporean", HK: "Hong Kong", KE: "Kenyan", NG: "Nigerian", PH: "Filipino", TZ: "Tanzanian",
};

const quality = (v: SpeechSynthesisVoice) =>
  /natural/i.test(v.name) ? 100
  : /premium|siri/i.test(v.name) ? 90
  : /enhanced/i.test(v.name) ? 80
  : /google/i.test(v.name) ? 70
  : /^microsoft\b/i.test(v.name) ? 20
  : 50;

export const langOf = (voice: SpeechSynthesisVoice) => voice.lang.replace("_", "-");

export function describeVoices(voices: SpeechSynthesisVoice[]): VoiceChoice[] {
  const seen = new Set<string>();
  const home = homeAccent().toLowerCase();
  /** Voices without a name differ only by accent, so the one from here comes first. */
  const near = (c: VoiceChoice) => Number(c.woman === null && langOf(c.voice).toLowerCase() === home);
  return voices
    // Android writes "en_IN", everyone else "en-IN".
    .filter((v) => /^en(?:[-_]|$)/i.test(v.lang) && !ODD.test(v.name))
    .map((voice): VoiceChoice => {
      const place = PLACES[langOf(voice).split("-")[1]?.toUpperCase() ?? ""] ?? "English";
      const woman = /google us english/i.test(voice.name) || WOMEN.test(voice.name) ? true : MEN.test(voice.name) ? false : null;
      const own = voice.name
        .replace(/^(?:microsoft|google|apple|samsung)\s+/i, "")
        .replace(/\s*[-(].*$/, "")
        .replace(/(?:multilingual|neural|online|desktop)$/i, "")
        .trim();
      // "UK English Female" and "English India" are not names.
      const named = own && !/\b(?:english|uk|us|female|male)\b/i.test(own) && own.length < 20;
      const kind = woman === null ? "voice" : woman ? "woman" : "man";
      return {
        id: voice.voiceURI,
        voice,
        name: named ? own : `${place} ${kind}`,
        about: named ? `${place} ${kind}` : /google/i.test(voice.name) ? "Google voice" : "Voice of this device",
        woman,
        online: !voice.localService,
        quality: quality(voice),
      };
    })
    .sort((a, b) => b.quality - a.quality || near(b) - near(a))
    .filter((choice) => {
      const same = `${choice.name}|${choice.about}`;
      return seen.has(same) ? false : Boolean(seen.add(same));
    });
}

/** Warm voices for the main assistant, and clearly different ones for support. */
const LIKED: Record<Who, RegExp[]> = {
  main: [/^ava$/i, /^emma$/i, /^jenny$/i, /^sonia$/i, /^aria$/i, /^neerja$/i, /^samantha$/i, /^british woman$/i, /^american woman$/i],
  support: [/^andrew$/i, /^brian$/i, /^ryan$/i, /^guy$/i, /^prabhat$/i, /^daniel$/i, /^british man$/i],
};

export function bestVoice(who: Who, all: VoiceChoice[]): VoiceChoice | null {
  const top = all[0]?.quality ?? 0;
  const good = all.filter((v) => v.quality >= top - 20);
  const fits = (list: VoiceChoice[]) => list.filter((v) => v.woman === (who === "main"));
  for (const liked of LIKED[who]) {
    const found = fits(good).find((v) => liked.test(v.name));
    if (found) return found;
  }
  // No name says who it is: the first for one assistant, the next for the other.
  return fits(good)[0] ?? fits(all)[0] ?? (who === "main" ? good[0] : (good[1] ?? good[0])) ?? null;
}

/** The voice to use now, and how high it speaks when both have to share one. */
export function chosenVoice(who: Who, settings: VoiceSettings, all: VoiceChoice[]) {
  const own = all.find((v) => v.id === settings.voice) ?? bestVoice(who, all);
  const other: Who = who === "main" ? "support" : "main";
  const theirs = all.find((v) => v.id === loadVoice(other).voice) ?? bestVoice(other, all);
  const shared = own && theirs && own.id === theirs.id;
  return { choice: own, pitch: shared ? (who === "main" ? 1.1 : 0.8) : 1 };
}

/** A few good ones first, women and men both. */
export function shortList(all: VoiceChoice[], keep: (string | undefined)[]): VoiceChoice[] {
  const first = (["main", "support"] as const).flatMap((who) => {
    const fits = all.filter((v) => v.woman === (who === "main"));
    const liked = LIKED[who].flatMap((name) => fits.filter((v) => name.test(v.name) && v.quality >= (all[0]?.quality ?? 0) - 30));
    return [...new Set([...liked, ...fits])].slice(0, 3);
  });
  const rest = all.filter((v) => !first.includes(v));
  const few = [...first, ...rest.slice(0, Math.max(0, 6 - first.length))];
  return [...few, ...rest.filter((v) => keep.includes(v.id) && !few.includes(v))];
}
