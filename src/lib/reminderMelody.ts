import type { ReminderSongId } from "@/types/aurelia";

export const REMINDER_SONG_DURATION_SEC = 30;
export const MAX_CUSTOM_SONG_BYTES = 25 * 1024 * 1024;
export const CUSTOM_SONG_META_KEY = "aurelia_custom_reminder_meta";
export const LAST_REMINDER_SONG_KEY = "aurelia_last_reminder_song";
const CUSTOM_AUDIO_DB = "aurelia-custom-audio";
const CUSTOM_AUDIO_STORE = "songs";
const CUSTOM_AUDIO_KEY = "reminder";

export type SynthReminderSongId = Exclude<ReminderSongId, "custom" | "off">;

export interface ReminderLeadOption {
  value: number | null;
  label: string;
  shortLabel: string;
}

export const REMINDER_LEAD_OPTIONS: ReminderLeadOption[] = [
  { value: null, label: "No reminder", shortLabel: "Off" },
  { value: 0, label: "At start time", shortLabel: "At start" },
  { value: 5, label: "5 min before", shortLabel: "5m before" },
  { value: 10, label: "10 min before", shortLabel: "10m before" },
  { value: 15, label: "15 min before", shortLabel: "15m before" },
  { value: 30, label: "30 min before", shortLabel: "30m before" },
];

export interface ReminderSongOption {
  id: ReminderSongId;
  label: string;
  tagline: string;
  badge: string;
}

export const REMINDER_SONG_OPTIONS: ReminderSongOption[] = [
  {
    id: "off",
    label: "Silent (Song Off)",
    tagline: "Show reminder pop-up only — no song played",
    badge: "Muted",
  },
  {
    id: "music-box",
    label: "Sweet Music Box",
    tagline: "Tender celesta & warm bell lullaby (30s)",
    badge: "Default",
  },
  {
    id: "dawn-piano",
    label: "Dawn Felt Piano",
    tagline: "Gentle singing piano & warm chords (30s)",
    badge: "Warm",
  },
  {
    id: "celestial-harp",
    label: "Celestial Harp Waltz",
    tagline: "Flowing 3/4 harp arpeggios & sweet refrain (30s)",
    badge: "Dreamy",
  },
  {
    id: "sunlit-kalimba",
    label: "Sunlit Kalimba Song",
    tagline: "Cheerful wooden thumb-piano melody (30s)",
    badge: "Uplifting",
  },
  {
    id: "morning-flute",
    label: "Morning Garden Flute",
    tagline: "Soft lyrical flute & airy harmonic pad (30s)",
    badge: "Serene",
  },
  {
    id: "golden-chimes",
    label: "Golden Temple Chimes",
    tagline: "Peaceful shimmering bells & warm bronze (30s)",
    badge: "Calm",
  },
  {
    id: "custom",
    label: "Your Custom Song",
    tagline: "Play any MP3, WAV, or M4A song (~30s)",
    badge: "Personal",
  },
];

export function saveLastActiveReminderSong(songId: ReminderSongId) {
  if (songId === "off" || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_REMINDER_SONG_KEY, songId);
  } catch {
    // Ignore storage errors
  }
}

export function getLastActiveReminderSong(): Exclude<ReminderSongId, "off"> {
  if (typeof window === "undefined") return "music-box";
  try {
    const raw = window.localStorage.getItem(LAST_REMINDER_SONG_KEY);
    if (
      raw &&
      raw !== "off" &&
      REMINDER_SONG_OPTIONS.some((o) => o.id === raw)
    ) {
      return raw as Exclude<ReminderSongId, "off">;
    }
  } catch {
    // Ignore storage errors
  }
  return "music-box";
}

export function formatReminderLeadLabel(minutes: number | null | undefined): string {
  if (minutes === null) return "Reminder off";
  const safe = typeof minutes === "number" ? minutes : 0;
  if (safe <= 0) return "At start";
  return `${safe}m before`;
}

export function getReminderSongLabel(
  songId: ReminderSongId,
  customName?: string | null
): string {
  if (songId === "custom" && customName) {
    return customName;
  }
  return (
    REMINDER_SONG_OPTIONS.find((opt) => opt.id === songId)?.label ??
    "Sweet Music Box"
  );
}

