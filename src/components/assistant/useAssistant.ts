"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useAurelia } from "@/components/providers/AureliaProvider";
import type { Action, Memory, World } from "@/lib/assistant/basics";
import type { Who } from "@/lib/assistant/chatter";
import type { AssistantState, AssistantTurn, Matcher } from "@/lib/assistant/engine";
import type { TaughtAnswer } from "@/lib/assistant/merge";
import { DEFAULT_ASSISTANT } from "@/lib/assistant/settings";
import { getTodayKey } from "@/lib/date";
import { canUseTheme } from "@/lib/plans";
import { THEME_PRESETS } from "@/lib/themes";

/**
 * Two conversations: the main assistant, which does things, and the support assistant,
 * which explains. Both answer on the person's own device, so nobody waits for the
 * internet. Questions about the app are also saved on the server, where the team can
 * read them. What the main assistant does with tasks is not.
 */

export interface AssistantInfo {
  name: string;
  welcome: string;
  taught?: TaughtAnswer[];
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
  /** The support assistant. Undefined until loaded, null when the admin switched it off. */
  info: AssistantInfo | null | undefined;
  /** The first words of the main assistant. */
  hello: string;
  entries: Entry[];
  /** Null before the first message. */
  choices: string[] | null;
  link: { label: string; href: string } | null;
  waiting: number;
  error: string;
  /** How many times a report reached the team. */
  reports: number;
  memory: Memory;
  support: AssistantState;
}
/** A question about the app that the server doesn't have yet. */
interface Letter {
  message: string;
  reply: string;
  entry: number;
}

const EMPTY: Chat = {
  owner: "",
  info: undefined,
  hello: "",
  entries: [],
  choices: null,
  link: null,
  waiting: 0,
  error: "",
  reports: 0,
  memory: {},
  support: { step: "start" },
};

let lastId = 0;

class Conversation {
  chat = EMPTY;
  threadId: string | null = null;
  /** Changes when a new chat begins, so late answers to the old one are dropped. */
  round = 0;
  letters: Letter[] = [];
  /** Messages are answered in the order they were sent, however fast they come. */
  queue: Promise<unknown> = Promise.resolve();
  post: Promise<unknown> = Promise.resolve();
  private listeners = new Set<() => void>();

  change = (next: Partial<Chat>) => {
    this.chat = { ...this.chat, ...next };
    this.listeners.forEach((tell) => tell());
  };
  subscribe = (tell: () => void) => {
    this.listeners.add(tell);
    return () => void this.listeners.delete(tell);
  };
  get = () => this.chat;
  say(role: Entry["role"], body: string, tasks?: number[]): number {
    this.change({ entries: [...this.chat.entries, { id: ++lastId, role, body, tasks }] });
    return lastId;
  }
  begin(next: Partial<Chat>) {
    this.round++;
    this.threadId = null;
    this.letters = [];
    this.change({ ...EMPTY, ...next });
  }

  /** Brings the open letters to the server, oldest first. */
  private async deliver(round: number): Promise<{ error?: string; warning?: string; body?: string }> {
    let last: { warning?: string; body?: string } = {};
    while (this.letters.length && round === this.round) {
      const [letter] = this.letters;
      const failed = "I couldn't reach the team just now. Please try again.";
      try {
        const res = await fetch("/api/support/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ threadId: this.threadId, message: letter.message }),
        });
        const data = (await res.json()) as {
          threadId?: string;
          message?: { body: string };
          choices?: string[];
          link?: Chat["link"];
          state?: AssistantState;
          reported?: boolean;
          warning?: string;
          error?: string;
        };
        if (round !== this.round) return {};
        if (!res.ok || !data.message) return { error: data.error ?? failed };
        this.threadId = data.threadId ?? this.threadId;
        this.letters = this.letters.slice(1);
        last = { warning: data.warning, body: data.message.body };
        // The server knows best, for example when the admin has just taught it more.
        const { body } = data.message;
        const { entries } = this.chat;
        const newest = entries.at(-1)?.id === letter.entry && !this.letters.length;
        if (letter.entry && body !== letter.reply) {
          this.change({
            entries: entries.map((e) => (e.id === letter.entry ? { ...e, body } : e)),
            ...(newest ? { choices: data.choices ?? [], link: data.link ?? null, support: data.state ?? this.chat.support } : {}),
          });
        }
        if (data.reported) this.change({ reports: this.chat.reports + 1 });
      } catch {
        return { error: navigator.onLine ? failed : "You seem to be offline. Please try again." };
      }
    }
    return last;
  }
  send(letter: Letter) {
    this.letters.push(letter);
    const { round } = this;
    const sent = this.post.then(() => this.deliver(round));
    this.post = sent;
    return sent;
  }
}

const chats: Record<Who, Conversation> = { main: new Conversation(), support: new Conversation() };

// --- What it knows -----------------------------------------------------------

