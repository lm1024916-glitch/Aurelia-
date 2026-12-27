"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, Send } from "lucide-react";
import { AssistantChat, Bubble } from "@/components/assistant/AssistantChat";
import { useAssistant, type AssistantInfo } from "@/components/assistant/useAssistant";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { SceneHeader } from "@/components/scenery/SceneHeader";
import { START_CHOICES } from "@/lib/assistant/settings";
import {
  categoryLabel,
  MAX_FORM_MESSAGE,
  MAX_SUBJECT,
  SUPPORT_CATEGORIES,
  type SupportThread,
} from "@/lib/support";

type Tab = "assistant" | "team" | "mine";
const FIRST_CHOICES = ["What can you do?", ...START_CHOICES];

const FIELD =
  "w-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-base text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none";
const PRIMARY =
  "btn-bloom inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-6 text-base font-semibold text-[var(--accent-primary-ink)] disabled:opacity-60";

export default function SupportPage() {
  const { settings } = useAurelia();
  const [tab, setTab] = useState<Tab>("assistant");
  const { state, setInfo } = useAssistant("support");
  const [threads, setThreads] = useState<SupportThread[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const res = await fetch("/api/support", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as {
        assistant: AssistantInfo | null;
        threads: SupportThread[];
      };
      setInfo(data.assistant);
      if (!data.assistant) {
        setTab((current) => (current === "assistant" ? "team" : current));
      }
      setThreads(data.threads);
    } catch {
      setLoadError(true);
      setTab((current) => (current === "assistant" ? "team" : current));
    }
  }, [setInfo]);

  useEffect(() => {
    void load();
  }, [load]);

  const mine = threads?.filter((t) => t.status !== "chat") ?? [];
  const answered = mine.filter((t) => t.status === "answered").length;
  const tabs: { id: Tab; label: string }[] = [
    ...(state.info !== null
      ? [{ id: "assistant" as const, label: "Ask the assistant" }]
      : []),
    { id: "team", label: "Write to us" },
    { id: "mine", label: answered ? `My messages (${answered})` : "My messages" },
  ];

  return (
    <div className="space-y-6">
      <SceneHeader
        label="Support"
        title="How can we help?"
        description="Ask us anything or report a problem."
        prop="lantern"
      />

      <div
        className="flex gap-1 rounded-full bg-[var(--bg-subtle)] p-1"
        role="group"
        aria-label="Support sections"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-11 flex-1 rounded-full px-2 text-sm font-bold leading-tight transition sm:text-[15px] ${
              tab === t.id
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "assistant" && (
        <section className="surface-card p-4 sm:p-6" aria-label="Support assistant">
          <AssistantChat
            who="support"
            firstChoices={FIRST_CHOICES}
            logClass="min-h-72 max-h-[56dvh]"
            onReported={load}
            onWriteToTeam={() => setTab("team")}
          />
        </section>
      )}
      {tab === "team" && (
        <ContactForm
          onSent={load}
          onOpenMine={() => setTab("mine")}
          supportEmail={settings.support_email}
        />
      )}
      {tab === "mine" && (
        <MyMessages
          threads={threads === null ? null : mine}
          failed={loadError}
          onRetry={load}
        />
      )}
    </div>
  );
}

