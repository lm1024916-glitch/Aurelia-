"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useAurelia } from "@/components/providers/AureliaProvider";
import {
  readCommand,
  remember,
  smallTalk,
  takeBack,
  type Action,
  type Memory,
  type World,
} from "@/lib/assistant/commands";
import { DEFAULT_ASSISTANT, START_CHOICES } from "@/lib/assistant/settings";
import { getTodayKey } from "@/lib/date";
import { canUseTheme } from "@/lib/plans";
import { THEME_PRESETS } from "@/lib/themes";

/**
 * One conversation, shared by the Support page and the assistant's window. What the
 * person asks for with their own tasks is done here, on their device. Everything else
 * goes to the support assistant on the server.
 */

export interface AssistantInfo {
  name: string;
  welcome: string;
}
interface Entry {
  id: number;
  role: "user" | "assistant";
  body: string;
  /** Tasks shown under the message. */
  tasks?: number[];
}
interface Chat {
  owner: string;
  /** Undefined until it is loaded, null when the admin switched the assistant off. */
  info: AssistantInfo | null | undefined;
  entries: Entry[];
  /** Null before the first message. */
  choices: string[] | null;
  link: { label: string; href: string } | null;
  waiting: number;
  error: string;
  threadId: string | null;
  /** The support assistant asked for details, so the next message is meant for it. */
  asking: boolean;
  /** How many times a report reached the team. */
  reports: number;
  memory: Memory;
}

const EMPTY: Chat = {
  owner: "",
  info: undefined,
  entries: [],
  choices: null,
  link: null,
  waiting: 0,
  error: "",
  threadId: null,
  asking: false,
  reports: 0,
  memory: {},
};
export const NEED_HELP = "I need help";

