"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trees,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { ForestTreeArtwork } from "@/components/forest/ForestTreeArtwork";
import { getDurationMinutes } from "@/lib/date";
import {
  DEFAULT_SOUNDSCAPE_VOLUME,
  RAIN_YOUTUBE_URL,
  RAIN_YOUTUBE_VIDEO_ID,
  SOUNDSCAPE_OPTIONS,
  soundscapeEngine,
  type SoundscapeMode,
} from "@/lib/soundscape";

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  setVolume: (vol: number) => void;
  mute: () => void;
  unMute: () => void;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    el: HTMLElement,
    opts: {
      width?: string | number;
      height?: string | number;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (ev: { target: YTPlayerInstance }) => void;
        onStateChange?: (ev: { data: number; target: YTPlayerInstance }) => void;
        onError?: () => void;
      };
    }
  ) => YTPlayerInstance;
}

let ytApiPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeApi(): Promise<YTGlobal> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("SSR"));
  }
  const win = window as unknown as {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  };
  if (win.YT?.Player) {
    return Promise.resolve(win.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal>((resolve, reject) => {
    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (win.YT?.Player) {
        resolve(win.YT);
      } else {
        reject(new Error("YouTube Player API unavailable"));
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error("Failed to load YouTube Player API"));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

const PRESET_MINUTES = [15, 25, 50, 90];

export function FocusStudioModal() {
  const {
    focusStudioOpen,
    focusStudioTask,
    closeFocusStudio,
    tasks,
    forest,
    updateTask,
    toggleTaskCompleted,
    pushToast,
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
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [soundMode, setSoundMode] = useState<SoundscapeMode>("silent");
  const [volume, setVolume] = useState(DEFAULT_SOUNDSCAPE_VOLUME);
  const [lastNonZeroVolume, setLastNonZeroVolume] = useState(
    DEFAULT_SOUNDSCAPE_VOLUME
  );
  const [ytStatus, setYtStatus] = useState<
    "loading" | "playing" | "paused" | "error"
  >("loading");
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const volumeRef = useRef(volume);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    if (!focusStudioOpen) {
      setRunning(false);
      soundscapeEngine.stop();
      setSoundMode("silent");
      return;
    }
    void loadYouTubeIframeApi().catch(() => null);
    setDurationMinutes(initialDurationMins);
    setSecondsLeft(initialDurationMins * 60);
    setRunning(false);
  }, [focusStudioOpen, initialDurationMins]);

  // Mount & manage YouTube rain song player only when Rain mode is active
  useEffect(() => {
    const active = focusStudioOpen && soundMode === "rain";
    if (!active) {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.stopVideo();
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore teardown error
        }
        ytPlayerRef.current = null;
      }
      if (ytHostRef.current) {
        ytHostRef.current.innerHTML = "";
      }
      return;
    }

    let cancelled = false;
    setYtStatus("loading");

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !ytHostRef.current) return;
        ytHostRef.current.innerHTML = "";
        const mountEl = document.createElement("div");
        ytHostRef.current.appendChild(mountEl);

        const player = new YT.Player(mountEl, {
          width: 80,
          height: 48,
          videoId: RAIN_YOUTUBE_VIDEO_ID,
          playerVars: {
            autoplay: 1,
            controls: 1,
            loop: 1,
            playlist: RAIN_YOUTUBE_VIDEO_ID,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              const volPct = Math.round(volumeRef.current * 100);
              ev.target.setVolume(volPct);
              if (volPct === 0) ev.target.mute();
              else ev.target.unMute();
              ev.target.playVideo();
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              if (ev.data === 1) {
                setYtStatus("playing");
              } else if (ev.data === 0) {
                ev.target.playVideo();
              } else if (ev.data === 2 || ev.data === 5) {
                setYtStatus("paused");
              }
            },
            onError: () => {
              if (!cancelled) {
                setYtStatus("error");
                soundscapeEngine.playRainBackup(volumeRef.current);
              }
            },
          },
        });
        ytPlayerRef.current = player;
      })
      .catch(() => {
        if (!cancelled) {
          setYtStatus("error");
          soundscapeEngine.playRainBackup(volumeRef.current);
        }
      });

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.stopVideo();
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore cleanup errors
        }
        ytPlayerRef.current = null;
      }
      if (ytHostRef.current) {
        ytHostRef.current.innerHTML = "";
      }
    };
  }, [focusStudioOpen, soundMode]);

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
          pushToast("Focus session complete — breathe & celebrate!", "success");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, pushToast]);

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
    if (next && liveTask && liveTask.status === "scheduled") {
      await updateTask(liveTask.id, { status: "in_progress" });
    }
  };

  const handleSelectDuration = (mins: number) => {
    setRunning(false);
    setDurationMinutes(mins);
    setSecondsLeft(mins * 60);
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
    if (ytPlayerRef.current) {
      try {
        const pct = Math.round(clamped * 100);
        ytPlayerRef.current.setVolume(pct);
        if (pct === 0) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {
        // Ignore transient YouTube API readiness errors
      }
    }
  };

  const handleToggleYtPlay = () => {
    if (!ytPlayerRef.current) return;
    try {
      if (ytStatus === "playing") {
        ytPlayerRef.current.pauseVideo();
      } else {
        const pct = Math.round(volume * 100);
        ytPlayerRef.current.setVolume(pct);
        if (pct > 0) ytPlayerRef.current.unMute();
        ytPlayerRef.current.playVideo();
      }
    } catch {
      // Ignore transient YouTube API errors
    }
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
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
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
            {/* Ambient background aura inside Focus Studio */}
            <div className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[var(--accent-primary)]/12 blur-3xl" />

            <div className="relative flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                  <Sparkles className="h-3 w-3" /> Ambient Focus Studio
                </span>
                <h2 className="font-editorial mt-2 text-3xl text-[var(--text-primary)] sm:text-4xl">
                  {liveTask ? liveTask.title : "Deep Intentional Focus"}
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
                className="rounded-xl p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative mt-6 grid grid-cols-1 gap-6 md:grid-cols-12">
              {/* Orbital Timer Column */}
              <div className="flex flex-col items-center justify-center rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 p-6 md:col-span-6">
                <div className="relative flex h-56 w-56 items-center justify-center">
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
                    <span className="tabular-time font-editorial text-5xl tracking-tight text-[var(--text-primary)]">
                      {minsDisplay}:{secsDisplay}
                    </span>
                    <span className="mt-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)]">
                      {running ? "In Flow" : "Ready"}
                    </span>
                  </div>
                </div>

                {/* Timer Controls */}
                <div className="mt-4 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleTogglePlay()}
                    className="accent-glow-ring inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-semibold text-[var(--accent-primary-ink)] transition hover:opacity-95"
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
              </div>

              {/* Right Column: Soundscapes, Checklist & Forest Sanctuary */}
              <div className="flex flex-col justify-between gap-4 md:col-span-6">
                {/* Ambient Soundscapes */}
                <div className="space-y-3 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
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
                          <p className="truncate text-[10px] text-[var(--text-muted)]">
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
                    <span className="tabular-time w-9 shrink-0 text-right text-[11px] font-semibold text-[var(--text-secondary)]">
                      {Math.round(volume * 100)}%
                    </span>
                  </div>

                  {soundMode === "rain" && (
                    <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          ref={ytHostRef}
                          className="h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-black/90"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            Somniphoric Rain
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            {ytStatus === "playing"
                              ? "Playing YouTube track"
                              : ytStatus === "paused"
                              ? "Paused — tap Play"
                              : ytStatus === "error"
                              ? "YouTube unavailable · playing fallback"
                              : "Connecting YouTube audio..."}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {ytStatus !== "error" && (
                          <button
                            type="button"
                            onClick={handleToggleYtPlay}
                            className="rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-primary)] transition hover:opacity-90"
                          >
                            {ytStatus === "playing" ? "Pause" : "Play"}
                          </button>
                        )}
                        <a
                          href={RAIN_YOUTUBE_URL}
                          target="_blank"
                          rel="noreferrer"
                          title="Open track on YouTube"
                          className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Subtasks or Forest Growth Preview */}
                {liveTask && liveTask.checklist.length > 0 ? (
                  <div className="space-y-2 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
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
                                ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white"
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
                      <p className="text-[11px] text-[var(--text-muted)]">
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
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--accent-secondary)] px-4 py-3 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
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
