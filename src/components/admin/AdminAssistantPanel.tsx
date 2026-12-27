"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bot, Pencil, Plus, Trash2 } from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { Matcher } from "@/lib/assistant/engine";
import { TOPICS } from "@/lib/assistant/knowledge";
import { mergeTopics } from "@/lib/assistant/merge";
import type { TaughtAnswer } from "@/lib/assistant/merge";
import type { AssistantSettings } from "@/lib/assistant/settings";

export interface TeachDraft {
  question: string;
  answer: string;
}
interface Draft extends TeachDraft {
  id?: string;
  topic_id?: string | null;
  examples: string;
}
interface PanelData {
  settings: AssistantSettings;
  answers: TaughtAnswer[];
  stats: { chats: number; solved: number; reported: number };
  missed: string[];
}

const FIELD =
  "mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-[15px] font-normal text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none";
const LABEL = "block text-sm font-semibold text-[var(--text-primary)]";
const PRIMARY =
  "btn-bloom inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--accent-primary-ink)] disabled:opacity-60";
const PLAIN =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-60";

export function AdminAssistantPanel({
  teach,
  onTeachOpened,
}: {
  /** A question from the inbox to turn into an answer. */
  teach: TeachDraft | null;
  onTeachOpened: () => void;
}) {
  const { pushToast } = useAurelia();
  const [data, setData] = useState<PanelData | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState<AssistantSettings | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [test, setTest] = useState("");
  const [search, setSearch] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/assistant", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const next = (await res.json()) as PanelData;
      setData(next);
      setSettings(next.settings);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!teach) return;
    setDraft({ ...teach, examples: "" });
    onTeachOpened();
  }, [teach, onTeachOpened]);

  const editing = draft !== null;
  useEffect(() => {
    if (!editing) return;
    formRef.current?.scrollIntoView({ block: "center" });
    formRef.current?.querySelector("input")?.focus({ preventScroll: true });
  }, [editing]);

  const matcher = useMemo(() => (data ? new Matcher(mergeTopics(data.answers)) : null), [data]);
  // Questions it has since been taught drop off the list by themselves.
  const missed = useMemo(
    () => (matcher && data ? data.missed.filter((m) => !matcher.sure(m)).slice(0, 12) : []),
    [matcher, data]
  );
  const known = useMemo(() => {
    if (!data) return [];
    const changed = new Map(data.answers.filter((a) => a.topic_id).map((a) => [a.topic_id, a]));
    return [
      ...data.answers.filter((a) => !a.topic_id).map((own) => ({ key: own.id, own, topic: null, title: own.question, answer: own.answer, enabled: own.enabled })),
      ...TOPICS.map((topic) => {
        const own = changed.get(topic.id) ?? null;
        return { key: topic.id, own, topic, title: own?.question ?? topic.title, answer: own?.answer ?? topic.answer, enabled: own?.enabled ?? true };
      }),
    ];
  }, [data]);

  const call = async (method: "POST" | "DELETE", body: unknown, done: string) => {
    setBusy(true);
    const res = await fetch("/api/admin/assistant", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const result = (await res?.json().catch(() => null)) as { error?: string } | null;
    setBusy(false);
    if (!res?.ok) {
      pushToast(result?.error ?? "That did not work. Please try again.", "error");
      return false;
    }
    pushToast(done);
    await load();
    return true;
  };

  if (failed || !data || !settings) {
    return (
      <section className="surface-card p-6">
        <h2 className="font-editorial text-2xl text-[var(--text-primary)]">Support Assistant</h2>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {failed
            ? "The assistant could not be loaded. If you just updated the app, check that the newest database migration has been applied."
            : "Loading the assistant..."}
        </p>
      </section>
    );
  }

  const reply = test.trim() && matcher ? matcher.find(test) : null;
  const sure = test.trim() && matcher ? matcher.sure(test) : null;
  const shown = known.filter((k) =>
    `${k.title} ${k.answer}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  const { chats, solved, reported } = data.stats;

  return (
    <section id="assistant" className="surface-card scroll-mt-24 space-y-7 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-editorial flex items-center gap-2.5 text-2xl text-[var(--text-primary)]">
            <Bot className="h-5 w-5 text-[var(--accent-primary)]" /> Support Assistant
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            It answers questions about the app and sends you what it can&apos;t solve.
            The main assistant of Pro users knows the same answers. In the last 30 days: {chats} {chats === 1 ? "chat" : "chats"}, {solved} solved
            without you, {reported} sent to you.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={data.settings.enabled}
          disabled={busy}
          onClick={() =>
            void call(
              "POST",
              { settings: { ...data.settings, enabled: !data.settings.enabled } },
              data.settings.enabled ? "The assistant is off" : "The assistant is on"
            )
          }
          className={data.settings.enabled ? PLAIN : PRIMARY}
        >
          {data.settings.enabled ? "On. Turn off" : "Off. Turn on"}
        </button>
      </div>

      {missed.length > 0 && (
        <div>
          <h3 className="text-base font-bold text-[var(--text-primary)]">Questions it didn&apos;t understand</h3>
          <p className="text-sm text-[var(--text-secondary)]">
            Write the answer once and it will know it from then on.
          </p>
          <ul className="mt-2 divide-y divide-[var(--border-hairline)]">
            {missed.map((question) => (
              <li key={question} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 break-words text-sm text-[var(--text-primary)]">{question}</span>
                <button
                  type="button"
                  onClick={() => setDraft({ question: question.slice(0, 120), answer: "", examples: "" })}
                  className={`${PLAIN} shrink-0`}
                >
                  Teach
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {draft && (
        <form
          ref={formRef}
          onSubmit={async (e) => {
            e.preventDefault();
            if (await call("POST", draft, "Saved. The assistant knows it now.")) setDraft(null);
          }}
          className="space-y-4 rounded-2xl bg-[var(--bg-subtle)] p-5"
        >
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            {draft.id || draft.topic_id ? "Change this answer" : "Teach a new answer"}
          </h3>
          <label className={LABEL}>
            Question
            <input
              required
              minLength={3}
              maxLength={120}
              value={draft.question}
              onChange={(e) => setDraft({ ...draft, question: e.target.value })}
              className={FIELD}
            />
          </label>
          <label className={LABEL}>
            Other ways to ask it, one on each line
            <textarea
              rows={3}
              maxLength={2000}
              value={draft.examples}
              onChange={(e) => setDraft({ ...draft, examples: e.target.value })}
              className={FIELD}
            />
            <span className="mt-1 block font-normal text-[var(--text-secondary)]">
              More examples help it understand. You can use any language.
            </span>
          </label>
          <label className={LABEL}>
            Answer
            <textarea
              required
              rows={5}
              maxLength={1500}
              value={draft.answer}
              onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
              className={FIELD}
            />
            <span className="mt-1 block font-normal text-[var(--text-secondary)]">
              Every user can see this, so leave out names and private details.
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={PRIMARY}>
              {busy ? "Saving..." : "Save answer"}
            </button>
            <button type="button" onClick={() => setDraft(null)} className={PLAIN}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div>
        <label className={LABEL}>
          Try it
          <input
            value={test}
            maxLength={300}
            onChange={(e) => setTest(e.target.value)}
            placeholder="Type a question the way a user would"
            className={FIELD}
          />
        </label>
        {reply && (
          <p role="status" className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">
            {sure
              ? `It answers with: ${sure.title}`
              : reply.length && reply[0].score > 0.36
              ? `It isn't sure, so it asks if they mean: ${reply.filter((r) => r.score >= 0.36).slice(0, 3).map((r) => r.topic.title).join(", ")}`
              : "It doesn't know this one. It asks for more details, then sends you a report."}
          </p>
        )}
      </div>

      <details className="group">
        <summary className="flex min-h-11 cursor-pointer items-center text-base font-bold text-[var(--text-primary)]">
          What it knows ({known.length})
        </summary>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            aria-label="Search its answers"
            placeholder="Search its answers"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${FIELD} mt-0 min-w-0 flex-1`}
          />
          <button type="button" onClick={() => setDraft({ question: "", answer: "", examples: "" })} className={PRIMARY}>
            <Plus className="h-4 w-4" /> New answer
          </button>
        </div>
        <ul className="mt-3 max-h-[32rem] divide-y divide-[var(--border-hairline)] overflow-y-auto pr-1">
          {shown.map((item) => (
            <li key={item.key} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div className={`min-w-0 text-sm ${item.enabled ? "" : "opacity-60"}`}>
                <p className="font-bold text-[var(--text-primary)]">
                  {item.title}
                  {!item.enabled ? " (off)" : item.topic && item.own ? " (changed by you)" : item.own ? " (yours)" : ""}
                </p>
                <p className="mt-0.5 line-clamp-3 whitespace-pre-line text-[var(--text-secondary)]">{item.answer}</p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  aria-label={`Edit: ${item.title}`}
                  onClick={() =>
                    setDraft({
                      id: item.own?.id,
                      topic_id: item.topic?.id ?? null,
                      question: item.title,
                      answer: item.answer,
                      examples: item.own?.examples ?? "",
                    })
                  }
                  className={PLAIN}
                >
                  <Pencil className="h-4 w-4" /> Edit
                </button>
                {(!item.own || item.topic) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void call(
                        "POST",
                        {
                          id: item.own?.id,
                          topic_id: item.topic?.id,
                          question: item.title,
                          answer: item.answer,
                          examples: item.own?.examples ?? "",
                          enabled: !item.enabled,
                        },
                        item.enabled ? "It won't use this answer" : "It uses this answer again"
                      )
                    }
                    className={PLAIN}
                  >
                    {item.enabled ? "Turn off" : "Turn on"}
                  </button>
                )}
                {item.own && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void call(
                        "DELETE",
                        { id: item.own?.id },
                        item.topic ? "The original answer is back" : "Answer deleted"
                      )
                    }
                    className={PLAIN}
                  >
                    {item.topic ? "Use the original" : <><Trash2 className="h-4 w-4" /> Delete</>}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        {shown.length === 0 && (
          <p className="py-3 text-sm text-[var(--text-secondary)]">No answer matches your search.</p>
        )}
      </details>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void call("POST", { settings }, "Assistant updated");
        }}
        className="space-y-4 border-t border-[var(--border-hairline)] pt-5"
      >
        <label className={LABEL}>
          Its name
          <input
            required
            maxLength={40}
            value={settings.name}
            onChange={(e) => setSettings({ ...settings, name: e.target.value })}
            className={FIELD}
          />
        </label>
        <label className={LABEL}>
          Welcome message
          <textarea
            required
            rows={3}
            maxLength={400}
            value={settings.welcome}
            onChange={(e) => setSettings({ ...settings, welcome: e.target.value })}
            className={FIELD}
          />
        </label>
        <button type="submit" disabled={busy} className={PRIMARY}>
          Save name and welcome
        </button>
      </form>
    </section>
  );
}