interface CustomSongMeta {
  name: string;
  size: number;
  type: string;
  updatedAt: string;
}

export function getCustomReminderSongMeta(): CustomSongMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CUSTOM_SONG_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomSongMeta>;
    if (!parsed.name) return null;
    return {
      name: String(parsed.name),
      size: Number(parsed.size ?? 0),
      type: String(parsed.type ?? "audio/mpeg"),
      updatedAt: String(parsed.updatedAt ?? ""),
    };
  } catch {
    return null;
  }
}

function openCustomAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is unavailable in this environment."));
      return;
    }
    const request = window.indexedDB.open(CUSTOM_AUDIO_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CUSTOM_AUDIO_STORE)) {
        db.createObjectStore(CUSTOM_AUDIO_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open custom audio storage."));
  });
}

function isSupportedAudioFile(file: { name: string; type: string }): boolean {
  if (file.type && file.type.startsWith("audio/")) return true;
  return /\.(mp3|wav|m4a|aac|ogg|flac|opus|webm)$/i.test(file.name);
}

export async function saveCustomReminderAudioFile(
  file: File
): Promise<CustomSongMeta> {
  if (!isSupportedAudioFile(file)) {
    throw new Error("Please select an audio file (MP3, WAV, M4A, AAC, or OGG).");
  }
  if (file.size > MAX_CUSTOM_SONG_BYTES) {
    throw new Error("Custom reminder song must be 25 MB or smaller.");
  }

  const cleanName = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Custom Song";
  const meta: CustomSongMeta = {
    name: cleanName,
    size: file.size,
    type: file.type || "audio/mpeg",
    updatedAt: new Date().toISOString(),
  };

  const db = await openCustomAudioDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CUSTOM_AUDIO_STORE, "readwrite");
      const store = tx.objectStore(CUSTOM_AUDIO_STORE);
      store.put({ blob: file, ...meta }, CUSTOM_AUDIO_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Could not store custom song locally."));
    });
  } finally {
    db.close();
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CUSTOM_SONG_META_KEY, JSON.stringify(meta));
    } catch {
      // Ignore storage quota warnings
    }
  }

  await reminderMelodyEngine.reloadCustomAudio(file, cleanName);
  return meta;
}

export async function loadCustomReminderAudioRecord(): Promise<{
  blob: Blob;
  name: string;
} | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return null;
  try {
    const db = await openCustomAudioDb();
    try {
      return await new Promise<{ blob: Blob; name: string } | null>(
        (resolve, reject) => {
          const tx = db.transaction(CUSTOM_AUDIO_STORE, "readonly");
          const store = tx.objectStore(CUSTOM_AUDIO_STORE);
          const req = store.get(CUSTOM_AUDIO_KEY);
          req.onsuccess = () => {
            const val = req.result as
              | { blob?: Blob; name?: string }
              | undefined;
            if (val?.blob) {
              resolve({ blob: val.blob, name: val.name || "Custom Song" });
            } else {
              resolve(null);
            }
          };
          req.onerror = () => reject(req.error);
        }
      );
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function clearCustomReminderAudioFile(): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(CUSTOM_SONG_META_KEY);
    } catch {
      // Ignore storage errors
    }
    if ("indexedDB" in window) {
      try {
        const db = await openCustomAudioDb();
        try {
          await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(CUSTOM_AUDIO_STORE, "readwrite");
            tx.objectStore(CUSTOM_AUDIO_STORE).delete(CUSTOM_AUDIO_KEY);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          });
        } finally {
          db.close();
        }
      } catch {
        // Ignore IndexedDB cleanup errors
      }
    }
  }
  reminderMelodyEngine.clearCachedCustomAudio();
}

export interface ReminderPlaybackSnapshot {
  isPlaying: boolean;
  songId: ReminderSongId;
  resolvedSongId: SynthReminderSongId | "custom" | "off";
  activeLabel: string;
  elapsedSeconds: number;
  durationSeconds: number;
  customSongName: string | null;
}

interface BarArrangement {
  bass: number;
  chord: number[];
  melody: (number | null)[];
}

