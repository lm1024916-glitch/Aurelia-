"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Play, Square, Volume2, VolumeX } from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import type { useVoice } from "@/lib/assistant/useVoice";
import { ACCENTS, homeAccent, shortList, SPEEDS } from "@/lib/assistant/voices";

function Choices<T extends string | number>({
  title,
  options,
  value,
  onPick,
}: {
  title: string;
  options: { value: T; label: string }[];
  value: T;
  onPick: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-[15px] font-bold text-[var(--text-primary)]">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onPick(option.value)}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition ${
              option.value === value
                ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                : "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Which voice an assistant has, how fast it speaks, and what English it listens for. */
export function VoicePanel({ voice, onBack }: { voice: ReturnType<typeof useVoice>; onBack: () => void }) {
  const { settings: app } = useAurelia();
  const { voices, settings, choose, current, sample, quiet } = voice;
  const [playing, setPlaying] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const shown = useMemo(
    () => (all ? voices : shortList(voices, [settings.voice ?? undefined, current?.id])),
    [all, voices, settings.voice, current?.id]
  );
  useEffect(() => {
    setDesktop(matchMedia("(pointer: fine)").matches);
    return quiet;
  }, [quiet]);

  return (
    <div className="space-y-6 pb-2">
      <button
        type="button"
        autoFocus
        onClick={onBack}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--bg-subtle)] px-4 text-sm font-bold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to the chat
      </button>

      <button
        type="button"
        role="switch"
        aria-checked={settings.aloud}
        onClick={() => choose({ aloud: !settings.aloud })}
        className="flex min-h-14 w-full items-center gap-3 rounded-[22px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-left"
      >
        {settings.aloud ? <Volume2 className="h-5 w-5 shrink-0" /> : <VolumeX className="h-5 w-5 shrink-0" />}
        <span className="min-w-0 flex-1 text-[15px] font-semibold text-[var(--text-primary)]">
          Read answers aloud when I talk
        </span>
        <span
          className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${settings.aloud ? "bg-[var(--accent-primary)]" : "bg-[var(--border-strong)]"}`}
        >
          <span
            className={`h-6 w-6 rounded-full bg-[var(--bg-surface)] shadow-sm transition-transform ${settings.aloud ? "translate-x-5" : ""}`}
          />
        </span>
      </button>

      <fieldset>
        <legend className="mb-2 text-[15px] font-bold text-[var(--text-primary)]">Voice</legend>
        {voices.length === 0 ? (
          <p className="text-[15px] leading-relaxed text-[var(--text-secondary)]">
            Your device chooses the voice here. If it has none, the answers stay on the screen.
          </p>
        ) : (
          <ul className="space-y-2">
            {shown.map((item) => {
              const picked = item.id === current?.id;
              const on = playing === item.id;
              return (
                <li
                  key={item.id}
                  className={`flex items-center gap-1 rounded-[22px] border bg-[var(--bg-surface)] p-1 ${picked ? "border-[var(--accent-primary)]" : "border-[var(--border-hairline)]"}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (on) {
                        quiet();
                        setPlaying(null);
                        return;
                      }
                      setPlaying(item.id);
                      sample(item, () => setPlaying(null));
                    }}
                    aria-label={on ? "Stop" : `Hear ${item.name}, ${item.about}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                  >
                    {on ? <Square className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
                  </button>
                  <button
                    type="button"
                    aria-pressed={picked}
                    onClick={() => {
                      choose({ voice: item.id });
                      setPlaying(item.id);
                      sample(item, () => setPlaying(null));
                    }}
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-[18px] px-3 text-left transition hover:bg-[var(--bg-hover)]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-[var(--text-primary)]">{item.name}</span>
                      <span className="block text-sm text-[var(--text-secondary)]">
                        {item.about}
                        {item.quality >= 90 ? ", very natural" : ""}
                        {item.online ? ", needs internet" : ""}
                      </span>
                    </span>
                    {picked && <Check className="h-5 w-5 shrink-0 text-[var(--accent-primary)]" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {!all && voices.length > shown.length && (
          <button
            type="button"
            onClick={() => setAll(true)}
            className="mt-2 min-h-11 px-2 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
          >
            Show all {voices.length} voices
          </button>
        )}
        {desktop && (voices[0]?.quality ?? 0) < 90 && (
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            The voices come from your browser. Microsoft Edge has the most natural ones: open{" "}
            {app.app_title} there to use them.
          </p>
        )}
      </fieldset>

      <Choices title="Speed" options={SPEEDS} value={settings.speed} onPick={(speed) => choose({ speed })} />
      <Choices
        title="My English sounds"
        options={ACCENTS}
        value={settings.accent ?? homeAccent()}
        onPick={(accent) => choose({ accent })}
      />
      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
        Your browser turns your voice into text. Some browsers send the sound to their maker
        for that, and a voice that needs internet also gets the answer it reads. {app.app_title}{" "}
        never receives or keeps the sound.
      </p>
    </div>
  );
}
