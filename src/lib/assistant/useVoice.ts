"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Who } from "@/lib/assistant/chatter";
import {
  chosenVoice,
  describeVoices,
  homeAccent,
  langOf,
  loadVoice,
  saveVoice,
  type VoiceChoice,
  type VoiceSettings,
} from "@/lib/assistant/voices";
import { getNativeBridge } from "@/lib/wellbeing/nativeBridge";

/**
 * Talking with an assistant. The browser itself turns speech into text and reads the
 * answers aloud, so the app never receives or stores any sound.
 */

interface Heard {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string };
}
interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onaudiostart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<Heard> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}
interface RecognitionMaker {
  new (): Recognition;
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
}

function getMaker(): RecognitionMaker | null {
  // The Android app's web view has the object, but it cannot listen.
  if (typeof window === "undefined" || getNativeBridge()) return null;
  const w = window as unknown as Record<string, RecognitionMaker | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type VoiceState = "off" | "listening" | "thinking" | "speaking";

const ERRORS: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it for this site in your browser, then tap the microphone again.",
  "service-not-allowed": "This browser doesn't let the app listen. You can use the microphone on your keyboard instead.",
  "audio-capture": "I can't find a microphone on this device.",
  network: "Listening needs the internet, and the connection failed. Please try again.",
  "language-not-supported": "This browser can't listen in this kind of English. Choose another one under Voice.",
};
export const NO_VOICE =
  "Voice mode doesn't work in this browser or app. Tap the message box and use the microphone on your keyboard, or open Aurelia in Chrome, Edge or Safari.";

/** After the last word it waits this long. A sentence that isn't finished gets longer. */
const PAUSE = 1100;
const LONG_PAUSE = 2300;
/** iPhones send the words in bursts, so they get a little more time. */
const PHONE_EXTRA = 350;
/** Android notices the end of a sentence itself. This is only for when it doesn't. */
const ANDROID_PAUSE = 3500;
/** Some browsers are slow to say that they stopped listening. Nobody waits longer than that. */
const STOPPING = 800;
const ANDROID_STOPPING = 2500;
/** Android stops after half a second of quiet. It listens again, this long, for the rest of the sentence. */
const GO_ON = 2800;
/** A sentence that sounds complete: people often add something, so it listens once more. */
const ADD_MORE = 1600;
/** The rest came, but without words. Saying it again takes longer. */
const SAY_AGAIN = 6000;
const SAY_MORE_AGAIN = 3500;
/**
 * Android needs about half a second to notice a voice. When it notices one sooner after the
 * microphone opened again, the person was already talking, and the first words are lost.
 */
const CUT = 600;
/** A sentence can come in this many pieces. */
const MOST_ROUNDS = 8;
/** Android gives up after five quiet seconds. It listens again until this much time has passed. */
const PATIENCE = 25_000;
/** A voice that makes no sound by then doesn't work. The first time, phones need several seconds. */
const SILENT = 7000;
const SILENT_AGAIN = 3000;
/** The end of an answer is still in the room for a moment. */
const ECHO = 250;
const UNFINISHED =
  /\b(?:a|an|the|my|to|at|on|in|for|from|with|and|or|but|of|by|about|until|till|next|this|then|every|i|is|are|add|move|delete|remind|remind me|schedule|umm?|uhh?|like|maybe|because|so)$/i;