// 8-bar ~3.75s phrase arrangements => ~30.0s total lyrical composition per preset
const MUSIC_BOX_BARS: BarArrangement[] = [
  {
    bass: 261.63, // C4
    chord: [329.63, 392.0, 523.25],
    melody: [659.25, 783.99, 1046.5, 987.77, 783.99, 659.25, 783.99, null],
  },
  {
    bass: 174.61, // F3
    chord: [261.63, 349.23, 440.0],
    melody: [698.46, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33, null],
  },
  {
    bass: 196.0, // G3
    chord: [293.66, 392.0, 493.88],
    melody: [587.33, 659.25, 783.99, 987.77, 880.0, 783.99, 659.25, null],
  },
  {
    bass: 261.63, // C4
    chord: [329.63, 392.0, 493.88],
    melody: [523.25, 659.25, 783.99, 659.25, 523.25, null, 783.99, null],
  },
  {
    bass: 220.0, // A3
    chord: [261.63, 329.63, 493.88],
    melody: [880.0, 987.77, 1046.5, 987.77, 880.0, 783.99, 659.25, 783.99],
  },
  {
    bass: 174.61, // F3
    chord: [261.63, 349.23, 440.0],
    melody: [880.0, 1046.5, 1174.66, 1046.5, 880.0, 783.99, 698.46, 659.25],
  },
  {
    bass: 196.0, // G3
    chord: [293.66, 392.0, 493.88],
    melody: [783.99, 880.0, 987.77, 1046.5, 987.77, 880.0, 783.99, 659.25],
  },
  {
    bass: 261.63, // C4 warm resolution
    chord: [329.63, 392.0, 523.25],
    melody: [659.25, 783.99, 1046.5, null, 783.99, 523.25, null, null],
  },
];

const DAWN_PIANO_BARS: BarArrangement[] = [
  {
    bass: 174.61, // Fmaj9
    chord: [261.63, 329.63, 392.0, 440.0],
    melody: [440.0, 523.25, 659.25, null, 587.33, 523.25, 440.0, null],
  },
  {
    bass: 130.81, // Cmaj9
    chord: [246.94, 293.66, 392.0],
    melody: [523.25, 659.25, 783.99, null, 659.25, 587.33, 523.25, null],
  },
  {
    bass: 110.0, // Am9
    chord: [220.0, 261.63, 329.63, 493.88],
    melody: [493.88, 523.25, 659.25, 783.99, 659.25, 523.25, 493.88, null],
  },
  {
    bass: 196.0, // G6
    chord: [246.94, 293.66, 329.63, 392.0],
    melody: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 392.0, null],
  },
  {
    bass: 146.83, // Dm9
    chord: [220.0, 261.63, 329.63, 349.23],
    melody: [587.33, 659.25, 698.46, null, 659.25, 587.33, 523.25, null],
  },
  {
    bass: 174.61, // Fmaj7
    chord: [220.0, 261.63, 329.63, 440.0],
    melody: [659.25, 783.99, 880.0, null, 783.99, 659.25, 523.25, null],
  },
  {
    bass: 196.0, // Gsus4 -> G
    chord: [261.63, 293.66, 392.0],
    melody: [587.33, 659.25, 783.99, 659.25, 587.33, 493.88, 440.0, null],
  },
  {
    bass: 130.81, // Cmaj7 close
    chord: [261.63, 329.63, 392.0, 493.88],
    melody: [523.25, 659.25, 783.99, null, 523.25, null, null, null],
  },
];

const HARP_WALTZ_BARS: BarArrangement[] = [
  {
    bass: 146.83, // Dadd9
    chord: [220.0, 293.66, 369.99, 440.0],
    melody: [587.33, 659.25, 739.99, 880.0, 739.99, 659.25],
  },
  {
    bass: 196.0, // Gmaj9
    chord: [246.94, 293.66, 369.99, 440.0],
    melody: [739.99, 880.0, 987.77, 880.0, 739.99, 587.33],
  },
  {
    bass: 164.81, // Em9
    chord: [246.94, 293.66, 369.99, 392.0],
    melody: [659.25, 739.99, 783.99, 880.0, 783.99, 659.25],
  },
  {
    bass: 220.0, // A7sus4
    chord: [293.66, 329.63, 440.0, 554.37],
    melody: [587.33, 659.25, 554.37, 659.25, 440.0, null],
  },
  {
    bass: 123.47, // Bm7
    chord: [220.0, 246.94, 369.99, 440.0],
    melody: [739.99, 880.0, 987.77, 1174.66, 987.77, 880.0],
  },
  {
    bass: 196.0, // Gmaj7
    chord: [246.94, 293.66, 369.99, 493.88],
    melody: [987.77, 880.0, 783.99, 739.99, 659.25, 587.33],
  },
  {
    bass: 220.0, // A6
    chord: [277.18, 329.63, 440.0, 554.37],
    melody: [659.25, 739.99, 880.0, 739.99, 659.25, 554.37],
  },
  {
    bass: 146.83, // D major warm end
    chord: [220.0, 293.66, 369.99, 587.33],
    melody: [587.33, 739.99, 880.0, 587.33, null, null],
  },
];

