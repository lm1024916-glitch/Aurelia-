"use client";

import React, { memo, useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Inbox,
  LifeBuoy,
  Mic,
  Pencil,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Square,
  UserRound,
  Volume2,
} from "lucide-react";
import { AssistantOrb } from "@/components/assistant/AssistantOrb";
import { useAssistant } from "@/components/assistant/useAssistant";
import { useMainAssistant } from "@/components/assistant/useMainAssistant";
import { VoicePanel } from "@/components/assistant/VoicePanel";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { shortDay } from "@/lib/assistant/basics";
import type { Who } from "@/lib/assistant/chatter";
import { DO_CHOICES, OPEN_MAIN } from "@/lib/assistant/settings";
import { useVoice } from "@/lib/assistant/useVoice";
import { formatTime, getTodayKey } from "@/lib/date";
import { MAX_CHAT_MESSAGE, type SupportMessage } from "@/lib/support";
import { COLOR_LABELS } from "@/lib/themes";
import type { TaskRecord } from "@/types/aurelia";

const ROUND = "flex shrink-0 items-center justify-center rounded-full transition disabled:opacity-60";

export const Bubble = memo(function Bubble({
  message,
  name = "Assistant",
  icon,
}: {
  message: Pick<SupportMessage, "role" | "body">;
  name?: string;
  icon?: React.ReactNode;
}) {
  const own = message.role === "user";
  const who = own ? "You" : message.role === "team" ? "Our team" : name;
  const Icon = own ? UserRound : message.role === "team" ? Inbox : Bot;
  return (
    <div className={`chat-in flex flex-col ${own ? "items-end" : "items-start"}`}>
      <span className="mb-1 flex items-center gap-1.5 px-2 text-xs font-semibold text-[var(--text-secondary)]">
        {(message.role === "assistant" && icon) || <Icon className="h-3.5 w-3.5" />} {who}
      </span>
      <p
        className={`max-w-[88%] whitespace-pre-wrap break-words rounded-[22px] px-4 py-3 text-[15px] leading-relaxed sm:max-w-[80%] ${
          own
            ? "rounded-tr-md bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
            : "rounded-tl-md bg-[var(--bg-subtle)] text-[var(--text-primary)]"
        }`}
      >
        {message.body}
      </p>
    </div>
  );
});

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

const ICONS: Record<Who, React.ReactNode> = {
  main: <AssistantOrb size={16} still />,
  support: <LifeBuoy className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />,
};

