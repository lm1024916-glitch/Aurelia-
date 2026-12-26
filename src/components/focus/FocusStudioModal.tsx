"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Headphones,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trees,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { LivingScene } from "@/components/scenery/LivingScene";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { ForestTreeArtwork } from "@/components/forest/ForestTreeArtwork";
import { getDurationMinutes } from "@/lib/date";
import {
  DEFAULT_SOUNDSCAPE_VOLUME,
  SOUNDSCAPE_OPTIONS,
  soundscapeEngine,
  type SoundscapeMode,
} from "@/lib/soundscape";

const PRESET_MINUTES = [15, 25, 50, 90];
const MIN_FOCUS_MINUTES = 1;
const MAX_FOCUS_MINUTES = 240;

function clampDurationMinutes(mins: number): number {
  if (!Number.isFinite(mins)) return 25;
  return Math.min(
    MAX_FOCUS_MINUTES,
    Math.max(MIN_FOCUS_MINUTES, Math.round(mins))
  );
}

export function FocusStudioModal() {
  const {
    focusStudioOpen,
    focusStudioTask,
    closeFocusStudio,
    tasks,
    forest,
    updateTask,
    toggleTaskCompleted,
    notifyTaskEvent,
  } = useAurelia();

  // Keep task reference fresh from reactive provider state
  const liveTask = useMemo(() => {
    if (!focusStudioTask) return null;
    return tasks.find((t) => t.id === focusStudioTask.id) ?? focusStudioTask;
  }, [focusStudioTask, tasks]);

  const initialDurationMins = useMemo(() => {
    const mins = liveTask
      ? getDurationMinutes(liveTask.start_time, liveTask.end_time)
      : null;
    if (mins && mins >= 10 && mins <= 180) return mins;
    return 25;
  }, [liveTask]);

  const [durationMinutes, setDurationMinutes] = useState(25);
  const [customMinutes, setCustomMinutes] = useState("25");
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [timerCompleted, setTimerCompleted] = useState(false);
  const [soundMode, setSoundMode] = useState<SoundscapeMode>("silent");
  const [volume, setVolume] = useState(DEFAULT_SOUNDSCAPE_VOLUME);
  const [lastNonZeroVolume, setLastNonZeroVolume] = useState(
    DEFAULT_SOUNDSCAPE_VOLUME
  );

  useEffect(() => {
    if (!focusStudioOpen) {
      setRunning(false);
      setTimerCompleted(false);
      soundscapeEngine.stop();
      setSoundMode("silent");
      return;
    }
    const clampedInitial = clampDurationMinutes(initialDurationMins);
    setDurationMinutes(clampedInitial);
    setCustomMinutes(String(clampedInitial));
    setSecondsLeft(clampedInitial * 60);
    setRunning(false);
    setTimerCompleted(false);
  }, [focusStudioOpen, initialDurationMins]);

  useEffect(() => {
    if (!focusStudioOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeFocusStudio();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusStudioOpen, closeFocusStudio]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setRunning(false);
          setTimerCompleted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!timerCompleted) return;
    setTimerCompleted(false);
    notifyTaskEvent({
      kind: "complete",
      title: "Focus Block Complete",
      message: liveTask
        ? `${liveTask.title} — timer finished`
        : "Time to breathe & celebrate!",
      tag: liveTask ? `focus-done-${liveTask.id}` : "focus-done",
      ...(liveTask && liveTask.status !== "completed"
        ? {
            actionLabel: "Mark Done",
            onAction: () => {
              void toggleTaskCompleted(liveTask);
            },
          }
        : {}),
    });
  }, [liveTask, notifyTaskEvent, timerCompleted, toggleTaskCompleted]);

  useEffect(() => {
    return () => {
      soundscapeEngine.stop();
    };
  }, []);

  const totalSeconds = Math.max(60, durationMinutes * 60);
  const progress = Math.min(
    1,
    Math.max(0, (totalSeconds - secondsLeft) / totalSeconds)
  );
  const minsDisplay = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secsDisplay = String(secondsLeft % 60).padStart(2, "0");

  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const handleTogglePlay = async () => {
    const next = !running;
    setRunning(next);
    if (next) {
      if (liveTask && liveTask.status === "scheduled") {
        await updateTask(liveTask.id, { status: "in_progress" });
      } else {
        notifyTaskEvent({
          kind: "start",
          title: "Focus Session Started",
          message: liveTask ? liveTask.title : `${durationMinutes}m Deep Focus`,
          tag: liveTask ? `focus-start-${liveTask.id}` : "focus-start",
        });
      }
    }
  };

  const handleSelectDuration = (mins: number) => {
    const clamped = clampDurationMinutes(mins);
    setRunning(false);
    setTimerCompleted(false);
    setDurationMinutes(clamped);
    setCustomMinutes(String(clamped));
    setSecondsLeft(clamped * 60);
  };

  const handleAdjustMinutes = (delta: number) => {
    if (running || (!timerCompleted && secondsLeft < totalSeconds)) {
      const nextSeconds = Math.max(
        MIN_FOCUS_MINUTES * 60,
        Math.min(MAX_FOCUS_MINUTES * 60, secondsLeft + delta * 60)
      );
      const nextDuration = clampDurationMinutes(
        Math.max(durationMinutes + delta, Math.ceil(nextSeconds / 60))
      );
      setDurationMinutes(nextDuration);
      setCustomMinutes(String(nextDuration));
      setSecondsLeft(nextSeconds);
      return;
    }
    handleSelectDuration(durationMinutes + delta);
  };

  const handleApplyCustomMinutes = () => {
    const parsed = Number.parseInt(customMinutes, 10);
    if (!Number.isFinite(parsed)) {
      setCustomMinutes(String(durationMinutes));
      return;
    }
    handleSelectDuration(parsed);
  };

  const handleSelectSound = (mode: SoundscapeMode) => {
    setSoundMode(mode);
    soundscapeEngine.start(mode, volume);
  };

  const handleVolumeChange = (nextVol: number) => {
    const clamped = Math.min(1, Math.max(0, nextVol));
    setVolume(clamped);
    if (clamped > 0) {
      setLastNonZeroVolume(clamped);
    }
    soundscapeEngine.setVolume(clamped);
  };

  const handleToggleMute = () => {
    if (volume > 0) {
      handleVolumeChange(0);
    } else {
      handleVolumeChange(
        lastNonZeroVolume > 0 ? lastNonZeroVolume : DEFAULT_SOUNDSCAPE_VOLUME
      );
    }
  };

  const handleToggleChecklistItem = async (itemId: string) => {
    if (!liveTask) return;
    const nextChecklist = liveTask.checklist.map((item) =>
      item.id === itemId ? { ...item, done: !item.done } : item
    );
    await updateTask(liveTask.id, { checklist: nextChecklist });
  };

  const handleCompleteTask = async () => {
    if (liveTask && liveTask.status !== "completed") {
      await toggleTaskCompleted(liveTask);
    }
    setRunning(false);
    soundscapeEngine.stop();
    closeFocusStudio();
  };

  return (
    <AnimatePresence>
      {focusStudioOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1c1030]/65 p-3 sm:p-4"
          onClick={closeFocusStudio}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="surface-card relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto p-6 sm:p-8"
          >
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary)]">
                  <Headphones className="h-3.5 w-3.5" /> Focus Studio
                </span>
                <h2 className="font-editorial mt-2 text-3xl text-[var(--text-primary)] sm:text-4xl">
                  {liveTask ? liveTask.title : "One thing at a time"}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {liveTask
                    ? `${liveTask.category} · ${
                        liveTask.priority.charAt(0).toUpperCase() +
                        liveTask.priority.slice(1)
                      } priority`
                    : "Single-task sanctuary with live soundscapes & Forest growth"}
                </p>
              </div>

              <button
                type="button"
                onClick={closeFocusStudio}
                aria-label="Exit Focus Studio"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative mt-6 grid grid-cols-1 gap-6 md:grid-cols-12">
              {/* Orbital Timer Column */}
              <div className="relative isolate flex flex-col items-center justify-center overflow-hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 md:col-span-6">
                {/* The sun climbs as the session runs */}
                <div className="absolute inset-x-0 top-0 -z-10 h-[280px]">
                  <LivingScene
                    simple
                    height="10rem"
                    orbX={775}
                    rise={1 - secondsLeft / Math.max(1, durationMinutes * 60)}
                    bloom={0.4 + 0.6 * (1 - secondsLeft / Math.max(1, durationMinutes * 60))}
                  />
                </div>
                <div className="relative flex h-56 w-56 items-center justify-center rounded-full bg-[var(--bg-surface)]">
                  <svg className="h-56 w-56 -rotate-90" viewBox="0 0 220 220">
                    <circle
                      cx="110"
                      cy="110"
                      r={radius}
                      fill="none"
                      stroke="var(--border-hairline)"
                      strokeWidth="8"
                    />
                    <motion.circle
                      cx="110"
                      cy="110"
                      r={radius}
                      fill="none"
                      stroke="var(--accent-primary)"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      animate={{ strokeDashoffset: dashOffset }}
                      transition={{ duration: 0.4 }}
                    />
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="tabular-time font-editorial text-[44px] leading-none tracking-tight text-[var(--text-primary)] sm:text-5xl">
                      {minsDisplay}:{secsDisplay}
                    </span>
                    <span className="mt-1 text-xs font-medium text-[var(--text-muted)]">
                      {running ? "In Flow" : "Ready"}
                    </span>
                  </div>
                </div>

                {/* Timer Controls */}
                <div className="mt-14 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleTogglePlay()}
                    className="btn-bloom inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--accent-primary-ink)]"
                  >
                    {running ? (
                      <>
                        <Pause className="h-4 w-4" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" /> Start Session
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectDuration(durationMinutes)}
                    aria-label="Reset timer"
                    className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>

                {/* Preset Durations */}
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  {PRESET_MINUTES.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleSelectDuration(mins)}
                      className={`tabular-time rounded-full px-3 py-1 text-xs font-medium transition ${
                        durationMinutes === mins
                          ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>

                {/* Custom Duration Adjustment */}
                <div className="mt-4 w-full max-w-[290px] space-y-2.5 border-t border-[var(--border-hairline)] pt-3.5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleApplyCustomMinutes();
                    }}
                    className="flex items-center justify-between gap-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleAdjustMinutes(-5)}
                      disabled={secondsLeft <= MIN_FOCUS_MINUTES * 60 && durationMinutes <= MIN_FOCUS_MINUTES}
                      aria-label="Decrease timer by 5 minutes"
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-40"
                    >
                      <Minus className="h-3 w-3" />
                      5m
                    </button>

                    <div className="flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={MIN_FOCUS_MINUTES}
                        max={MAX_FOCUS_MINUTES}
                        aria-label="Custom timer minutes"
                        value={customMinutes}
                        onChange={(e) => setCustomMinutes(e.target.value)}
                        onBlur={handleApplyCustomMinutes}
                        className="tabular-time w-12 bg-transparent text-center text-xs font-semibold text-[var(--text-primary)] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                      <span className="text-xs text-[var(--text-muted)]">
                        min
                      </span>
                      <button
                        type="submit"
                        aria-label="Set custom duration"
                        className="ml-0.5 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-primary)]"
                      >
                        Set
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAdjustMinutes(5)}
                      disabled={durationMinutes >= MAX_FOCUS_MINUTES}
                      aria-label="Increase timer by 5 minutes"
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-40"
                    >
                      <Plus className="h-3 w-3" />
                      5m
                    </button>
                  </form>

                  <div className="space-y-1">
                    <input
                      type="range"
                      min={MIN_FOCUS_MINUTES}
                      max={MAX_FOCUS_MINUTES}
                      step={1}
                      value={durationMinutes}
                      aria-label="Adjust focus timer duration in minutes"
                      onChange={(e) => handleSelectDuration(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--bg-subtle)] accent-[var(--accent-primary)]"
                    />
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>{MIN_FOCUS_MINUTES}m</span>
                      <span className="tabular-time font-medium text-[var(--text-secondary)]">
                        Custom: {durationMinutes} min
                      </span>
                      <span>{MAX_FOCUS_MINUTES}m</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Soundscapes, Checklist & Forest Sanctuary */}
              <div className="flex flex-col justify-between gap-4 md:col-span-6">
                {/* Ambient Soundscapes */}
                <div className="space-y-3 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                      <Headphones className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      Ambient Soundscape
                    </span>
                    {soundMode !== "silent" && volume > 0 && (
                      <div className="flex h-3.5 items-end gap-0.5">
                        {[0, 0.2, 0.4, 0.15].map((delay, i) => (
                          <span
                            key={i}
                            style={{ animationDelay: `${delay}s` }}
                            className="animate-soundbar h-full w-1 rounded-full bg-[var(--accent-secondary)]"
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {SOUNDSCAPE_OPTIONS.map((opt) => {
                      const active = soundMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectSound(opt.id)}
                          className={`rounded-xl border px-2.5 py-2 text-left transition ${
                            active
                              ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]"
                              : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <p className="text-xs font-semibold">{opt.label}</p>
                          <p className="truncate text-[11px] text-[var(--text-muted)]">
                            {opt.tagline}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2.5 pt-1 text-xs text-[var(--text-muted)]">
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={volume === 0 ? "Unmute soundscape" : "Mute soundscape"}
                      className="rounded-lg p-1 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                    >
                      {volume === 0 ? (
                        <VolumeX className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                      )}
                    </button>
                    <input
                      type="range"
                      aria-label="Ambient soundscape volume"
                      min={0}
                      max={1}
                      step={0.05}
                      value={volume}
                      onChange={(e) =>
                        handleVolumeChange(Number.parseFloat(e.target.value))
                      }
                      className="w-full accent-[var(--accent-primary)]"
                    />
                    <span className="tabular-time w-9 shrink-0 text-right text-xs font-semibold text-[var(--text-secondary)]">
                      {Math.round(volume * 100)}%
                    </span>
                  </div>
                </div>

                {/* Live Subtasks or Forest Growth Preview */}
                {liveTask && liveTask.checklist.length > 0 ? (
                  <div className="space-y-2 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4">
                    <p className="text-xs font-semibold text-[var(--text-secondary)]">
                      Block Checklist
                    </p>
                    <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                      {liveTask.checklist.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void handleToggleChecklistItem(item.id)}
                          className="flex w-full items-center gap-2.5 rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-left text-xs"
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              item.done
                                ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-[var(--accent-secondary-ink)]"
                                : "border-[var(--border-strong)]"
                            }`}
                          >
                            {item.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                          </span>
                          <span
                            className={
                              item.done
                                ? "text-[var(--text-muted)] line-through"
                                : "text-[var(--text-primary)]"
                            }
                          >
                            {item.text}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4">
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-secondary)]">
                        <Trees className="h-3.5 w-3.5" /> Today&apos;s Forest
                      </p>
                      <p className="font-editorial mt-0.5 text-2xl text-[var(--text-primary)]">
                        {forest.stageLabel}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {forest.nextStageHint}
                      </p>
                    </div>
                    <ForestTreeArtwork
                      stage={forest.todaySummary.stage}
                      species={forest.todaySummary.species}
                      size={72}
                    />
                  </div>
                )}

                {liveTask && (
                  <button
                    type="button"
                    onClick={() => void handleCompleteTask()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-secondary)] px-4 py-3 text-xs font-semibold text-[var(--accent-secondary-ink)] shadow-sm transition hover:opacity-95"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {liveTask.status === "completed"
                      ? "Block Completed · Close Studio"
                      : "Complete Block & Nourish Forest"}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
