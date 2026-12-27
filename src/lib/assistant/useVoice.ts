"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getNativeBridge } from "@/lib/wellbeing/nativeBridge";

/**
 * Talking with the assistant. The browser itself turns speech into text and reads the
 * answers aloud, so the app never receives or stores any sound.
 */

interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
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

function voiceLanguage(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  if (/^Asia\/(Kolkata|Calcutta)$/.test(zone)) return "en-IN";
  return /^en\b/i.test(navigator.language) ? navigator.language : "en-US";
}

export type VoiceState = "off" | "listening" | "thinking" | "speaking";

const ERRORS: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it for this site in your browser, then tap the microphone again.",
  "service-not-allowed": "This browser doesn't let the app listen. You can use the microphone on your keyboard instead.",
  "audio-capture": "I can't find a microphone on this device.",
  network: "Listening needs the internet, and the connection failed. Please try again.",
  "language-not-supported": "This browser can't listen in English here. You can use the microphone on your keyboard instead.",
};
export const NO_VOICE =
  "Voice mode doesn't work in this browser or app. Tap the message box and use the microphone on your keyboard, or open Aurelia in Chrome, Edge or Safari.";

/** A long answer is read only as far as people listen. The rest is on the screen. */
function toSpeak(text: string): string {
  const plain = text.replace(/[•"“”]/g, "").replace(/\s*\n+\s*/g, ". ").replace(/\.{2,}/g, ".").replace(/([!?:])\./g, "$1");
  if (plain.length <= 320) return plain;
  const cut = plain.slice(0, 300);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return `${end > 80 ? cut.slice(0, end + 1) : cut} The rest is on the screen.`;
}

export function useVoice(onHeard: (text: string) => void) {
  const [state, setState] = useState<VoiceState>("off");
  const [heard, setHeard] = useState("");
  const [error, setError] = useState("");
  const on = useRef(false);
  const listening = useRef<Recognition | null>(null);
  const talking = useRef(0);
  const local = useRef(false);
  /** It has heard the person before, so the microphone is allowed. */
  const worked = useRef(false);
  /** Kept, because browsers forget a speech nobody holds and then never say it ended. */
  const saying = useRef<SpeechSynthesisUtterance | null>(null);
  const deliver = useRef(onHeard);
  useEffect(() => {
    deliver.current = onHeard;
  });

  // Some browsers can understand speech without sending it anywhere. Prefer that.
  useEffect(() => {
    const maker = getMaker();
    maker
      ?.available?.({ langs: [voiceLanguage()], processLocally: true })
      .then((answer) => {
        local.current = answer === "available";
      })
      .catch(() => {});
  }, []);

  const quiet = useCallback(() => {
    talking.current++;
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
    mic.lang = voiceLanguage();
    mic.interimResults = true;
    mic.maxAlternatives = 1;
    if (local.current) mic.processLocally = true;
    let words = "";
    let problem = "";
    mic.onresult = (event) => {
      if (listening.current !== mic) return;
      worked.current = true;
      words = Array.from(event.results, (r) => r[0].transcript).join(" ").replace(/\s+/g, " ").trim();
      setHeard(words);
    };
    mic.onerror = (event) => {
      problem = event.error;
    };
    mic.onend = () => {
      if (listening.current !== mic) return;
      listening.current = null;
      setHeard("");
      if (words && (!problem || problem === "no-speech")) {
        setState("thinking");
        deliver.current(words);
        return;
      }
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
    (text: string, aloud: boolean) => {
      if (!on.current) return;
      const turn = ++talking.current;
      const next = () => {
        if (talking.current !== turn) return;
        talking.current++;
        listen();
      };
      const canSpeak = typeof speechSynthesis !== "undefined" && speechSynthesis.getVoices().length > 0;
      if (!aloud || !canSpeak) {
        setState("thinking");
        setTimeout(next, 900);
        return;
      }
      const lang = voiceLanguage();
      const voices = speechSynthesis.getVoices();
      const speech = new SpeechSynthesisUtterance(toSpeak(text));
      speech.lang = lang;
      speech.voice =
        voices.find((v) => v.lang.replace("_", "-") === lang) ?? voices.find((v) => /^en\b/i.test(v.lang)) ?? null;
      speech.onend = next;
      speech.onerror = next;
      setState("speaking");
      saying.current = speech;
      if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
      speechSynthesis.speak(speech);
      // Some browsers never say that they finished.
      setTimeout(next, 5000 + speech.text.length * 130);
    },
    [listen]
  );

  /** Cuts an answer short and listens at once. */
  const interrupt = useCallback(() => {
    if (!on.current) return;
    quiet();
    listen();
  }, [listen, quiet]);

  // The microphone never stays on behind another tab or after leaving the page.
  useEffect(() => {
    const hide = () => document.hidden && stop();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    if (typeof speechSynthesis !== "undefined") speechSynthesis.getVoices();
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [stop]);

  return { state, heard, error, setError, start, stop, finish, answer, interrupt };
}