function ContactForm({
  onSent,
  onOpenMine,
  supportEmail,
}: {
  onSent: () => Promise<void>;
  onOpenMine: () => void;
  supportEmail: string;
}) {
  const [category, setCategory] = useState<string>("question");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <section className="surface-card p-6 sm:p-8" role="status">
        <CheckCircle2 className="h-10 w-10 text-[var(--accent-secondary)]" />
        <h2 className="font-editorial mt-3 text-3xl text-[var(--text-primary)]">
          We got your message
        </h2>
        <p className="mt-2 text-[15px] text-[var(--text-secondary)]">
          Our reply will appear in My messages.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={onOpenMine} className={PRIMARY}>
            Open My messages
          </button>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="min-h-12 px-3 text-sm font-semibold text-[var(--accent-primary)] hover:underline"
          >
            Write another one
          </button>
        </div>
      </section>
    );
  }

  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        if (message.trim().length < 2) {
          setError("Write a message first.");
          return;
        }
        setBusy(true);
        const res = await fetch("/api/support", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ category, subject, message }),
        }).catch(() => null);
        const data = (await res?.json().catch(() => null)) as { error?: string } | null;
        setBusy(false);
        if (!res?.ok) {
          setError(data?.error ?? "Your message was not sent. Please try again.");
          return;
        }
        setSubject("");
        setMessage("");
        setSent(true);
        void onSent();
      }}
      className="surface-card space-y-5 p-5 sm:p-8"
    >
      <div>
        <label htmlFor="support-topic" className="text-sm font-semibold text-[var(--text-primary)]">
          What is it about?
        </label>
        <select
          id="support-topic"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={`${FIELD} mt-1.5 min-h-12 rounded-full`}
        >
          {SUPPORT_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="support-subject" className="text-sm font-semibold text-[var(--text-primary)]">
          Subject (optional)
        </label>
        <input
          id="support-subject"
          maxLength={MAX_SUBJECT}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className={`${FIELD} mt-1.5 min-h-12 rounded-full`}
        />
      </div>
      <div>
        <label htmlFor="support-message" className="text-sm font-semibold text-[var(--text-primary)]">
          Your message
        </label>
        <textarea
          id="support-message"
          rows={6}
          maxLength={MAX_FORM_MESSAGE}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby="support-message-help"
          className={`${FIELD} mt-1.5 rounded-[24px] py-3`}
        />
        <p id="support-message-help" className="mt-1.5 text-sm text-[var(--text-secondary)]">
          For a problem, say which page you were on and what happened. Don&apos;t
          include passwords or card numbers.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-[var(--danger)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="submit" disabled={busy} className={PRIMARY}>
          <Send className="h-4 w-4" /> {busy ? "Sending..." : "Send message"}
        </button>
        <p className="text-sm text-[var(--text-secondary)]">
          Or email{" "}
          <a href={`mailto:${supportEmail}`} className="font-semibold text-[var(--accent-primary)] underline">
            {supportEmail}
          </a>
        </p>
      </div>
    </form>
  );
}

const STATUS_LABEL: Record<string, string> = {
  open: "Waiting for us",
  answered: "We replied",
  resolved: "Solved",
};

function MyMessages({
  threads,
  failed,
  onRetry,
}: {
  threads: SupportThread[] | null;
  failed: boolean;
  onRetry: () => Promise<void>;
}) {
  if (failed) {
    return (
      <section className="surface-card p-6 sm:p-8">
        <p className="text-[15px] text-[var(--text-primary)]">
          We couldn&apos;t load your messages.
        </p>
        <button type="button" onClick={() => void onRetry()} className={`${PRIMARY} mt-4`}>
          Try again
        </button>
      </section>
    );
  }
  if (!threads) {
    return <p className="surface-card p-6 text-[15px] text-[var(--text-secondary)]">Loading your messages...</p>;
  }
  if (!threads.length) {
    return (
      <section className="surface-card p-6 sm:p-8">
        <h2 className="font-editorial text-3xl text-[var(--text-primary)]">No messages yet</h2>
        <p className="mt-2 text-[15px] text-[var(--text-secondary)]">
          When you write to us, the conversation stays here.
        </p>
      </section>
    );
  }
  return (
    <div className="space-y-4">
      {threads.map((thread) => (
        <ThreadCard key={thread.id} thread={thread} onSent={onRetry} />
      ))}
    </div>
  );
}

function ThreadCard({ thread, onSent }: { thread: SupportThread; onSent: () => Promise<void> }) {
  const [open, setOpen] = useState(thread.status === "answered");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="surface-card p-4 sm:p-6">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
      >
        <span className="min-w-0">
          <span className="block break-words text-base font-bold text-[var(--text-primary)]">
            {thread.subject}
          </span>
          <span className="block text-sm text-[var(--text-secondary)]">
            {categoryLabel(thread.category)}, {new Date(thread.updated_at).toLocaleDateString()}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent-primary)]">
            {STATUS_LABEL[thread.status] ?? thread.status}
          </span>
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      {open && (
        <div className="mt-4 space-y-4 border-t border-[var(--border-hairline)] pt-4">
          {thread.messages.map((m) => (
            <Bubble key={m.id} message={m} />
          ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (reply.trim().length < 2 || busy) return;
              setBusy(true);
              setError("");
              const res = await fetch("/api/support", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ threadId: thread.id, message: reply }),
              }).catch(() => null);
              const data = (await res?.json().catch(() => null)) as { error?: string } | null;
              setBusy(false);
              if (!res?.ok) {
                setError(data?.error ?? "Your message was not sent. Please try again.");
                return;
              }
              setReply("");
              await onSent();
            }}
            className="space-y-3"
          >
            <label className="sr-only" htmlFor={`reply-${thread.id}`}>
              Your reply
            </label>
            <textarea
              id={`reply-${thread.id}`}
              rows={2}
              maxLength={MAX_FORM_MESSAGE}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Add a reply for the team"
              className={`${FIELD} rounded-[24px] py-3`}
            />
            {error && (
              <p role="alert" className="text-sm font-semibold text-[var(--danger)]">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy || reply.trim().length < 2} className={PRIMARY}>
              {busy ? "Sending..." : "Send reply"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
