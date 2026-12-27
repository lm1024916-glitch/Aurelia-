"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Who } from "@/lib/assistant/chatter";
import {
  chosenVoice,
  describeVoices,
  homeAccent,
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
const UNFINISHED =
  /\b(?:a|an|the|my|to|at|on|in|for|from|with|and|or|but|of|by|about|until|till|next|this|then|every|i|is|are|add|move|delete|remind|remind me|schedule|umm?|uhh?|like|maybe|because|so)$/i;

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

  const listen = useCallback(() => {
    const Maker = getMaker();
    if (!Maker || !on.current) return;
    listening.current?.abort();
    const mic = new Maker();
    listening.current = mic;
    mic.lang = latest.current.settings.accent ?? homeAccent();
    mic.interimResults = true;
    mic.maxAlternatives = 4;
    // Phones notice the end of a sentence themselves, and repeat words in this mode.
    mic.continuous = !matchMedia("(pointer: coarse)").matches;
    if (local.current) mic.processLocally = true;
    let guesses: string[] = [];
    let problem = "";
    let pause: ReturnType<typeof setTimeout> | undefined;
    mic.onresult = (event) => {
      if (listening.current !== mic) return;
      worked.current = true;
      const results = Array.from(event.results);
      // The browser's first guess is not always the best one, so all of them are kept.
      const most = Math.max(...results.map((r) => r.length || 1));
      guesses = [
        ...new Set(
          Array.from({ length: most }, (_, i) =>
            results.map((r) => (r[i] ?? r[0]).transcript).join(" ").replace(/\s+/g, " ").trim()
          )
        ),
      ].filter(Boolean);
      const words = guesses[0] ?? "";
      setHeard(words);
      clearTimeout(pause);
      if (mic.continuous && words) pause = setTimeout(() => mic.stop(), UNFINISHED.test(words) ? LONG_PAUSE : PAUSE);
    };
    mic.onerror = (event) => {
      problem = event.error;
    };
    mic.onend = () => {
      clearTimeout(pause);
      if (listening.current !== mic) return;
      listening.current = null;
      if (guesses.length && (!problem || problem === "no-speech")) {
        setState("thinking");
        latest.current.onHeard(guesses);
        return;
      }
      setHeard("");
      // Nothing was said, so it stops listening instead of staying on by itself.
      on.current = false;
      setState("off");
      if (worked.current && problem === "not-allowed") {
        // Some phones listen again only after a tap.
        setError("Tap the microphone when you want to talk again.");
      } else if (problem !== "aborted") {
        setError(ERRORS[problem] ?? (problem && problem !== "no-speech" ? "I couldn't listen just now. Please try again." : "I didn't hear anything. Tap the microphone when you want to talk."));
      }
    };
    try {
      mic.start();
      setHeard("");
      setState("listening");
    } catch {
      listening.current = null;
      on.current = false;
      setState("off");
      setError("I couldn't listen just now. Please try again.");
    }
  }, []);

  /** Reads the sentences one after the other, then goes on. */
  const speak = useCallback(
    (text: string, then: () => void, as?: VoiceChoice) => {
      const turn = ++talking.current;
      const mine = () => talking.current === turn;
      const { settings: wish, voices: all } = latest.current;
      const { choice, pitch } = as ? { choice: as, pitch: 1 } : chosenVoice(who, wish, all);
      const parts = toSpeak(text);
      let voice = choice;
      let next = 0;
      let watch: ReturnType<typeof setTimeout> | undefined;
      const finished = () => {
        clearTimeout(watch);
        if (!mine()) return;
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
        speech.lang = voice?.voice.lang ?? homeAccent();
        speech.voice = voice?.voice ?? null;
        speech.rate = wish.speed;
        speech.pitch = pitch;
        let over = false;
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
          if (!spare) return after();
          voice = spare;
          speechSynthesis.cancel();
          sayNext();
        });
        speech.onstart = () => {
          clearTimeout(watch);
          // Some browsers never say that they finished.
          watch = setTimeout(after, 4000 + (part.length * 120) / wish.speed);
        };
        speech.onend = after;
        speech.onerror = failed;
        saying.current.push(speech);
        speechSynthesis.speak(speech);
        watch = setTimeout(failed, voice?.online ? 3500 : 5000 + part.length * 130);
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
    listen();
    return true;
  }, [listen, quiet]);

  /** The person finished talking before the browser noticed. */
  const finish = useCallback(() => listening.current?.stop(), []);

  /** Reads an answer aloud, then listens again. */
  const answer = useCallback(
    (text: string) => {
      if (!on.current) return;
      setHeard("");
      const { settings: wish, voices: all } = latest.current;
      if (wish.aloud && all.length > 0 && text) {
        setState("speaking");
        speak(text, listen);
        return;
      }
      const turn = ++talking.current;
      setTimeout(() => talking.current === turn && listen(), 350);
    },
    [listen, speak]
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
    state, heard, error, setError, start, stop, finish, answer, interrupt, sample, quiet,
    voices, settings, choose, current: chosenVoice(who, settings, voices).choice,
  };
}
