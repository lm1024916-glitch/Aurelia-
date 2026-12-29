"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, CircleAlert, LifeBuoy, RefreshCw } from "lucide-react";
import { AdminAssistantPanel, type TeachDraft } from "@/components/admin/AdminAssistantPanel";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { categoryLabel, MAX_FORM_MESSAGE, type SupportThread } from "@/lib/support";

interface AdminThread extends SupportThread {
  user: { full_name: string; email: string; plan: string } | null;
}
interface SetupItem {
  id: string;
  done: boolean;
  name: string;
  label: string;
}

const ROLE_LABEL = { user: "User", assistant: "Assistant", team: "You" } as const;

export function AdminSupportPanel() {
  const { pushToast } = useAurelia();
  const [threads, setThreads] = useState<AdminThread[]>([]);
  const [setup, setSetup] = useState<SetupItem[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [teach, setTeach] = useState<TeachDraft | null>(null);
  const clearTeach = useCallback(() => setTeach(null), []);
  const [filter, setFilter] = useState<"open" | "all">("open");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/support", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as {
        ready: boolean;
        threads: AdminThread[];
        setup: SetupItem[];
      };
      setThreads(data.threads);
      setSetup(data.setup);
      setState(data.ready ? "ready" : "failed");
    } catch {
      setState("failed");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const waiting = threads.filter((t) => t.status === "open");
  const shown = (filter === "open" ? waiting : threads)
    .slice()
    // Urgent first, then Pro members, who are promised priority support.
    .sort(
      (a, b) =>
        Number(b.urgent) - Number(a.urgent) ||
        Number(b.user?.plan === "pro") - Number(a.user?.plan === "pro")
    );
  const missing = setup.filter((s) => !s.done);

  return (
    <>
      {missing.length > 0 && (
        <section className="surface-card p-6">
          <h2 className="font-editorial flex items-center gap-2.5 text-2xl text-[var(--text-primary)]">
            <CircleAlert className="h-5 w-5 text-[var(--accent-primary)]" /> Still to set up
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            These parts stay off until you add their settings where Aurelia is hosted
            (Vercel: Environment Variables, Fly.io: Secrets) and redeploy.
          </p>
          <ul className="mt-4 divide-y divide-[var(--border-hairline)]">
            {missing.map((item) => (
              <li key={item.id} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:justify-between sm:gap-4">
                <span className="text-sm font-semibold text-[var(--text-primary)]">{item.label}</span>
                <span className="break-words text-sm text-[var(--text-secondary)]">{item.name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="support" className="surface-card scroll-mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial flex items-center gap-2.5 text-2xl text-[var(--text-primary)]">
              <LifeBuoy className="h-5 w-5 text-[var(--accent-primary)]" /> Support Inbox
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Messages from users and reports from the assistant.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(["open", "all"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`min-h-11 rounded-full px-4 text-sm font-semibold ${
                  filter === f
                    ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {f === "open" ? `Waiting (${waiting.length})` : `All (${threads.length})`}
              </button>
            ))}
            <button
              type="button"
              aria-label="Refresh inbox"
              onClick={() => void load()}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-primary)]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {state === "failed" ? (
            <p className="text-sm text-[var(--danger)]">
              The inbox could not be loaded. If you just updated the app, check that
              the newest database migration has been applied.
            </p>
          ) : state === "loading" ? (
            <p className="text-sm text-[var(--text-secondary)]">Loading messages...</p>
          ) : shown.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">
              {filter === "open" ? "Nobody is waiting for a reply." : "No messages yet."}
            </p>
          ) : (
            shown.map((thread) => (
              <AdminThreadCard key={thread.id} thread={thread} onChanged={load} notify={pushToast} onTeach={setTeach} />
            ))
          )}
        </div>
      </section>

      <AdminAssistantPanel teach={teach} onTeachOpened={clearTeach} />
    </>
  );
}

function AdminThreadCard({
  thread,
  onChanged,
  notify,
  onTeach,
}: {
  thread: AdminThread;
  onChanged: () => Promise<void>;
  notify: (message: string, tone?: "success" | "info" | "error") => void;
  onTeach: (draft: TeachDraft) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (payload: { reply?: string; status?: "resolved" | "open" }) => {
    setBusy(true);
    const res = await fetch("/api/admin/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: thread.id, ...payload }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as {
      error?: string;
      emailing?: boolean;
    } | null;
    setBusy(false);
    if (!res?.ok) {
      notify(data?.error ?? "That did not work. Please try again.", "error");
      return;
    }
    if (payload.reply) {
      setReply("");
      notify(
        data?.emailing
          ? "Reply saved. We're emailing it to them too."
          : "Reply saved. They'll see it on their Support page."
      );
    }
    await onChanged();
  };

  return (
    <div className="rounded-2xl border border-[var(--border-hairline)] p-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
      >
        <span className="min-w-0">
          <span className="block break-words text-[15px] font-bold text-[var(--text-primary)]">
            {thread.urgent && (
              <span className="mr-2 rounded-full bg-[var(--danger)]/15 px-2 py-0.5 text-xs text-[var(--danger)]">
                Urgent
              </span>
            )}
            {thread.subject}
          </span>
          <span className="block break-words text-sm text-[var(--text-secondary)]">
            {thread.user?.full_name || "User"} ({thread.user?.email ?? "deleted"}),{" "}
            {categoryLabel(thread.category)}, {new Date(thread.updated_at).toLocaleString()}
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-3 space-y-4 border-t border-[var(--border-hairline)] pt-4">
          {thread.summary && (
            <div className="rounded-2xl bg-[var(--accent-soft)] p-4 text-sm leading-relaxed text-[var(--text-primary)]">
              <p className="font-bold">Report from the assistant</p>
              <p className="mt-1 whitespace-pre-wrap break-words">{thread.summary}</p>
            </div>
          )}
          <ul className="space-y-3">
            {thread.messages.map((m) => (
              <li key={m.id} className="text-sm leading-relaxed">
                <span className="font-bold text-[var(--text-primary)]">{ROLE_LABEL[m.role]}</span>
                <p className="whitespace-pre-wrap break-words text-[var(--text-secondary)]">{m.body}</p>
              </li>
            ))}
          </ul>
          <label className="block text-sm font-semibold text-[var(--text-primary)]">
            Your reply
            <textarea
              rows={3}
              maxLength={MAX_FORM_MESSAGE}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3 text-[15px] font-normal text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !reply.trim()}
              onClick={() => void send({ reply })}
              className="btn-bloom min-h-11 rounded-2xl bg-[var(--accent-primary)] px-5 text-sm font-semibold text-[var(--accent-primary-ink)] disabled:opacity-60"
            >
              Send reply
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void send({ status: thread.status === "resolved" ? "open" : "resolved" })
              }
              className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-[var(--border-strong)] px-5 text-sm font-semibold text-[var(--text-primary)] disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              {thread.status === "resolved" ? "Open again" : "Mark as solved"}
            </button>
            <button
              type="button"
              onClick={() =>
                onTeach({
                  question: (thread.messages.find((m) => m.role === "user")?.body ?? thread.subject).slice(0, 120),
                  answer: reply || (thread.messages.filter((m) => m.role === "team").at(-1)?.body ?? "").slice(0, 1500),
                })
              }
              className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-[var(--border-strong)] px-5 text-sm font-semibold text-[var(--text-primary)]"
            >
              Teach the assistant
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface AnswerRow {
  occupation: string | null;
  study_focus: string | null;
  heard_from: string | null;
}

/** What people said at sign-up, counted. */
export function SignupAnswers({ users }: { users: AnswerRow[] }) {
  const groups: { title: string; key: keyof AnswerRow }[] = [
    { title: "How they found the app", key: "heard_from" },
    { title: "What they do", key: "occupation" },
    { title: "What they study", key: "study_focus" },
  ];
  return (
    <section className="surface-card p-6">
      <h2 className="font-editorial text-2xl text-[var(--text-primary)]">Sign-up answers</h2>
      <p className="text-sm text-[var(--text-secondary)]">
        New users can answer these when they set up their account.
      </p>
      <div className="mt-5 grid gap-6 md:grid-cols-3">
        {groups.map(({ title, key }) => {
          const counts = new Map<string, number>();
          for (const u of users) {
            const answer = u[key];
            if (answer) counts.set(answer, (counts.get(answer) ?? 0) + 1);
          }
          const rows = [...counts].sort((a, b) => b[1] - a[1]);
          const most = rows[0]?.[1] ?? 1;
          return (
            <div key={key}>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">{title}</h3>
              {rows.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--text-secondary)]">No answers yet.</p>
              ) : (
                <ul className="mt-2 space-y-2.5">
                  {rows.map(([label, count]) => (
                    <li key={label} className="text-sm">
                      <span className="flex justify-between gap-3 text-[var(--text-primary)]">
                        <span>{label}</span>
                        <span className="tabular-time font-bold">{count}</span>
                      </span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <span
                          className="block h-full rounded-full bg-[var(--accent-primary)]"
                          style={{ width: `${(count / most) * 100}%` }}
                        />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