const HOUR = /\b(?:\d{1,2}(?::\d\d)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midnight|o'?clock|a\.?m\.?|p\.?m\.?|every|daily|minutes?|hours?)\b/i;
/** "I have a meeting": people often take a breath here, and then say when it is. */
const TELLS =
  /^(?:(?:ok(?:ay)?|so|well|hey|please|and|also|then|yes|yeah|good (?:morning|afternoon|evening)|hello|hi)\b[\s,]*)*(?:(?:i|we)(?:'ve| have| need| want| will| must| should|'ll|'m going| am going| would like| got| gotta)\b|there(?:'s| is)\b|(?:add|create|make|put|remind|schedule|set|book|plan)\b(?! my (?:day|week|tomorrow|evening|morning|afternoon)\b)|(?:meeting|appointment|exam|class|call|dentist|doctor|dinner|lunch)\b)/i;
const DONE = /\?\s*$|\b(?:done|finished|completed|did it|that's (?:all|it)|please|thanks|thank you)$/i;
/** "Tomorrow", said as the answer to "When is it?". */
const DAY = /^(?:on |for |next |this )*(?:today|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day)$/i;
/** Whether the person is probably only taking a breath. */
const goesOn = (words: string) =>
  UNFINISHED.test(words) || DAY.test(words) || (TELLS.test(words) && !HOUR.test(words) && !DONE.test(words));

/** Short answers and orders. Nobody wants to wait after "yes". */
const QUICK =
  /^(?:(?:ok(?:ay)?|please|and|so|oh|no|yes|yeah)\b[\s,]*)*(?:yes|yeah|yep|yup|no|nope|nah|sure|ok(?:ay)?|correct|right|do it|go ahead|undo(?: (?:that|it|this))?|stop|cancel|(?:good)?bye|good night|never ?mind|(?:delete|add|move|save) (?:it|that|them)|(?:the )?(?:first|second|third|last|both|all)(?: one)?)$/i;
const ASKED = /^(?:what|when|which|where|how|who|do i|am i|is|are)\b.*\b(?:today|tomorrow|tonight|week|now|next|do)$/i;
/** How long to listen for more, after Android stopped by itself. Zero: this was all. */
const restFor = (words: string) =>
  goesOn(words) ? GO_ON : QUICK.test(words) || ASKED.test(words) || DONE.test(words) ? 0 : ADD_MORE;

/** One turn of the person. On Android it takes several rounds of listening. */
interface Round {
  /** What was understood in the rounds before: the best guess first. */
  before: string[];
  rounds: number;
  until: number;
  /** The rest of the sentence was said, but not understood. */
  again?: boolean;
}
type Device = "computer" | "android" | "iphone";
const device = (): Device =>
  !matchMedia("(pointer: coarse)").matches ? "computer" : /android/i.test(navigator.userAgent) ? "android" : "iphone";

/** A long answer is read only as far as people listen. The rest is on the screen. */
function toSpeak(text: string): string[] {
  const plain = text
    .replace(/[•"“”]/g, "")
    .replace(/\s*\n+\s*/g, ". ")
    .replace(/\.{2,}/g, ".")
    .replace(/([!?:])\./g, "$1")
    // "3:00 PM" and "Dec 28" as people say them.
    .replace(/\b(\d{1,2}):00 ?(AM|PM)\b/g, "$1 $2");
  const parts = plain.match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?]+(?=\S)[^.!?]*)*[.!?]*/g)?.map((p) => p.trim()).filter(Boolean) ?? [];
  const read: string[] = [];
  let length = 0;
  for (const part of parts) {
    if (length && length + part.length > 380) {
      read.push("The rest is on the screen.");
      break;
    }
    length += part.length;
    // Some online voices stop in the middle of a very long sentence.
    read.push(...(part.length > 200 ? (part.match(/.{1,180}(?:[,;:]|\s|$)/g) ?? [part]) : [part]));
  }
  return read;
}

export function useVoice(who: Who, onHeard: (guesses: string[]) => void) {
  const [state, setState] = useState<VoiceState>("off");
  const [heard, setHeard] = useState("");
  /** The microphone is really open. It takes up to a second after the tap. */
  const [ready, setReady] = useState(false);
  /** How often in a row it noticed talking, but understood no words. */
  const [missed, setMissed] = useState(0);
  const [error, setError] = useState("");
  const [voices, setVoices] = useState<VoiceChoice[]>([]);
  const [settings, setSettings] = useState<VoiceSettings>({ aloud: true, voice: null, speed: 1, accent: null });
  const on = useRef(false);
  const listening = useRef<Recognition | null>(null);
  const talking = useRef(0);
  const local = useRef(false);
  /** It has heard the person before, so the microphone is allowed. */
  const worked = useRef(false);
  /** Kept, because browsers forget a speech nobody holds and then never say it ended. */
  const saying = useRef<SpeechSynthesisUtterance[]>([]);
  /** The person tapped to say that this was all. */
  const said = useRef(false);
  /** How often this device made no sound. After the second time, the talk goes on with words on the screen. */
  const silent = useRef(0);
  const latest = useRef({ onHeard, settings, voices });
  useEffect(() => {
    latest.current = { onHeard, settings, voices };
  });

  useEffect(() => {
    setSettings(loadVoice(who));
    if (typeof speechSynthesis === "undefined") return;
    // Browsers name their voices a moment after the page has opened.
    const find = () => setVoices(describeVoices(speechSynthesis.getVoices()));
    find();
    speechSynthesis.addEventListener?.("voiceschanged", find);
    return () => speechSynthesis.removeEventListener?.("voiceschanged", find);
  }, [who]);

  const accent = settings.accent ?? "";
  // Some browsers can understand speech without sending it anywhere. Prefer that.
  useEffect(() => {
    local.current = false;
    getMaker()
      ?.available?.({ langs: [accent || homeAccent()], processLocally: true })
      .then((answer) => {
        local.current = answer === "available";
      })
      .catch(() => {});
  }, [accent]);

  const choose = useCallback(
    (next: Partial<VoiceSettings>) => {
      const all = { ...latest.current.settings, ...next };
      latest.current.settings = all;
      setSettings(all);
      saveVoice(who, all);
    },
    [who]
  );

  const quiet = useCallback(() => {
    talking.current++;
    saying.current = [];
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  }, []);

  const stop = useCallback(() => {
    on.current = false;
    const current = listening.current;
    listening.current = null;
    current?.abort();
    quiet();
    setHeard("");
    setState("off");
  }, [quiet]);

  const listen = useCallback((round?: Round) => {
    const Maker = getMaker();
    if (!Maker || !on.current) return;
    const { before, rounds, until, again }: Round = round ?? { before: [], rounds: 0, until: Date.now() + PATIENCE };
    listening.current?.abort();
    said.current = false;
    const kind = device();
    const mic = new Maker();
    listening.current = mic;
    mic.lang = latest.current.settings.accent ?? homeAccent();
    mic.interimResults = true;
    mic.maxAlternatives = 4;
    // Phones notice the end of a sentence themselves, and repeat words in this mode.
    mic.continuous = kind === "computer";
    if (local.current) mic.processLocally = true;
    let guesses: string[] = [];
    let problem = "";
    let pause: ReturnType<typeof setTimeout> | undefined;
    let stopping = false;
    let spoke = false;
    let opened = 0;
    let cut = false;
    const mine = () => listening.current === mic;
    const use = (words: string[]) => {
      clearTimeout(pause);
      listening.current = null;
      setReady(false);
      setHeard(words[0]);
      setState("thinking");
      latest.current.onHeard(words);
    };
    const enough = () => {
      stopping = true;
      mic.stop();
      pause = setTimeout(() => {
        if (!mine()) return;
        use(guesses);
        mic.abort();
      }, kind === "android" ? ANDROID_STOPPING : STOPPING);
    };
    /** The rest of the sentence doesn't come, so what there is counts. */
    const waitForRest = (time: number) => {
      clearTimeout(pause);
      pause = setTimeout(() => {
        if (!mine()) return;
        use(before);
        mic.abort();
      }, time);
    };
    mic.onaudiostart = () => {
      if (!mine()) return;
      worked.current = true;
      opened = Date.now();
      setReady(true);
      if (before.length && !guesses.length) waitForRest(!again ? restFor(before[0]) : goesOn(before[0]) ? SAY_AGAIN : SAY_MORE_AGAIN);
    };
    mic.onspeechstart = () => {
      if (!spoke) cut = kind === "android" && before.length > 0 && !again && Date.now() - opened < CUT;
      spoke = true;
      if (mine() && before.length && !guesses.length) waitForRest(SAY_AGAIN);
    };
    mic.onresult = (event) => {
      if (!mine()) return;
      worked.current = true;
      setReady(true);
      const results = Array.from(event.results);
      // The browser's first guess is not always the best one, so all of them are kept.
      const most = Math.max(...results.map((r) => r.length || 1));
      const fresh = Array.from({ length: most }, (_, i) =>
        results.map((r) => (r[i] ?? r[0]).transcript).join(" ").replace(/\s+/g, " ").trim()
      ).filter(Boolean);
      // Android says "nothing yet" a few times before the first word.
      if (!fresh.length) return;
      guesses = [...new Set(before.length ? before.flatMap((first) => fresh.map((rest) => `${first} ${rest}`)) : fresh)];
      const words = guesses[0];
      setHeard(words);
      setMissed(0);
      if (stopping) return;
      clearTimeout(pause);
      pause = setTimeout(
        enough,
        kind === "android" ? ANDROID_PAUSE : (goesOn(words) ? LONG_PAUSE : PAUSE) + (kind === "iphone" ? PHONE_EXTRA : 0)
      );
    };
    mic.onerror = (event) => {
      problem = event.error;
    };
    mic.onend = () => {
      clearTimeout(pause);
      if (!mine()) return;
      listening.current = null;
      setReady(false);
      const fine = !problem || problem === "no-speech" || problem === "no-match";
      if (guesses.length) {
        // "With Rahul in the office" arrived as "office". Asking again is better than a wrong task.
        if (cut && fine && !said.current && rounds < MOST_ROUNDS) {
          setMissed((times) => times + 1);
          return listen({ before, rounds: rounds + 1, until, again: true });
        }
        // The phone stopped by itself, but the person may only be taking a breath.
        const more = kind === "android" ? restFor(guesses[0]) > 0 : kind === "iphone" && goesOn(guesses[0]);
        if (fine && more && !stopping && !said.current && rounds < MOST_ROUNDS) {
          return listen({ before: guesses.slice(0, 2), rounds: rounds + 1, until });
        }
        return use(guesses);
      }
      if (spoke) setMissed((times) => times + 1);
      if (before.length) {
        // Noise in the room must not keep a complete sentence waiting for long.
        const ask = spoke && fine && !said.current && rounds < MOST_ROUNDS && (!again || goesOn(before[0]));
        return ask ? listen({ before, rounds: rounds + 1, until, again: true }) : use(before);
      }
      setHeard("");
      // People think before they talk. It goes on listening for a while.
      if (fine && worked.current && Date.now() < until) return listen({ before: [], rounds: 0, until });
      // The microphone was still busy with something else. That passes.
      if (/^(?:aborted|audio-capture|network)$/.test(problem) && worked.current && rounds < 2) {
        const turn = talking.current;
        setTimeout(() => talking.current === turn && on.current && listen({ before: [], rounds: rounds + 1, until }), 500);
        return;
      }
      // Nothing was said, so it stops listening instead of staying on by itself.
      on.current = false;
      setState("off");
      if (worked.current && problem === "not-allowed") {
        // Some phones listen again only after a tap.
        setError("Tap the microphone when you want to talk again.");
      } else {
        setError(ERRORS[problem] ?? (fine ? "I'm here when you need me. Tap the microphone and talk." : "I couldn't listen just now. Please try again."));
      }
    };
    try {
      mic.start();
      setHeard(before[0] ?? "");
      setReady(false);
      setState("listening");
      // Nobody waits for a microphone that doesn't open again.
      if (before.length) waitForRest(LONG_PAUSE);
    } catch {
      listening.current = null;
      if (before.length) return use(before);
      on.current = false;
      setState("off");
      setError("I couldn't listen just now. Please try again.");
    }
  }, []);

  /** Listens a moment later, unless something else happens first. */
  const soon = useCallback(
    (time: number) => {
      const turn = ++talking.current;
      setTimeout(() => talking.current === turn && listen(), time);
    },
    [listen]
  );

  /** Reads the sentences one after the other, then goes on. */
  const speak = useCallback(
    (text: string, then: () => void, as?: VoiceChoice) => {
      const turn = ++talking.current;
      const mine = () => talking.current === turn;
      const { settings: wish } = latest.current;
      // Phones often name their voices only after the first one was needed.
      const all = latest.current.voices.length ? latest.current.voices : describeVoices(speechSynthesis.getVoices());
      const { choice, pitch } = as ? { choice: as, pitch: 1 } : chosenVoice(who, wish, all);
      const parts = toSpeak(text);
      let voice = choice;
      /** Without a list of voices, the device picks one for this kind of English. */
      let lang = homeAccent();
      let next = 0;
      let sound = false;
      let tries = 0;
      let watch: ReturnType<typeof setTimeout> | undefined;
      const finished = () => {
        clearTimeout(watch);
        if (!mine()) return;
        // A voice that comes too late would talk into the open microphone.
        speechSynthesis.cancel();
        talking.current++;
        saying.current = [];
        then();
      };
      const sayNext = () => {
        clearTimeout(watch);
        if (!mine()) return;
        const part = parts[next];
        if (!part) return finished();
        const speech = new SpeechSynthesisUtterance(part);
        speech.lang = voice ? langOf(voice.voice) : lang;
        speech.voice = voice?.voice ?? null;
        speech.rate = wish.speed;
        speech.pitch = pitch;
        let over = false;
        let late = false;
        const once = (go: () => void) => () => {
          if (over) return;
          over = true;
          go();
        };
        const after = once(() => {
          next++;
          sayNext();
        });
        // An online voice needs a connection. Without one, a voice of the device goes on.
        const failed = once(() => {
          const spare = voice?.online ? all.find((v) => !v.online && v.woman === voice?.woman) ?? all.find((v) => !v.online) : null;
          if (!mine()) return;
          // Then the device's own choice, here and in plain American. After that it stays quiet.
          if (!spare && !voice && (late || lang === "en-US")) {
            silent.current += sound ? 0 : 1;
            return finished();
          }
          if (!spare && !voice) lang = "en-US";
          voice = spare ?? null;
          speechSynthesis.cancel();
          sayNext();
        });
        speech.onstart = () => {
          if (!mine()) {
            // It was given up already, and the microphone may be open.
            if (listening.current) speechSynthesis.cancel();
            return;
          }
          sound = true;
          silent.current = 0;
          clearTimeout(watch);
          // Some browsers never say that they finished.
          watch = setTimeout(after, 4000 + (part.length * 120) / wish.speed);
        };
        speech.onend = after;
        speech.onerror = failed;
        saying.current.push(speech);
        speechSynthesis.speak(speech);
        const patience = () => {
          late = true;
          failed();
        };
        watch = setTimeout(patience, voice?.online ? 3500 : tries++ || silent.current ? SILENT_AGAIN : SILENT);
      };
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
      sayNext();
    },
    [who]
  );

  const start = useCallback(() => {
    setError("");
    if (!getMaker()) {
      setError(NO_VOICE);
      return false;
    }
    quiet();
    // iPhones read aloud only after the first sound was started by a tap.
    if (typeof speechSynthesis !== "undefined") speechSynthesis.speak(new SpeechSynthesisUtterance(""));
    on.current = true;
    // A device without a sound gets one more short chance.
    silent.current = Math.min(silent.current, 1);
    setMissed(0);
    listen();
    return true;
  }, [listen, quiet]);

  /** The person finished talking before the browser noticed. */
  const finish = useCallback(() => {
    said.current = true;
    listening.current?.stop();
  }, []);

  /** Reads an answer aloud, then listens again. */
  const answer = useCallback(
    (text: string) => {
      if (!on.current) return;
      setHeard("");
      setMissed(0);
      if (latest.current.settings.aloud && silent.current < 2 && typeof speechSynthesis !== "undefined" && text) {
        setState("speaking");
        speak(text, () => soon(device() === "computer" ? 0 : ECHO));
        return;
      }
      soon(150);
    },
    [soon, speak]
  );

  /** Cuts an answer short and listens at once. */
  const interrupt = useCallback(() => {
    if (!on.current) return;
    quiet();
    listen();
  }, [listen, quiet]);

  /** Lets the person hear a voice before choosing it. */
  const sample = useCallback(
    (choice: VoiceChoice, done: () => void) => {
      stop();
      speak(
        who === "main"
          ? "Hi! I'm your assistant. Shall we plan your day together?"
          : "Hi! I'm here to help. What would you like to know?",
        done,
        choice
      );
    },
    [speak, stop, who]
  );

  // The microphone never stays on behind another tab or after leaving the page.
  useEffect(() => {
    const hide = () => document.hidden && stop();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [stop]);

  return {
    state, heard, ready, missed, error, setError, start, stop, finish, answer, interrupt, sample, quiet,
    voices, settings, choose, current: chosenVoice(who, settings, voices).choice,
  };
}