type Brain = typeof import("@/lib/assistant/brain");
let brain: Promise<Brain> | null = null;
const getBrain = () =>
  (brain ??= import("@/lib/assistant/brain").catch((error) => {
    // Offline for a moment? Try again with the next message.
    brain = null;
    throw error;
  }));

let matcher: { from: AssistantInfo | null | undefined; made: Matcher } | null = null;
function getMatcher(b: Brain, info: AssistantInfo | null | undefined): Matcher {
  if (!matcher || matcher.from !== info) matcher = { from: info, made: b.learn(info?.taught ?? []) };
  return matcher.made;
}

/** The support assistant's name, greeting and the answers that the admin wrote. */
let asked: { owner: string; at: number; info: Promise<AssistantInfo | null | undefined> } | null = null;
function loadInfo(owner: string) {
  if (asked?.owner === owner && Date.now() - asked.at < 300_000) return asked.info;
  const info = fetch("/api/support?brief=1", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) throw new Error();
      return ((await res.json()) as { assistant: AssistantInfo | null }).assistant;
    })
    .catch(() => {
      asked = null;
      return undefined;
    });
  asked = { owner, at: Date.now(), info };
  return info;
}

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
    name: app.profile.full_name?.trim().split(/\s+/)[0]?.slice(0, 24) || undefined,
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
  /** The person is done, so voice mode ends. */
  bye?: boolean;
  /** It wants to show the voice settings. */
  panel?: "voice";
}

