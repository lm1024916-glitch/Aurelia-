"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Inbox,
  Mic,
  Pencil,
  RotateCcw,
  Send,
  Square,
  UserRound,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { NEED_HELP, useAssistant } from "@/components/assistant/useAssistant";
import { DO_CHOICES, saysBye, shortDay } from "@/lib/assistant/commands";
import { useVoice } from "@/lib/assistant/useVoice";
import { formatTime, getTodayKey } from "@/lib/date";
import { MAX_CHAT_MESSAGE, type SupportMessage } from "@/lib/support";
import { COLOR_LABELS } from "@/lib/themes";
import type { TaskRecord } from "@/types/aurelia";

const ALOUD = "aurelia-assistant-aloud";
const ROUND = "flex shrink-0 items-center justify-center rounded-full transition disabled:opacity-60";

export function Bubble({
  message,
  name = "Assistant",
}: {
  message: Pick<SupportMessage, "role" | "body">;
  name?: string;
}) {
  const own = message.role === "user";
  const who = own ? "You" : message.role === "team" ? "Our team" : name;
  const Icon = own ? UserRound : message.role === "team" ? Inbox : Bot;
  return (
    <div className={`flex flex-col ${own ? "items-end" : "items-start"}`}>
      <span className="mb-1 flex items-center gap-1.5 px-2 text-xs font-semibold text-[var(--text-secondary)]">
        <Icon className="h-3.5 w-3.5" /> {who}
      </span>
      <p
        className={`max-w-[88%] whitespace-pre-wrap break-words rounded-[22px] px-4 py-3 text-[15px] leading-relaxed sm:max-w-[75%] ${
          own
            ? "rounded-tr-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
            : "rounded-tl-md bg-[var(--bg-subtle)] text-[var(--text-primary)]"
        }`}
      >
        {message.body}
      </p>
    </div>
  );
}

