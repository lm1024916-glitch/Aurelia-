import { timeToMinutes } from "@/lib/date";
import type { TaskRecord } from "@/types/aurelia";

export type NotificationChimeKind = "start" | "complete" | "reminder";

let sharedAudioCtx: AudioContext | null = null;
let sharedMasterGain: GainNode | null = null;

function getNotificationMaster(): { ctx: AudioContext; master: GainNode } | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new AudioCtx();
    sharedMasterGain = sharedAudioCtx.createGain();
    sharedMasterGain.gain.value = 0.55;
    sharedMasterGain.connect(sharedAudioCtx.destination);
  }
  if (!sharedMasterGain) {
    sharedMasterGain = sharedAudioCtx.createGain();
    sharedMasterGain.gain.value = 0.55;
    sharedMasterGain.connect(sharedAudioCtx.destination);
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => null);
  }
  return { ctx: sharedAudioCtx, master: sharedMasterGain };
}

function triggerTone(
  ctx: AudioContext,
  master: GainNode,
  hz: number,
  offsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = "sine"
) {
  const start = ctx.currentTime + offsetSec;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, start);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 3400;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(peakGain, start + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(filter);
  filter.connect(env);
  env.connect(master);

  osc.start(start);
  osc.stop(start + durationSec + 0.04);
  osc.onended = () => {
    try {
      osc.disconnect();
      filter.disconnect();
      env.disconnect();
    } catch {
      // Ignore cleanup failures
    }
  };
}

/**
 * Plays a pleasant non-jarring Web Audio notification chime when a task starts,
 * completes, or hits a scheduled time block.
 */
export function playNotificationChime(kind: NotificationChimeKind): boolean {
  const audio = getNotificationMaster();
  if (!audio) return false;

  try {
    const { ctx, master } = audio;

    if (kind === "start") {
      // Crisp ascending interval (E5 -> B5) signaling focus start
      triggerTone(ctx, master, 659.25, 0.0, 0.34, 0.34, "sine");
      triggerTone(ctx, master, 987.77, 0.11, 0.52, 0.36, "triangle");
      return true;
    }

    if (kind === "complete") {
      // Satisfying warm C-major triad shimmer (C5 -> E5 -> G5 -> C6)
      triggerTone(ctx, master, 523.25, 0.0, 0.28, 0.3, "sine");
      triggerTone(ctx, master, 659.25, 0.08, 0.32, 0.3, "sine");
      triggerTone(ctx, master, 783.99, 0.16, 0.4, 0.32, "triangle");
      triggerTone(ctx, master, 1046.5, 0.24, 0.65, 0.36, "sine");
      return true;
    }

    // Gentle double chime for scheduled start/end reminders (G5 -> D6)
    triggerTone(ctx, master, 783.99, 0.0, 0.36, 0.3, "sine");
    triggerTone(ctx, master, 1174.66, 0.14, 0.55, 0.34, "sine");
    return true;
  } catch {
    return false;
  }
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "granted") {
    return "granted";
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * Displays a native OS / PWA Notification when browser permission is granted.
 * Uses ServiceWorkerRegistration.showNotification first so Android PWAs work too.
 */
export async function sendBrowserNotification(
  title: string,
  body: string,
  tag?: string
): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return false;
  }

  const options: NotificationOptions = {
    body,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag,
  };

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, options);
        return true;
      }
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

export interface ScheduledTaskAlert {
  dedupeKey: string;
  phase: "reminder" | "start" | "end";
  leadMinutes: number;
  task: TaskRecord;
}

/**
 * Returns today's active tasks whose reminder window, start_time, or end_time
 * falls within the current 2-minute trigger window [targetMins, targetMins + 1].
 */
export function findDueTaskNotifications(
  tasks: TaskRecord[],
  todayKey: string,
  nowMinutes: number
): ScheduledTaskAlert[] {
  const alerts: ScheduledTaskAlert[] = [];

  for (const task of tasks) {
    if (
      task.scheduled_date !== todayKey ||
      task.status === "completed" ||
      task.status === "archived"
    ) {
      continue;
    }

    const startMins = timeToMinutes(task.start_time);
    const leadMins =
      task.reminder_minutes_before === undefined
        ? 0
        : task.reminder_minutes_before;

    if (startMins !== null && task.status === "scheduled") {
      if (leadMins !== null) {
        const clampedLead = Math.max(0, Math.min(120, Math.round(leadMins)));
        const remindAtMins = Math.max(0, startMins - clampedLead);
        if (nowMinutes >= remindAtMins && nowMinutes <= remindAtMins + 1) {
          alerts.push({
            dedupeKey: `remind:${task.id}:${todayKey}:${task.start_time}:${clampedLead}`,
            phase: "reminder",
            leadMinutes: clampedLead,
            task,
          });
        }
      }

      if (
        (leadMins === null || leadMins > 0) &&
        nowMinutes >= startMins &&
        nowMinutes <= startMins + 1
      ) {
        alerts.push({
          dedupeKey: `start:${task.id}:${todayKey}:${task.start_time}`,
          phase: "start",
          leadMinutes: 0,
          task,
        });
      }
    }

    const endMins = timeToMinutes(task.end_time);
    if (
      endMins !== null &&
      (task.status === "in_progress" || task.status === "scheduled") &&
      nowMinutes >= endMins &&
      nowMinutes <= endMins + 1
    ) {
      alerts.push({
        dedupeKey: `end:${task.id}:${todayKey}:${task.end_time}`,
        phase: "end",
        leadMinutes: 0,
        task,
      });
    }
  }

  return alerts;
}