let chat = EMPTY;
let lastId = 0;
/** Messages are answered in the order they were sent, however fast they come. */
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();
const change = (next: Partial<Chat>) => {
  chat = { ...chat, ...next };
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
const say = (role: Entry["role"], body: string, tasks?: number[]) =>
  change({ entries: [...chat.entries, { id: ++lastId, role, body, tasks }] });

async function until(ready: () => boolean, most: number) {
  for (const end = Date.now() + most; !ready() && Date.now() < end; ) {
    await new Promise((go) => setTimeout(go, 16));
  }
}

type App = ReturnType<typeof useAurelia>;

function worldOf(app: App): World {
  const today = getTodayKey();
  const now = new Date();
  return {
    today,
    now: now.getHours() * 60 + now.getMinutes(),
    timeFormat: app.profile.time_format,
    tasks: app.tasks,
    habits: app.habits,
    habitsDone: new Set(
      app.habitLogs.filter((l) => l.log_date === today && l.completed).map((l) => l.habit_id)
    ),
    checkin: app.dailyCheckins.find((c) => c.checkin_date === today) ?? null,
    goalsOn: app.settings.feature_goals_habits,
    remindersOn: app.profile.notifications_enabled,
    themes: THEME_PRESETS.map((t) => ({
      id: t.id,
      name: t.name,
      allowed: canUseTheme(t.id, app.profile, app.settings, app.isSuperAdmin).allowed,
    })),
    theme: app.theme,
  };
}

/** Does one thing. Gives back the number of what it made, true, or false if it failed. */
async function carryOut(action: Action, app: App, go: (href: string) => void): Promise<number | boolean> {
  switch (action.do) {
    case "add":
      return (await app.createTask(action.task, true))?.id ?? false;
    case "change":
      return Boolean(await app.updateTask(action.id, action.patch, true));
    case "delete":
      return app.deleteTask(action.id, true);
    case "add-habit":
      return (await app.createHabit({ title: action.title, target_per_week: action.perWeek }))?.id ?? false;
    case "tick-habit": {
      const habit = app.habits.find((h) => h.id === action.id);
      return habit ? app.toggleHabitDate(habit) : false;
    }
    case "delete-habit":
      return app.deleteHabit(action.id);
    case "add-goal":
      return (
        (
          await app.createGoal({
            title: action.title,
            target_date: action.date,
            target_year: Number((action.date ?? getTodayKey()).slice(0, 4)),
          })
        )?.id ?? false
      );
    case "delete-goal":
      return app.deleteGoal(action.id);
    case "checkin":
      return Boolean(await app.upsertDailyCheckin(action.patch, null));
    case "theme":
      return app.setTheme(action.id);
    case "open":
      go(action.href);
      return true;
    case "focus":
      app.openFocusStudio(null);
      return true;
  }
}

export interface Answer {
  /** What to read aloud. */
  speech: string;
  ok: boolean;
}

export function useAssistant({ onLeave }: { onLeave?: () => void } = {}) {
  const app = useAurelia();
  const router = useRouter();
  const owner = app.profile.id;
  const latest = useRef({ app, router, onLeave });
  useEffect(() => {
    latest.current = { app, router, onLeave };
  });

  const now = useSyncExternalStore(subscribe, () => chat, () => EMPTY);
  // Someone else logged in on this device: nothing of the last person's chat may show.
  useEffect(() => {
    if (chat.owner !== owner) change({ ...EMPTY, owner });
  }, [owner]);
  const state = now.owner === owner ? now : EMPTY;

  const setInfo = useCallback(
    (info: AssistantInfo | null) => change(chat.owner === owner ? { info } : { ...EMPTY, owner, info }),
    [owner]
  );

  const support = useCallback(async (message: string): Promise<Answer> => {
    const failed = (error: string): Answer => {
      change({ error, choices: [] });
      return { speech: error, ok: false };
    };
    try {
      const res = await fetch("/api/support/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId: chat.threadId, message }),
      });
      const data = (await res.json()) as {
        threadId?: string;
        message?: { body: string };
        choices?: string[];
        link?: { label: string; href: string } | null;
        asking?: boolean;
        reported?: boolean;
        warning?: string;
        error?: string;
      };
      if (data.threadId) change({ threadId: data.threadId });
      if (!res.ok || !data.message) {
        return failed(data.error ?? "The assistant could not answer. Please try again.");
      }
      say("assistant", data.message.body);
      change({
        choices: data.choices ?? [],
        link: data.link ?? null,
        asking: Boolean(data.asking),
        reports: chat.reports + (data.reported ? 1 : 0),
        error: data.warning ?? "",
      });
      return { speech: data.message.body, ok: true };
    } catch {
      return failed("You seem to be offline. Please try again.");
    }
  }, []);

  const answer = useCallback(
    async (message: string): Promise<Answer> => {
      const who = chat.owner;
      await until(() => !latest.current.app.loadingData, 5000);
      const before = latest.current.app;
      const world = worldOf(before);
      const turn = readCommand(message, chat.memory, world, chat.asking);
      // "Nothing is planned" would be wrong when the tasks just aren't here yet.
      const missing = before.loadingData
        ? "Your tasks are still loading. Please ask me again in a moment."
        : !navigator.onLine && !before.tasks.length
          ? "You seem to be offline, so I can't see your tasks. Please ask me again when you are back online."
          : "";
      if (turn && missing) {
        say("assistant", missing);
        change({ choices: [], link: null });
        return { speech: missing, ok: false };
      }

      if (!turn) {
        // An old "Delete it?" must not be answered by a "yes" about something else.
        change({ memory: { undo: chat.memory.undo } });
        const local =
          message === NEED_HELP && !chat.threadId
            ? { reply: "What is it about?", choices: START_CHOICES }
            : chat.threadId
              ? null
              : { reply: smallTalk(message), choices: chat.choices ?? null };
        if (!local?.reply) return support(message);
        say("assistant", local.reply);
        change({ choices: local.choices, link: null });
        return { speech: local.reply, ok: true };
      }

      const actions = turn.actions ?? [];
      const go = (href: string) => {
        latest.current.router.push(href);
        latest.current.onLeave?.();
      };
      const results = await Promise.all(
        actions.map((action) => carryOut(action, before, go).catch(() => false as const))
      );
      if (actions.some((a) => a.do === "focus")) latest.current.onLeave?.();
      if (chat.owner !== who) return { speech: "", ok: false };

      const newTasks = results.filter(
        (made, i): made is number => actions[i].do === "add" && typeof made === "number"
      );
      const undo = actions
        .flatMap((action, i) => {
          const result = results[i];
          const back = result === false ? null : takeBack(action, world, typeof result === "number" ? result : null);
          return back ? [back] : [];
        })
        .reverse();
      const lost = actions.filter((_, i) => results[i] === false);
      if (lost.length) {
        const all = lost.length === actions.length;
        const reply = all
          ? navigator.onLine
            ? "That was not saved. Please try again."
            : "You seem to be offline, so that was not saved. Please try again when you are back online."
          : `${actions.length - lost.length} of ${actions.length} were saved. The rest were not. Shall I try them again?`;
        say("assistant", reply, newTasks);
        change({
          choices: ["Try again"],
          link: null,
          memory: {
            ...remember(chat.memory, { reply, actions: undo, memory: {} }, undo, newTasks),
            waiting: { for: "yes", actions: lost, reply: "Done! It is saved now.", no: "Okay, I left it." },
          },
        });
        return { speech: reply, ok: false };
      }

      // The next message must see what this one changed.
      if (actions.some((a) => a.do !== "open" && a.do !== "focus")) {
        await until(() => {
          const { app: after } = latest.current;
          return (
            newTasks.every((id) => after.tasks.some((t) => t.id === id)) &&
            (after.tasks !== before.tasks ||
              after.habits !== before.habits ||
              after.habitLogs !== before.habitLogs ||
              after.goals !== before.goals ||
              after.dailyCheckins !== before.dailyCheckins ||
              after.theme !== before.theme)
          );
        }, 1000);
      }
      say("assistant", turn.reply, newTasks.length ? newTasks : turn.show);
      change({
        choices: turn.choices ?? [],
        link: turn.link ?? null,
        memory: remember(chat.memory, turn, undo, newTasks),
      });
      return { speech: turn.speech ?? turn.reply, ok: true };
    },
    [support]
  );

  const send = useCallback(
    (text: string): Promise<Answer> => {
      const message = text.trim();
      if (!message) return Promise.resolve({ speech: "", ok: false });
      if (chat.owner !== owner) change({ ...EMPTY, owner });
      say("user", message);
      change({ error: "", waiting: chat.waiting + 1 });
      const mine = queue.then(async () => {
        try {
          return await answer(message);
        } catch (error) {
          console.error("The assistant could not answer:", error);
          const sorry = "Something went wrong. Please try again.";
          change({ error: sorry, choices: [] });
          return { speech: sorry, ok: false };
        } finally {
          change({ waiting: Math.max(0, chat.waiting - 1) });
        }
      });
      queue = mine;
      return mine;
    },
    [answer, owner]
  );

  const restart = useCallback(
    () => change({ ...EMPTY, owner, info: chat.info, reports: chat.reports, waiting: chat.waiting }),
    [owner]
  );

  return { state, send, restart, setInfo };
}

/** Name and greeting for the window. Offline it uses the ones that came with the app. */
export async function loadInfo(): Promise<AssistantInfo | null> {
  try {
    const res = await fetch("/api/support?brief=1", { cache: "no-store" });
    if (!res.ok) throw new Error();
    return ((await res.json()) as { assistant: AssistantInfo | null }).assistant;
  } catch {
    return { name: DEFAULT_ASSISTANT.name, welcome: DEFAULT_ASSISTANT.welcome };
  }
}