/** A task as it is now, so it can be ticked or corrected by hand right in the chat. */
function TaskRow({ task, onEdit }: { task: TaskRecord; onEdit: () => void }) {
  const { profile, updateTask } = useAurelia();
  const [busy, setBusy] = useState(false);
  const done = task.status === "completed";
  const day = shortDay(task.scheduled_date, getTodayKey());
  return (
    <li className="flex items-center gap-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-1 pl-1 pr-1">
      <button
        type="button"
        aria-pressed={done}
        aria-label={`${task.title}: done`}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await updateTask(task.id, { status: done ? "scheduled" : "completed" }, true);
          setBusy(false);
        }}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-60"
      >
        <span
          className="flex h-6 w-6 items-center justify-center rounded-full border-2"
          style={{
            borderColor: COLOR_LABELS[task.color_label].dot,
            background: done ? COLOR_LABELS[task.color_label].dot : "transparent",
          }}
        >
          {done && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
        </span>
      </button>
      <span className="min-w-0 flex-1 py-1.5">
        <span
          className={`block break-words text-[15px] font-semibold leading-snug text-[var(--text-primary)] ${done ? "line-through opacity-70" : ""}`}
        >
          {task.title}
        </span>
        <span className="block text-sm text-[var(--text-secondary)]">
          <span className="inline-block first-letter:uppercase">{day}</span>
          {task.start_time ? `, ${formatTime(task.start_time, profile.time_format)}` : ""} · {task.category}
        </span>
      </span>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${task.title}`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
      >
        <Pencil className="h-4 w-4" />
      </button>
    </li>
  );
}

const VOICE_LABEL = {
  off: "",
  listening: "Listening. Say what you need.",
  thinking: "One moment...",
  speaking: "Speaking. Tap to talk.",
};

/** The conversation, on the Support page and in the assistant's window. */
export function AssistantChat({
  firstChoices = [...DO_CHOICES, NEED_HELP],
  logClass,
  onReported,
  onWriteToTeam,
  onLeave,
}: {
  firstChoices?: string[];
  logClass: string;
  onReported?: () => void;
  onWriteToTeam: () => void;
  /** It opens another page or window, so its own window has to close. */
  onLeave?: () => void;
}) {
  const inputId = useId();
  const { tasks, openQuickAdd } = useAurelia();
  const { state, send, restart } = useAssistant({ onLeave });
  const { entries, info, link, error, reports } = state;
  const [draft, setDraft] = useState("");
  const [aloud, setAloud] = useState(true);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const busy = state.waiting > 0;
  const choices = state.choices ?? firstChoices;

  const ask = async (text: string, spoken = false) => {
    if (!spoken) voice.stop();
    setDraft("");
    const result = await send(text);
    if (!spoken) return;
    // "That's all" ends the talk, and so does a fault.
    if (!result.ok || saysBye(text)) voice.stop();
    else voice.answer(result.speech, aloud);
  };
  const voice = useVoice((text) => void ask(text, true));
  const talking = voice.state !== "off";

  useEffect(() => {
    setAloud(localStorage.getItem(ALOUD) !== "no");
  }, []);
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [entries, busy, talking, choices.length]);

  const told = useRef(reports);
  useEffect(() => {
    if (reports > told.current) onReported?.();
    told.current = reports;
  }, [reports, onReported]);

  const pick = (text: string) => {
    voice.setError("");
    void ask(text);
  };

  return (
    <div className="flex min-h-0 flex-col">
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        className={`space-y-4 overflow-y-auto overscroll-contain pr-1 ${logClass}`}
      >
        {info && <Bubble name={info.name} message={{ role: "assistant", body: info.welcome }} />}
        {entries.map((entry) => {
          const shown = (entry.tasks ?? []).flatMap((id) => tasks.find((t) => t.id === id) ?? []);
          return (
            <div key={entry.id} className="space-y-2">
              <Bubble message={entry} name={info?.name} />
              {shown.length > 0 && (
                <ul className="space-y-1.5 sm:max-w-[85%]">
                  {shown.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      onEdit={() => {
                        voice.stop();
                        onLeave?.();
                        openQuickAdd({ editingTask: task });
                      }}
                    />
                  ))}
                </ul>
              )}
            </div>
          );
        })}
        {link && !busy && (
          <Link
            href={link.href}
            onClick={onLeave}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--accent-soft)] px-5 text-sm font-bold text-[var(--accent-primary)] hover:underline"
          >
            {link.label} <ArrowRight className="h-4 w-4" />
          </Link>
        )}
        {!busy && choices.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {choices.map((text) => (
              <button
                key={text}
                type="button"
                onClick={() => pick(text)}
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-left text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
              >
                {text}
              </button>
            ))}
          </div>
        )}
        {busy && (
          <p className="px-2 text-sm font-semibold text-[var(--text-secondary)]">One moment...</p>
        )}
      </div>

      {reports > 0 && (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-[var(--accent-secondary)]/15 px-4 py-3 text-sm font-semibold text-[var(--text-primary)]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-secondary)]" />
          The team has your report. Their reply will appear in Support, under My messages.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm font-semibold text-[var(--danger)]">
          {error}{" "}
          <button type="button" onClick={onWriteToTeam} className="underline">
            Write to us
          </button>
        </p>
      )}
      {voice.error && (
        <p role="status" className="mt-4 text-sm font-semibold text-[var(--text-primary)]">
          {voice.error}
        </p>
      )}

      {talking ? (
        <div className="mt-4 flex items-center gap-3 rounded-[28px] bg-[var(--bg-subtle)] p-3">
          <button
            type="button"
            onClick={voice.state === "speaking" ? voice.interrupt : voice.finish}
            aria-label={voice.state === "speaking" ? "Stop reading and listen" : "I finished talking"}
            className={`assistant-mic ${ROUND} relative h-14 w-14 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]`}
            data-state={voice.state}
          >
            {voice.state === "speaking" ? <Volume2 className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          </button>
          <p className="min-w-0 flex-1 break-words text-[15px] font-semibold leading-snug text-[var(--text-primary)]">
            {voice.heard || VOICE_LABEL[voice.state]}
          </p>
          <button
            type="button"
            autoFocus
            onClick={voice.stop}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-bold text-[var(--text-primary)]"
          >
            <Square className="h-3.5 w-3.5 fill-current" /> Stop
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(draft);
          }}
          className="mt-4 flex items-end gap-2"
        >
          <label className="sr-only" htmlFor={inputId}>
            Message to the assistant
          </label>
          <textarea
            id={inputId}
            ref={inputRef}
            data-start
            rows={1}
            maxLength={MAX_CHAT_MESSAGE}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void ask(draft);
              }
            }}
            placeholder="Tell me what to do"
            className="max-h-40 min-h-12 w-full min-w-0 flex-1 resize-none rounded-[24px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-3 text-base text-[var(--text-primary)] [field-sizing:content] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => voice.start()}
            aria-label="Talk to the assistant"
            title="Talk"
            className={`${ROUND} h-12 w-12 border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--accent-primary)] hover:bg-[var(--bg-hover)]`}
          >
            <Mic className="h-5 w-5" />
          </button>
          <button
            type="submit"
            aria-label="Send"
            disabled={!draft.trim()}
            className={`btn-bloom ${ROUND} h-12 w-12 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]`}
          >
            <Send className="h-5 w-5" />
          </button>
        </form>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-4">
        <button
          type="button"
          aria-pressed={aloud}
          onClick={() => {
            localStorage.setItem(ALOUD, aloud ? "no" : "yes");
            setAloud(!aloud);
          }}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]"
        >
          {aloud ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          {aloud ? "Voice answers on" : "Voice answers off"}
        </button>
        {entries.length > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              voice.stop();
              restart();
            }}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" /> New chat
          </button>
        )}
      </div>
      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
        This is a program, not a person, and it can make mistakes. Our team can read questions
        about the app, so don&apos;t share passwords or card numbers. When you talk, your browser
        turns your voice into text. Some browsers send the sound to their maker for that.
      </p>
    </div>
  );
}