export function useAssistant(who: Who, { onLeave }: { onLeave?: () => void } = {}) {
  const app = useAurelia();
  const router = useRouter();
  const owner = app.profile.id;
  const talk = chats[who];
  const latest = useRef({ app, router, onLeave });
  useEffect(() => {
    latest.current = { app, router, onLeave };
  });

  const now = useSyncExternalStore(talk.subscribe, talk.get, () => EMPTY);
  // Someone else logged in on this device: nothing of the last person's chat may show.
  useEffect(() => {
    if (talk.chat.owner !== owner) talk.begin({ owner });
  }, [owner, talk]);
  const state = now.owner === owner ? now : EMPTY;

  // It learns everything while the person is still reading the greeting.
  useEffect(() => {
    let gone = false;
    void getBrain().catch(() => {});
    void loadInfo(owner).then((info) => {
      if (!gone && info !== undefined && talk.chat.owner === owner) talk.change({ info });
    });
    return () => {
      gone = true;
    };
  }, [owner, talk]);

  const setInfo = useCallback(
    (info: AssistantInfo | null) => {
      asked = { owner, at: Date.now(), info: Promise.resolve(info) };
      if (talk.chat.owner === owner) talk.change({ info });
      else talk.begin({ owner, info });
    },
    [owner, talk]
  );

  // The main assistant opens with how the day stands right now.
  const { loadingData } = app;
  useEffect(() => {
    if (who !== "main" || loadingData || talk.chat.entries.length) return;
    let gone = false;
    void getBrain()
      .then((b) => {
        if (gone || talk.chat.owner !== owner || talk.chat.entries.length) return;
        const first = b.greeting(worldOf(latest.current.app));
        talk.change({ hello: first.reply, choices: [...(first.choices ?? []), "What can you do?"].slice(0, 4), memory: first.memory });
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [who, owner, loadingData, talk]);

  /** A question about the app. The answer is here at once, and the server gets a copy. */
  const support = useCallback(
    async (message: string, turn: AssistantTurn): Promise<Answer> => {
      const settle = (speech: string): Answer => {
        talk.change({ choices: turn.choices, link: turn.link, support: turn.state });
        return { speech, ok: true };
      };
      if (turn.report) {
        if (talk.chat.info === null) {
          const reply = "I can't reach our team from here right now. Please write to them in Support, under Write to us.";
          talk.say("assistant", reply);
          talk.change({ choices: [], link: { label: "Open Support", href: "/support" } });
          return { speech: reply, ok: true };
        }
        // Only what has really arrived is called sent.
        const letter: Letter = { message, reply: turn.reply, entry: 0 };
        const { error, warning, body } = await talk.send(letter);
        if (error) {
          talk.letters = talk.letters.filter((l) => l !== letter);
          talk.change({ error, choices: [] });
          return { speech: error, ok: false };
        }
        const reply = body ?? turn.reply;
        talk.say("assistant", reply);
        if (warning) talk.change({ error: warning });
        return settle(reply);
      }
      const entry = talk.say("assistant", turn.reply);
      if (talk.chat.info !== null) void talk.send({ message, reply: turn.reply, entry });
      return settle(turn.reply);
    },
    [talk]
  );

  const answer = useCallback(
    async (guesses: string[], spoken: boolean): Promise<Answer> => {
      const { round } = talk;
      const b = await getBrain();
      await until(() => !latest.current.app.loadingData, 5000);
      // The admin's own answers count too, but nobody waits long for them.
      if (talk.chat.info === undefined) {
        await Promise.race([loadInfo(owner), new Promise((go) => setTimeout(go, who === "main" ? 150 : 700))]);
      }
      const before = latest.current.app;
      const world = worldOf(before);
      const known = {
        matcher: getMatcher(b, talk.chat.info),
        state: talk.chat.support,
        ctx: {
          appTitle: before.settings.app_title,
          isPro: before.isPro,
          renewsOn: before.profile.stripe_current_period_end
            ? new Date(before.profile.stripe_current_period_end).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })
            : null,
        },
      };
      const { message, thought } = b.understand(guesses, who, talk.chat.memory, world, known);
      // It heard something else first, or the phone wrote a word wrong. The chat shows what it went by.
      const shown = spoken ? b.repair(message, talk.chat.memory.waiting) : message;
      if (shown !== guesses[0]) {
        const { entries } = talk.chat;
        const at = entries.findLastIndex((e) => e.role === "user" && e.body === guesses[0]);
        talk.change({ entries: entries.map((e, i) => (i === at ? { ...e, body: shown } : e)) });
      }
      const bye = b.saysBye(message, talk.chat.memory.waiting);
      if (b.saysAgain(message)) {
        const said = talk.chat.entries.filter((e) => e.role === "assistant").at(-1)?.body ?? talk.chat.hello;
        const reply = said || "I haven't said anything yet.";
        talk.say("assistant", reply);
        return { speech: reply, ok: true };
      }
      if ("support" in thought) {
        // An old "Delete it?" must not be answered by a "yes" about something else.
        talk.change({ memory: { undo: talk.chat.memory.undo } });
        return { ...(await support(message, thought.support)), bye };
      }

      const { turn } = thought;
      const actions = turn.actions ?? [];
      // "Nothing is planned" would be wrong when the tasks just aren't here yet.
      const missing = before.loadingData
        ? "Your tasks are still loading. Please ask me again in a moment."
        : !navigator.onLine && !before.tasks.length && (actions.length || turn.show)
          ? "You seem to be offline, so I can't see your tasks. Please ask me again when you are back online."
          : "";
      if (who === "main" && missing) {
        talk.say("assistant", missing);
        talk.change({ choices: [], link: null });
        return { speech: missing, ok: false };
      }

      const go = (href: string) => {
        latest.current.router.push(href);
        latest.current.onLeave?.();
      };
      const results = await Promise.all(
        actions.map((action) => carryOut(action, before, go).catch(() => false as const))
      );
      if (actions.some((a) => a.do === "focus")) latest.current.onLeave?.();
      if (talk.round !== round) return { speech: "", ok: false };

      const newTasks = results.filter(
        (made, i): made is number => actions[i].do === "add" && typeof made === "number"
      );
      const undo = actions
        .flatMap((action, i) => {
          const result = results[i];
          const back = result === false ? null : b.takeBack(action, world, typeof result === "number" ? result : null);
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
        talk.say("assistant", reply, newTasks);
        talk.change({
          choices: ["Try again"],
          link: null,
          memory: {
            ...b.remember(talk.chat.memory, { reply, actions: undo, memory: {} }, undo, newTasks),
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
      talk.say("assistant", turn.reply, newTasks.length ? newTasks : turn.show);
      talk.change({
        choices: turn.choices ?? [],
        link: turn.link ?? null,
        memory: b.remember(talk.chat.memory, turn, undo, newTasks),
      });
      return { speech: turn.speech ?? turn.reply, ok: true, bye, panel: turn.panel };
    },
    [owner, support, talk, who]
  );

  /** What the person wrote, or everything their browser may have heard. */
  const send = useCallback(
    (said: string | string[]): Promise<Answer> => {
      const guesses = (Array.isArray(said) ? said : [said]).map((text) => text.trim()).filter(Boolean);
      if (!guesses.length) return Promise.resolve({ speech: "", ok: false });
      if (talk.chat.owner !== owner) talk.begin({ owner });
      const { round } = talk;
      talk.say("user", guesses[0]);
      talk.change({ error: "", waiting: talk.chat.waiting + 1 });
      const mine = talk.queue.then(async () => {
        try {
          return await answer(guesses, Array.isArray(said));
        } catch (error) {
          console.error("The assistant could not answer:", error);
          const sorry = navigator.onLine ? "Something went wrong. Please try again." : "You seem to be offline. Please try again.";
          if (talk.round === round) talk.change({ error: sorry, choices: [] });
          return { speech: sorry, ok: false };
        } finally {
          if (talk.round === round) talk.change({ waiting: Math.max(0, talk.chat.waiting - 1) });
        }
      });
      talk.queue = mine;
      return mine;
    },
    [answer, owner, talk]
  );

  const restart = useCallback(() => {
    const { info, hello, reports } = talk.chat;
    talk.begin({ owner, info, hello, reports });
  }, [owner, talk]);

  const name = who === "main" ? app.settings.app_title : (state.info?.name ?? DEFAULT_ASSISTANT.name);
  const welcome = who === "main" ? state.hello : state.info === null ? "" : (state.info?.welcome ?? DEFAULT_ASSISTANT.welcome);
  return { state, name, welcome, send, restart, setInfo };
}