const KALIMBA_BARS: BarArrangement[] = [
  {
    bass: 196.0, // G major
    chord: [293.66, 392.0, 493.88],
    melody: [392.0, 493.88, 587.33, 739.99, 587.33, 493.88, 440.0, 392.0],
  },
  {
    bass: 164.81, // Em7
    chord: [246.94, 329.63, 392.0],
    melody: [493.88, 587.33, 659.25, 783.99, 659.25, 587.33, 493.88, 440.0],
  },
  {
    bass: 130.81, // Cmaj7
    chord: [246.94, 329.63, 392.0],
    melody: [523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 493.88, 392.0],
  },
  {
    bass: 146.83, // Dsus4 -> D
    chord: [220.0, 293.66, 392.0],
    melody: [440.0, 587.33, 659.25, 587.33, 440.0, 392.0, 440.0, null],
  },
  {
    bass: 196.0,
    chord: [293.66, 392.0, 493.88],
    melody: [587.33, 783.99, 880.0, 783.99, 659.25, 587.33, 493.88, 587.33],
  },
  {
    bass: 130.81,
    chord: [261.63, 329.63, 392.0],
    melody: [659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 523.25, 493.88],
  },
  {
    bass: 146.83,
    chord: [220.0, 293.66, 369.99],
    melody: [440.0, 587.33, 739.99, 880.0, 739.99, 587.33, 493.88, 440.0],
  },
  {
    bass: 196.0,
    chord: [293.66, 392.0, 493.88],
    melody: [392.0, 493.88, 587.33, 783.99, 587.33, 392.0, null, null],
  },
];

const FLUTE_BARS: BarArrangement[] = [
  {
    bass: 174.61,
    chord: [261.63, 349.23, 440.0],
    melody: [440.0, 523.25, 587.33, 659.25],
  },
  {
    bass: 130.81,
    chord: [261.63, 329.63, 392.0],
    melody: [783.99, 659.25, 587.33, 523.25],
  },
  {
    bass: 110.0,
    chord: [220.0, 261.63, 329.63],
    melody: [523.25, 659.25, 783.99, 659.25],
  },
  {
    bass: 196.0,
    chord: [246.94, 293.66, 392.0],
    melody: [587.33, 493.88, 440.0, 392.0],
  },
  {
    bass: 146.83,
    chord: [220.0, 293.66, 349.23],
    melody: [587.33, 659.25, 880.0, 783.99],
  },
  {
    bass: 174.61,
    chord: [261.63, 349.23, 440.0],
    melody: [880.0, 783.99, 659.25, 523.25],
  },
  {
    bass: 196.0,
    chord: [246.94, 293.66, 392.0],
    melody: [587.33, 659.25, 783.99, 659.25],
  },
  {
    bass: 130.81,
    chord: [261.63, 329.63, 392.0],
    melody: [523.25, 659.25, 523.25, null],
  },
];