/** All that was said. Kept apart, so typing or talking doesn't draw it all again. */
const Said = memo(function Said({
  who,
  name,
  welcome,
  entries,
  tasks,
  onEdit,
}: {
  who: Who;
  name: string;
  welcome: string;
  entries: ReturnType<typeof useAssistant>["state"]["entries"];
  tasks: TaskRecord[];
  onEdit: (task: TaskRecord) => void;
}) {
  return (
    <>
      {welcome && <Bubble name={name} icon={ICONS[who]} message={{ role: "assistant", body: welcome }} />}
      {entries.map((entry) => {
        const shown = (entry.tasks ?? []).flatMap((id) => tasks.find((t) => t.id === id) ?? []);
        return (
          <div key={entry.id} data-said className="space-y-2">
            <Bubble message={entry} name={name} icon={ICONS[who]} />
            {shown.length > 0 && (
              <ul className="chat-in space-y-1.5 sm:max-w-[88%]">
                {shown.map((task) => (
                  <TaskRow key={task.id} task={task} onEdit={() => onEdit(task)} />
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </>
  );
});

const VOICE_LABEL = {
  off: "",
  listening: "Talk now, I'm listening.",
  thinking: "One moment...",
  speaking: "I'm answering. Tap here to talk.",
};
/** It noticed talking, but the phone understood no words: the first time, and after that. */
const MISSED = ["I didn't get the words. Please say it again.", "I still don't get the words. Please talk a little slower and closer to the phone."];

/** The conversation with one of the two assistants. */
export function AssistantChat({
  who,
  firstChoices = DO_CHOICES,
  logClass,
  onReported,
  onWriteToTeam,
  onLeave,
}: {
  who: Who;
  firstChoices?: string[];
  logClass: string;
  onReported?: () => void;
  onWriteToTeam: () => void;
  /** It opens another page or window, so its own window has to close. */
  onLeave?: () => void;
}) {
  const inputId = useId();
  const main = useMainAssistant();
  const { tasks, openQuickAdd } = useAurelia();
  const { state, name, welcome, send, restart } = useAssistant(who, { onLeave });
  const { entries, link, error, reports } = state;
  const [draft, setDraft] = useState("");
  const [panel, setPanel] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const busy = state.waiting > 0;
  const choices = state.choices ?? firstChoices;

  const ask = async (said: string | string[], spoken = false) => {
    if (!spoken) voice.stop();
    setDraft("");
    const wish = (Array.isArray(said) ? said[0] : said).trim().replace(/[.!]+$/, "").toLowerCase();
    if (who === "support" && wish === OPEN_MAIN.toLowerCase()) {
      voice.stop();
      main.show();
      return;
    }
    const result = await send(said);
    if (result.panel) {
      voice.stop();
      setPanel(true);
    } else if (spoken) {
      // "That's all" ends the talk, and so does a fault.
      if (!result.ok || result.bye) voice.stop();
      else voice.answer(result.speech);
    }
  };
  const voice = useVoice(who, (guesses) => void ask(guesses, true));
  const talking = voice.state !== "off";
  // "Talk now" appears only when the microphone is really open.
  const shows = voice.state === "listening" && !voice.ready ? "thinking" : voice.state;

  useEffect(() => {
    const log = logRef.current;
    if (!log) return;
    log.scrollTop = log.scrollHeight;
    // A long answer is read from its beginning.
    const last = [...log.querySelectorAll("[data-said]")].at(-1);
    const above = last ? log.getBoundingClientRect().top - last.getBoundingClientRect().top : 0;
    if (above > 0) log.scrollTop -= above;
  }, [entries, busy, talking, panel, choices.length]);

  const told = useRef(reports);
  useEffect(() => {
    if (reports > told.current) onReported?.();
    told.current = reports;
  }, [reports, onReported]);

  const pick = (text: string) => {
    voice.setError("");
    void ask(text);
  };
  const leave = useRef({ voice, onLeave, openQuickAdd });
  useEffect(() => {
    leave.current = { voice, onLeave, openQuickAdd };
  });
  const edit = useCallback((task: TaskRecord) => {
    leave.current.voice.stop();
    leave.current.onLeave?.();
    leave.current.openQuickAdd({ editingTask: task });
  }, []);

  if (panel) return <VoicePanel voice={voice} onBack={() => setPanel(false)} />;

  return (
    <div className="flex min-h-0 flex-col">
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        className={`space-y-4 overflow-y-auto overscroll-contain pr-1 ${logClass}`}
      >
        {who === "main" && entries.length === 0 && !talking && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => voice.start()}
              aria-label="Tap and talk"
              className="flex flex-col items-center gap-3 rounded-[32px] px-6 pb-1 pt-3 text-sm font-bold text-[var(--text-secondary)] transition active:scale-[0.97]"
            >
              <AssistantOrb size={84} />
              Tap and talk
            </button>
          </div>
        )}
        <Said who={who} name={name} welcome={welcome} entries={entries} tasks={tasks} onEdit={edit} />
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
          <div className="chat-in flex flex-wrap gap-2">
            {choices.map((text) => (
              <button
                key={text}
                type="button"
                onClick={() => pick(text)}
                className="min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-left text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] active:scale-[0.97]"
              >
                {text}
              </button>
            ))}
          </div>
        )}
        {busy && (
          <p className="typing" role="status">
            <span className="sr-only">One moment...</span>
            <i />
            <i />
            <i />
          </p>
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
        <div className="mt-4 flex items-center gap-4 rounded-[28px] bg-[var(--bg-subtle)] p-3">
          <button
            type="button"
            onClick={voice.state === "speaking" ? voice.interrupt : voice.finish}
            aria-label={voice.state === "speaking" ? "Stop reading and listen" : "I finished talking"}
            className="flex min-w-0 flex-1 items-center gap-4 rounded-[24px] text-left active:opacity-80"
          >
            <span
              className={`${ROUND} h-16 w-16 ${who === "main" ? "" : "assistant-mic relative bg-[var(--accent-secondary)] text-[var(--accent-secondary-ink)]"}`}
              data-state={shows}
            >
              {who === "main" ? (
                <AssistantOrb size={56} state={shows} />
              ) : voice.state === "speaking" ? (
                <Volume2 className="h-6 w-6" />
              ) : (
                <Mic className="h-6 w-6" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span
                data-voice-label
                className="line-clamp-4 break-words text-[15px] font-semibold leading-snug text-[var(--text-primary)]"
              >
                {voice.heard || (shows === "listening" && voice.missed ? MISSED[voice.missed > 1 ? 1 : 0] : VOICE_LABEL[shows])}
              </span>
              {voice.heard && voice.state === "listening" && (
                <span className={`mt-1 block text-[13px] leading-snug ${voice.missed ? "font-bold text-[var(--text-primary)]" : "text-[var(--text-secondary)]"}`}>
                  {voice.missed ? "I didn't get the rest. Please say it again." : "Go on, or tap here when you are done."}
                </span>
              )}
            </span>
          </button>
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
            {who === "main" ? "Message to your assistant" : "Message to the support assistant"}
          </label>
          <textarea
            id={inputId}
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
            placeholder={who === "main" ? "Tell me what to do" : "Ask about the app"}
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
          onClick={() => {
            voice.stop();
            setPanel(true);
          }}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Voice{voice.settings.aloud ? `: ${voice.current?.name ?? "on"}` : ": off"}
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
        This is a program, not a person, and it can make mistakes.{" "}
        {who === "main"
          ? "Our team can read questions about the app, but not what you say about your tasks."
          : "Our team can read this chat, so don't share passwords or card numbers."}{" "}
        <Link href="/privacy#assistants" onClick={onLeave} className="underline">
          How your voice is used
        </Link>
      </p>
    </div>
  );
}