const CHIMES_BARS: BarArrangement[] = [
  {
    bass: 196.0,
    chord: [293.66, 392.0, 493.88],
    melody: [783.99, 987.77, 1174.66, null, 880.0, 783.99],
  },
  {
    bass: 164.81,
    chord: [246.94, 329.63, 392.0],
    melody: [659.25, 783.99, 987.77, null, 783.99, 659.25],
  },
  {
    bass: 130.81,
    chord: [261.63, 329.63, 493.88],
    melody: [523.25, 783.99, 1046.5, null, 987.77, 783.99],
  },
  {
    bass: 146.83,
    chord: [220.0, 293.66, 440.0],
    melody: [587.33, 880.0, 1174.66, null, 880.0, null],
  },
  {
    bass: 196.0,
    chord: [293.66, 392.0, 587.33],
    melody: [987.77, 1174.66, 1318.51, null, 1174.66, 987.77],
  },
  {
    bass: 130.81,
    chord: [261.63, 329.63, 392.0],
    melody: [783.99, 1046.5, 1174.66, null, 1046.5, 783.99],
  },
  {
    bass: 146.83,
    chord: [220.0, 293.66, 392.0],
    melody: [880.0, 987.77, 1174.66, null, 880.0, 783.99],
  },
  {
    bass: 196.0,
    chord: [293.66, 392.0, 587.33],
    melody: [783.99, 987.77, 1174.66, null, null, null],
  },
];

class ReminderMelodyEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeTimers: number[] = [];
  private progressTimer: number | null = null;
  private customAudioEl: HTMLAudioElement | null = null;
  private cachedCustomUrl: string | null = null;
  private cachedCustomName: string | null = null;
  private audioUnlocked = false;
  private sessionSeq = 0;

  private state: ReminderPlaybackSnapshot = {
    isPlaying: false,
    songId: "music-box",
    resolvedSongId: "music-box",
    activeLabel: "",
    elapsedSeconds: 0,
    durationSeconds: REMINDER_SONG_DURATION_SEC,
    customSongName: null,
  };

  private listeners = new Set<(snapshot: ReminderPlaybackSnapshot) => void>();

  public subscribe(listener: (snapshot: ReminderPlaybackSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): ReminderPlaybackSnapshot {
    const metaName = this.cachedCustomName ?? getCustomReminderSongMeta()?.name ?? null;
    return {
      ...this.state,
      customSongName: metaName,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx || this.ctx.state === "closed") {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -12;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.01;
      this.compressor.release.value = 0.25;

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => null);
    }
    return this.ctx;
  }

  public unlockAudio() {
    const ctx = this.ensureContext();
    if (ctx && !this.audioUnlocked) {
      this.audioUnlocked = true;
    }
  }

  public async preloadCustomAudio(): Promise<string | null> {
    if (typeof window === "undefined") return null;
    const record = await loadCustomReminderAudioRecord();
    if (!record) {
      this.cachedCustomName = null;
      this.emit();
      return null;
    }
    if (this.cachedCustomUrl) {
      URL.revokeObjectURL(this.cachedCustomUrl);
    }
    this.cachedCustomUrl = URL.createObjectURL(record.blob);
    this.cachedCustomName = record.name;
    this.emit();
    return record.name;
  }

  public async reloadCustomAudio(blob: Blob, name: string) {
    if (typeof window === "undefined" || typeof URL === "undefined") return;
    if (this.cachedCustomUrl) {
      URL.revokeObjectURL(this.cachedCustomUrl);
    }
    this.cachedCustomUrl = URL.createObjectURL(blob);
    this.cachedCustomName = name;
    this.emit();
  }

  public clearCachedCustomAudio() {
    if (this.cachedCustomUrl && typeof URL !== "undefined") {
      URL.revokeObjectURL(this.cachedCustomUrl);
    }
    this.cachedCustomUrl = null;
    this.cachedCustomName = null;
    if (this.state.isPlaying && this.state.resolvedSongId === "custom") {
      this.stop();
      return;
    }
    this.emit();
  }

  private clearActiveTimers() {
    for (const id of this.activeTimers) {
      globalThis.clearTimeout(id);
      globalThis.clearInterval(id);
    }
    this.activeTimers = [];
    if (this.progressTimer !== null) {
      globalThis.clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private clearActiveNodes() {
    for (const node of this.activeNodes) {
      try {
        if (
          "stop" in node &&
          typeof (node as AudioBufferSourceNode).stop === "function"
        ) {
          (node as AudioBufferSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already cleaned nodes
      }
    }
    this.activeNodes = [];
  }

  private stopCustomAudio() {
    if (this.customAudioEl) {
      try {
        this.customAudioEl.pause();
        this.customAudioEl.currentTime = 0;
      } catch {
        // Ignore audio stop errors
      }
      this.customAudioEl = null;
    }
  }

  private createEchoBus(ctx: AudioContext): GainNode {
    const input = ctx.createGain();
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.32;

    const feedback = ctx.createGain();
    feedback.gain.value = 0.3;

    const damp = ctx.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = 2100;

    const wet = ctx.createGain();
    wet.gain.value = 0.34;

    input.connect(this.masterGain!);
    input.connect(delay);
    delay.connect(damp);
    damp.connect(wet);
    wet.connect(this.masterGain!);
    damp.connect(feedback);
    feedback.connect(delay);

    this.activeNodes.push(input, delay, feedback, damp, wet);
    return input;
  }

  private scheduleNote(
    ctx: AudioContext,
    target: AudioNode,
    hz: number,
    offsetSec: number,
    attackSec: number,
    decaySec: number,
    peakGain: number,
    wave: OscillatorType = "sine",
    cutoffHz = 2400
  ) {
    const start = ctx.currentTime + offsetSec;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, start);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoffHz, start);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peakGain, start + attackSec);
    env.gain.exponentialRampToValueAtTime(0.0001, start + attackSec + decaySec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(target);

    osc.start(start);
    osc.stop(start + attackSec + decaySec + 0.05);
    this.activeNodes.push(osc, filter, env);
    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore cleanup failure
      }
      const removeSet = new Set<AudioNode>([osc, filter, env]);
      this.activeNodes = this.activeNodes.filter((n) => !removeSet.has(n));
    };
  }

  private scheduleFluteMelodyNote(
    ctx: AudioContext,
    target: AudioNode,
    hz: number,
    offsetSec: number,
    durSec: number
  ) {
    const start = ctx.currentTime + offsetSec;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz * 0.99, start);
    osc.frequency.exponentialRampToValueAtTime(hz, start + 0.11);

    const vibrato = ctx.createOscillator();
    const vibDepth = ctx.createGain();
    vibrato.frequency.value = 4.6;
    vibDepth.gain.value = 3.2;
    vibrato.connect(vibDepth);
    vibDepth.connect(osc.frequency);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1850;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(0.24, start + 0.14);
    env.gain.linearRampToValueAtTime(0.18, start + durSec * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, start + durSec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(target);

    osc.start(start);
    vibrato.start(start);
    const stopAt = start + durSec + 0.05;
    osc.stop(stopAt);
    vibrato.stop(stopAt);

    this.activeNodes.push(osc, vibrato, vibDepth, filter, env);
    osc.onended = () => {
      try {
        osc.disconnect();
        vibrato.disconnect();
        vibDepth.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore cleanup failure
      }
      const removeSet = new Set<AudioNode>([
        osc,
        vibrato,
        vibDepth,
        filter,
        env,
      ]);
      this.activeNodes = this.activeNodes.filter((n) => !removeSet.has(n));
    };
  }

  private scheduleSynthBar(
    ctx: AudioContext,
    bus: AudioNode,
    mode: SynthReminderSongId,
    barIdx: number,
    barDurationSec: number
  ) {
    const barsMap: Record<SynthReminderSongId, BarArrangement[]> = {
      "music-box": MUSIC_BOX_BARS,
      "dawn-piano": DAWN_PIANO_BARS,
      "celestial-harp": HARP_WALTZ_BARS,
      "sunlit-kalimba": KALIMBA_BARS,
      "morning-flute": FLUTE_BARS,
      "golden-chimes": CHIMES_BARS,
    };

    const arrangement = barsMap[mode];
    const bar = arrangement[barIdx % arrangement.length];
    const noteStepSec = barDurationSec / bar.melody.length;

    if (mode === "music-box") {
      this.scheduleNote(ctx, bus, bar.bass, 0.02, 0.02, 2.8, 0.16, "sine", 950);
      bar.chord.forEach((hz, i) => {
        this.scheduleNote(
          ctx,
          bus,
          hz,
          0.04 + i * 0.12,
          0.006,
          1.4,
          0.11,
          "sine",
          2600
        );
      });
      bar.melody.forEach((hz, i) => {
        if (!hz) return;
        const offset = 0.02 + i * noteStepSec;
        this.scheduleNote(ctx, bus, hz, offset, 0.005, 1.35, 0.24, "sine", 3400);
        this.scheduleNote(ctx, bus, hz * 2, offset, 0.004, 0.36, 0.07, "triangle", 4000);
      });
      return;
    }

    if (mode === "dawn-piano") {
      this.scheduleNote(ctx, bus, bar.bass, 0.02, 0.03, 3.2, 0.24, "sine", 620);
      bar.chord.forEach((hz, i) => {
        this.scheduleNote(
          ctx,
          bus,
          hz,
          0.08 + i * 0.16,
          0.02,
          2.6,
          0.14,
          "triangle",
          1100
        );
      });
      bar.melody.forEach((hz, i) => {
        if (!hz) return;
        this.scheduleNote(
          ctx,
          bus,
          hz,
          0.04 + i * noteStepSec,
          0.015,
          1.9,
          0.22,
          "triangle",
          1550
        );
      });
      return;
    }

    if (mode === "celestial-harp") {
      this.scheduleNote(ctx, bus, bar.bass, 0.02, 0.02, 3.0, 0.18, "sine", 900);
      bar.chord.forEach((hz, i) => {
        this.scheduleNote(
          ctx,
          bus,
          hz,
          0.03 + i * 0.09,
          0.01,
          2.5,
          0.14,
          "triangle",
          2100
        );
      });
      bar.melody.forEach((hz, i) => {
        if (!hz) return;
        this.scheduleNote(
          ctx,
          bus,
          hz,
          0.22 + i * (noteStepSec * 0.92),
          0.01,
          2.1,
          0.18,
          "triangle",
          2300
        );
      });
      return;
    }

    if (mode === "sunlit-kalimba") {
      this.scheduleNote(ctx, bus, bar.bass, 0.02, 0.01, 2.2, 0.16, "sine", 850);
      bar.melody.forEach((hz, i) => {
        if (!hz) return;
        const offset = 0.02 + i * noteStepSec;
        this.scheduleNote(ctx, bus, hz, offset, 0.004, 1.05, 0.25, "sine", 2800);
        this.scheduleNote(ctx, bus, hz * 2.02, offset, 0.003, 0.1, 0.07, "triangle", 3200);
      });
      return;
    }

    if (mode === "morning-flute") {
      this.scheduleNote(ctx, bus, bar.bass, 0.02, 0.3, 3.3, 0.16, "sine", 680);
      bar.chord.forEach((hz) => {
        this.scheduleNote(ctx, bus, hz, 0.08, 0.55, 2.8, 0.08, "sine", 880);
      });
      bar.melody.forEach((hz, i) => {
        if (!hz) return;
        this.scheduleFluteMelodyNote(
          ctx,
          bus,
          hz,
          0.06 + i * noteStepSec,
          noteStepSec * 0.92
        );
      });
      return;
    }

    // golden-chimes
    this.scheduleNote(ctx, bus, bar.bass, 0.02, 0.05, 3.4, 0.2, "sine", 1100);
    bar.chord.forEach((hz, i) => {
      this.scheduleNote(ctx, bus, hz, 0.04 + i * 0.14, 0.01, 2.6, 0.12, "sine", 2600);
    });
    bar.melody.forEach((hz, i) => {
      if (!hz) return;
      const offset = 0.04 + i * noteStepSec;
      this.scheduleNote(ctx, bus, hz, offset, 0.008, 2.2, 0.2, "sine", 3400);
      this.scheduleNote(ctx, bus, hz * 2.004, offset, 0.008, 1.1, 0.06, "sine", 3600);
    });
  }

  public play(
    preferredSongId: ReminderSongId,
    activeLabel = "Task Reminder"
  ): boolean {
    this.stopInternal(false);
    if (preferredSongId === "off") {
      this.state = {
        ...this.state,
        isPlaying: false,
        songId: "off",
        resolvedSongId: "off",
        activeLabel: "",
        elapsedSeconds: 0,
      };
      this.emit();
      return false;
    }

    const seq = ++this.sessionSeq;
    const customUrl = this.cachedCustomUrl;
    const canPlayCustom =
      preferredSongId === "custom" &&
      Boolean(customUrl) &&
      typeof Audio !== "undefined";

    const resolvedSongId: ReminderPlaybackSnapshot["resolvedSongId"] =
      canPlayCustom
        ? "custom"
        : preferredSongId === "custom"
        ? "music-box"
        : preferredSongId;

    const startedAtMs = Date.now();
    this.state = {
      isPlaying: true,
      songId: preferredSongId,
      resolvedSongId,
      activeLabel,
      elapsedSeconds: 0,
      durationSeconds: REMINDER_SONG_DURATION_SEC,
      customSongName: this.cachedCustomName ?? getCustomReminderSongMeta()?.name ?? null,
    };
    this.emit();

    const finishTimer = globalThis.setTimeout(() => {
      if (this.sessionSeq === seq) {
        this.stop();
      }
    }, REMINDER_SONG_DURATION_SEC * 1000) as unknown as number;
    this.activeTimers.push(finishTimer);

    this.progressTimer = globalThis.setInterval(() => {
      if (this.sessionSeq !== seq) return;
      const elapsed = Math.min(
        REMINDER_SONG_DURATION_SEC,
        Math.floor((Date.now() - startedAtMs) / 1000)
      );
      if (elapsed !== this.state.elapsedSeconds) {
        this.state = { ...this.state, elapsedSeconds: elapsed };
        this.emit();
      }
    }, 500) as unknown as number;

    if (canPlayCustom && customUrl) {
      try {
        const audio = new Audio(customUrl);
        audio.loop = true;
        audio.volume = 0.88;
        this.customAudioEl = audio;

        const fadeStartMs = (REMINDER_SONG_DURATION_SEC - 2) * 1000;
        const fadeTimer = globalThis.setTimeout(() => {
          if (this.sessionSeq !== seq || !this.customAudioEl) return;
          const stepFade = globalThis.setInterval(() => {
            if (!this.customAudioEl || this.sessionSeq !== seq) {
              globalThis.clearInterval(stepFade);
              return;
            }
            this.customAudioEl.volume = Math.max(0, this.customAudioEl.volume - 0.12);
          }, 200) as unknown as number;
          this.activeTimers.push(stepFade);
        }, fadeStartMs) as unknown as number;
        this.activeTimers.push(fadeTimer);

        void audio.play().catch(() => {
          if (this.sessionSeq === seq) {
            this.startSynthSong(seq, "music-box");
          }
        });
        return true;
      } catch {
        return this.startSynthSong(seq, "music-box");
      }
    }

    return this.startSynthSong(
      seq,
      resolvedSongId === "custom" ? "music-box" : resolvedSongId
    );
  }

  private startSynthSong(
    seq: number,
    synthMode: SynthReminderSongId
  ): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      return false;
    }

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(0.001, now);
    this.masterGain.gain.linearRampToValueAtTime(0.85, now + 0.08);
    // Smooth fade-out during the final 1.8 seconds of the ~30s melody
    this.masterGain.gain.setValueAtTime(
      0.85,
      now + REMINDER_SONG_DURATION_SEC - 1.8
    );
    this.masterGain.gain.linearRampToValueAtTime(
      0.0001,
      now + REMINDER_SONG_DURATION_SEC - 0.15
    );

    const bus = this.createEchoBus(ctx);
    const barDurationSec = REMINDER_SONG_DURATION_SEC / 8; // 3.75s per bar => 8 bars = 30.0s
    let barIdx = 0;

    const triggerBar = () => {
      if (this.sessionSeq !== seq || !this.ctx || barIdx >= 8) return;
      this.scheduleSynthBar(this.ctx, bus, synthMode, barIdx, barDurationSec);
      barIdx += 1;
    };

    triggerBar();
    const barInterval = globalThis.setInterval(
      triggerBar,
      barDurationSec * 1000
    ) as unknown as number;
    this.activeTimers.push(barInterval);

    return true;
  }

  private stopInternal(emitChange: boolean) {
    this.sessionSeq += 1;
    this.clearActiveTimers();
    this.clearActiveNodes();
    this.stopCustomAudio();
    this.state = {
      ...this.state,
      isPlaying: false,
      elapsedSeconds: 0,
      activeLabel: "",
    };
    if (emitChange) {
      this.emit();
    }
  }

  public stop() {
    this.stopInternal(true);
  }
}

export const reminderMelodyEngine = new ReminderMelodyEngine();
