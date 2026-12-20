export type SoundscapeMode =
  | "silent"
  | "rain"
  | "nocturne"
  | "guitar"
  | "kalimba"
  | "harp"
  | "flute"
  | "bowls"
  | "amber";

export interface SoundscapeOption {
  id: SoundscapeMode;
  label: string;
  tagline: string;
}

export const SOUNDSCAPE_OPTIONS: SoundscapeOption[] = [
  { id: "silent", label: "Quiet", tagline: "Pure silence" },
  { id: "rain", label: "Rain on Window", tagline: "Real rainfall atmosphere" },
  { id: "nocturne", label: "Felt Piano", tagline: "Warm nocturnal piano song" },
  { id: "guitar", label: "Acoustic Guitar", tagline: "Gentle fingerstyle chords" },
  { id: "kalimba", label: "Thumb Kalimba", tagline: "Bouncy wooden mbira melody" },
  { id: "harp", label: "Celtic Harp", tagline: "Cascading rolled arpeggios" },
  { id: "flute", label: "Bamboo Flute", tagline: "Slow expressive woodwind" },
  { id: "bowls", label: "Tibetan Bowls", tagline: "Resonant temple bronze bells" },
  { id: "amber", label: "Velvet Synth", tagline: "Breathing ambient pad chords" },
];

export const RAIN_AUDIO_SRC = "/audio/rain.mp3";
export const DEFAULT_SOUNDSCAPE_VOLUME = 0.75;
const MASTER_OUTPUT_SCALE = 1.45;

const PAD_CHORDS: number[][] = [
  [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
  [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
  [110.0, 164.81, 246.94, 261.63, 329.63], // Am9
  [146.83, 220.0, 261.63, 329.63, 392.0], // Dm11
];

const FELT_PIANO_VOICINGS: { bass: number; notes: number[] }[] = [
  { bass: 130.81, notes: [261.63, 329.63, 392.0, 493.88, 523.25] }, // Cmaj7
  { bass: 174.61, notes: [261.63, 349.23, 440.0, 523.25, 659.25] }, // Fmaj7
  { bass: 110.0, notes: [220.0, 261.63, 329.63, 392.0, 493.88] }, // Am9
  { bass: 146.83, notes: [261.63, 293.66, 349.23, 440.0, 523.25] }, // Dm9
];

const GUITAR_PROGRESSION: number[][] = [
  [164.81, 246.94, 329.63, 392.0, 493.88], // Em9
  [130.81, 261.63, 329.63, 392.0, 493.88], // Cmaj7
  [196.0, 246.94, 293.66, 392.0, 493.88], // G6
  [146.83, 220.0, 293.66, 392.0, 440.0], // Dsus4
];

const KALIMBA_MELODY: number[] = [
  440.0, 554.37, 659.25, 739.99, 659.25, 493.88, 554.37, 880.0,
  739.99, 659.25, 554.37, 440.0, 493.88, 659.25, 554.37, 440.0,
];

const HARP_ARPEGGIOS: number[][] = [
  [146.83, 220.0, 293.66, 369.99, 440.0, 587.33], // Dadd9
  [123.47, 185.0, 246.94, 329.63, 369.99, 493.88], // Bm11
  [196.0, 246.94, 293.66, 369.99, 440.0, 587.33], // Gmaj9
  [220.0, 277.18, 329.63, 440.0, 554.37, 659.25], // A6
];

const FLUTE_PHRASES: { notes: number[]; durations: number[] }[] = [
  { notes: [329.63, 392.0, 440.0, 493.88], durations: [1.1, 0.9, 1.3, 1.8] },
  { notes: [587.33, 493.88, 440.0, 392.0], durations: [1.0, 0.85, 1.1, 1.9] },
  { notes: [440.0, 493.88, 659.25, 587.33], durations: [0.95, 1.1, 1.4, 2.0] },
];

const BOWL_FREQS = [146.83, 196.0, 220.0, 261.63];

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeTimers: number[] = [];
  private rainAudio: HTMLAudioElement | null = null;
  private rainMediaNode: MediaElementAudioSourceNode | null = null;
  private currentMode: SoundscapeMode = "silent";
  private currentVolume = DEFAULT_SOUNDSCAPE_VOLUME;

  private scaledGain(volume: number): number {
    const clamped = Math.min(1, Math.max(0, volume));
    return clamped * MASTER_OUTPUT_SCALE;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.scaledGain(this.currentVolume);

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.01;
      this.compressor.release.value = 0.2;

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private clearActiveTimers() {
    for (const id of this.activeTimers) {
      globalThis.clearTimeout(id);
      globalThis.clearInterval(id);
    }
    this.activeTimers = [];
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
        // Ignore already-stopped audio nodes
      }
    }
    this.activeNodes = [];
  }

  private stopRainAudio() {
    if (this.rainAudio) {
      try {
        this.rainAudio.pause();
      } catch {
        // Ignore media pause failures
      }
    }
  }

  private startRainAudio(ctx: AudioContext) {
    if (typeof Audio === "undefined") {
      this.playRainBackup(this.currentVolume);
      return;
    }

    if (!this.rainAudio) {
      const audio = new Audio(RAIN_AUDIO_SRC);
      audio.loop = true;
      audio.preload = "auto";
      audio.onerror = () => {
        if (this.currentMode === "rain") {
          this.playRainBackup(this.currentVolume);
        }
      };
      this.rainAudio = audio;
    }

    if (!this.rainMediaNode && typeof ctx.createMediaElementSource === "function") {
      try {
        this.rainMediaNode = ctx.createMediaElementSource(this.rainAudio);
        const rainBoost = ctx.createGain();
        rainBoost.gain.value = 1.45;
        this.rainMediaNode.connect(rainBoost);
        rainBoost.connect(this.masterGain!);
        this.rainAudio.volume = 1;
      } catch {
        this.rainMediaNode = null;
        this.rainAudio.volume = this.currentVolume;
      }
    } else if (!this.rainMediaNode) {
      this.rainAudio.volume = this.currentVolume;
    }

    void this.rainAudio.play().catch(() => {
      if (this.currentMode === "rain") {
        this.playRainBackup(this.currentVolume);
      }
    });
  }

  private registerTransient(nodes: AudioNode[], driver: OscillatorNode) {
    this.activeNodes.push(...nodes);
    driver.onended = () => {
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      }
      const rm = new Set(nodes);
      this.activeNodes = this.activeNodes.filter((n) => !rm.has(n));
    };
  }

  private createSoftEchoBus(
    ctx: AudioContext,
    delaySeconds = 0.36,
    feedbackAmt = 0.34,
    toneHz = 1600,
    wetLevel = 0.4
  ): GainNode {
    const input = ctx.createGain();
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = delaySeconds;

    const feedback = ctx.createGain();
    feedback.gain.value = feedbackAmt;

    const damp = ctx.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = toneHz;

    const wetGain = ctx.createGain();
    wetGain.gain.value = wetLevel;

    input.connect(this.masterGain!);
    input.connect(delay);
    delay.connect(damp);
    damp.connect(wetGain);
    wetGain.connect(this.masterGain!);
    damp.connect(feedback);
    feedback.connect(delay);

    this.activeNodes.push(input, delay, feedback, damp, wetGain);
    return input;
  }

  private scheduleNote(
    ctx: AudioContext,
    target: AudioNode,
    hz: number,
    delaySec: number,
    attackSec: number,
    decaySec: number,
    peakGain: number,
    wave: OscillatorType = "sine",
    cutoffStartHz = 900,
    cutoffEndHz?: number
  ) {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.value = hz;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoffStartHz, now);
    if (cutoffEndHz && cutoffEndHz < cutoffStartHz) {
      filter.frequency.exponentialRampToValueAtTime(
        cutoffEndHz,
        now + Math.min(0.45, decaySec * 0.5)
      );
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + attackSec);
    env.gain.exponentialRampToValueAtTime(0.0001, now + attackSec + decaySec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(target);

    osc.start(now);
    osc.stop(now + attackSec + decaySec + 0.05);
    this.registerTransient([osc, filter, env], osc);
  }

  private scheduleVibratoFluteNote(
    ctx: AudioContext,
    target: AudioNode,
    hz: number,
    delaySec: number,
    durSec: number
  ) {
    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz * 0.985, start);
    osc.frequency.exponentialRampToValueAtTime(hz, start + 0.14);

    const harmonic = ctx.createOscillator();
    harmonic.type = "sine";
    harmonic.frequency.value = hz * 2;
    const harmonicGain = ctx.createGain();
    harmonicGain.gain.value = 0.04;

    const vibrato = ctx.createOscillator();
    const vibDepth = ctx.createGain();
    vibrato.frequency.value = 4.8;
    vibDepth.gain.value = 3.6;
    vibrato.connect(vibDepth);
    vibDepth.connect(osc.frequency);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1350;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(0.18, start + 0.18);
    env.gain.linearRampToValueAtTime(0.14, start + durSec * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, start + durSec);

    osc.connect(filter);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(env);
    env.connect(target);

    osc.start(start);
    harmonic.start(start);
    vibrato.start(start);
    const end = start + durSec + 0.04;
    osc.stop(end);
    harmonic.stop(end);
    vibrato.stop(end);

    this.registerTransient(
      [osc, harmonic, harmonicGain, vibrato, vibDepth, filter, env],
      osc
    );
  }

  public playRainBackup(volume = this.currentVolume) {
    this.currentMode = "rain";
    this.currentVolume = Math.min(1, Math.max(0, volume));
    this.clearActiveTimers();
    this.clearActiveNodes();

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(
      this.scaledGain(this.currentVolume),
      ctx.currentTime,
      0.06
    );

    const echo = this.createSoftEchoBus(ctx, 0.25, 0.28, 1700, 0.35);
    const dropNotes = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const playDrop = () => {
      if (this.currentMode !== "rain" || !this.ctx) return;
      const hz = dropNotes[Math.floor(Math.random() * dropNotes.length)];
      this.scheduleNote(this.ctx, echo, hz, 0.01, 0.006, 0.45, 0.14, "sine", 1400);
    };
    playDrop();
    const timerId = globalThis.setInterval(playDrop, 260) as unknown as number;
    this.activeTimers.push(timerId);
  }

  public start(mode: SoundscapeMode, volume = this.currentVolume) {
    this.currentMode = mode;
    this.currentVolume = Math.min(1, Math.max(0, volume));
    this.clearActiveTimers();
    this.clearActiveNodes();
    this.stopRainAudio();

    if (mode === "silent") {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.masterGain.gain.setTargetAtTime(
      this.scaledGain(this.currentVolume),
      ctx.currentTime,
      0.06
    );

    if (mode === "rain") {
      this.startRainAudio(ctx);
      return;
    }

    if (mode === "nocturne") {
      const pianoBus = this.createSoftEchoBus(ctx, 0.38, 0.34, 1450, 0.44);
      let phrase = 0;

      const playBar = () => {
        if (this.currentMode !== "nocturne" || !this.ctx) return;
        const voicing =
          FELT_PIANO_VOICINGS[phrase % FELT_PIANO_VOICINGS.length];
        phrase += 1;

        this.scheduleNote(
          this.ctx,
          pianoBus,
          voicing.bass,
          0.02,
          0.04,
          3.4,
          0.22,
          "sine",
          480
        );

        const pick1 =
          voicing.notes[Math.floor(Math.random() * voicing.notes.length)];
        const pick2 =
          voicing.notes[Math.floor(Math.random() * voicing.notes.length)];
        this.scheduleNote(
          this.ctx,
          pianoBus,
          pick1,
          0.55,
          0.03,
          2.6,
          0.16,
          "triangle",
          650
        );
        this.scheduleNote(
          this.ctx,
          pianoBus,
          pick2,
          1.75,
          0.03,
          2.5,
          0.14,
          "triangle",
          620
        );
      };

      playBar();
      const timerId = globalThis.setInterval(playBar, 3200) as unknown as number;
      this.activeTimers.push(timerId);
      return;
    }

    if (mode === "guitar") {
      const guitarBus = this.createSoftEchoBus(ctx, 0.24, 0.22, 1800, 0.24);
      const pattern = [0, 2, 3, 4, 3, 2];
      let chordIdx = 0;
      let stepIdx = 0;

      const pickString = () => {
        if (this.currentMode !== "guitar" || !this.ctx) return;
        const chord = GUITAR_PROGRESSION[chordIdx % GUITAR_PROGRESSION.length];
        const notePos = pattern[stepIdx % pattern.length];
        const hz = chord[notePos];
        const isBass = notePos === 0;
        this.scheduleNote(
          this.ctx,
          guitarBus,
          hz,
          0.01,
          0.008,
          isBass ? 2.1 : 1.45,
          isBass ? 0.24 : 0.16,
          "triangle",
          2300,
          420
        );
        stepIdx += 1;
        if (stepIdx % pattern.length === 0) {
          chordIdx += 1;
        }
      };

      pickString();
      const timerId = globalThis.setInterval(pickString, 420) as unknown as number;
      this.activeTimers.push(timerId);
      return;
    }

    if (mode === "kalimba") {
      const kalimbaBus = this.createSoftEchoBus(ctx, 0.28, 0.25, 2200, 0.3);
      let idx = 0;

      const pluckTine = () => {
        if (this.currentMode !== "kalimba" || !this.ctx) return;
        const hz = KALIMBA_MELODY[idx % KALIMBA_MELODY.length];
        idx += 1;
        this.scheduleNote(
          this.ctx,
          kalimbaBus,
          hz,
          0.01,
          0.004,
          0.95,
          0.22,
          "sine",
          2600
        );
        this.scheduleNote(
          this.ctx,
          kalimbaBus,
          hz * 2,
          0.01,
          0.003,
          0.09,
          0.06,
          "triangle",
          2800
        );
      };

      pluckTine();
      const timerId = globalThis.setInterval(pluckTine, 340) as unknown as number;
      this.activeTimers.push(timerId);
      return;
    }

    if (mode === "harp") {
      const harpBus = this.createSoftEchoBus(ctx, 0.44, 0.38, 1900, 0.46);
      let chordIdx = 0;

      const sweepChord = () => {
        if (this.currentMode !== "harp" || !this.ctx) return;
        const strings = HARP_ARPEGGIOS[chordIdx % HARP_ARPEGGIOS.length];
        chordIdx += 1;
        strings.forEach((hz, i) => {
          this.scheduleNote(
            this.ctx!,
            harpBus,
            hz,
            0.02 + i * 0.085,
            0.015,
            3.6,
            0.13,
            "triangle",
            1900,
            620
          );
        });
      };

      sweepChord();
      const timerId = globalThis.setInterval(sweepChord, 3400) as unknown as number;
      this.activeTimers.push(timerId);
      return;
    }

    if (mode === "flute") {
      const fluteBus = this.createSoftEchoBus(ctx, 0.42, 0.36, 1700, 0.42);
      let phraseIdx = 0;

      const playPhrase = () => {
        if (this.currentMode !== "flute" || !this.ctx) return;
        const phrase = FLUTE_PHRASES[phraseIdx % FLUTE_PHRASES.length];
        phraseIdx += 1;
        let offset = 0.05;
        phrase.notes.forEach((hz, i) => {
          const dur = phrase.durations[i] ?? 1.1;
          this.scheduleVibratoFluteNote(this.ctx!, fluteBus, hz, offset, dur);
          offset += dur * 0.92;
        });
      };

      playPhrase();
      const timerId = globalThis.setInterval(playPhrase, 5800) as unknown as number;
      this.activeTimers.push(timerId);
      return;
    }

    if (mode === "bowls") {
      const bowlBus = this.createSoftEchoBus(ctx, 0.48, 0.42, 1300, 0.48);
      let idx = 0;

      const strikeBowl = () => {
        if (this.currentMode !== "bowls" || !this.ctx) return;
        const baseHz = BOWL_FREQS[idx % BOWL_FREQS.length];
        idx += 1;
        const partials: { ratio: number; amp: number; decay: number }[] = [
          { ratio: 1.0, amp: 0.24, decay: 6.2 },
          { ratio: 2.003, amp: 0.09, decay: 4.5 },
          { ratio: 2.756, amp: 0.045, decay: 3.1 },
        ];
        for (const p of partials) {
          this.scheduleNote(
            this.ctx,
            bowlBus,
            baseHz * p.ratio,
            0.03,
            0.08,
            p.decay,
            p.amp,
            "sine",
            1500
          );
        }
      };

      strikeBowl();
      const timerId = globalThis.setInterval(strikeBowl, 4500) as unknown as number;
      this.activeTimers.push(timerId);
      return;
    }

    if (mode === "amber") {
      const padBus = this.createSoftEchoBus(ctx, 0.42, 0.35, 1200, 0.42);
      let step = 0;

      const playChord = () => {
        if (this.currentMode !== "amber" || !this.ctx) return;
        const chord = PAD_CHORDS[step % PAD_CHORDS.length];
        step += 1;
        chord.forEach((hz, idx) => {
          const detune = idx % 2 === 0 ? 1.0015 : 0.9985;
          this.scheduleNote(
            this.ctx!,
            padBus,
            hz,
            0.03,
            2.2,
            4.8,
            idx === 0 ? 0.16 : 0.085,
            idx === 0 ? "sine" : "triangle",
            740
          );
          this.scheduleNote(
            this.ctx!,
            padBus,
            hz * detune,
            0.08,
            2.4,
            4.6,
            0.055,
            "sine",
            680
          );
        });
      };

      playChord();
      const timerId = globalThis.setInterval(playChord, 5800) as unknown as number;
      this.activeTimers.push(timerId);
    }
  }

  public setVolume(volume: number) {
    this.currentVolume = Math.min(1, Math.max(0, volume));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.scaledGain(this.currentVolume),
        this.ctx.currentTime,
        0.05
      );
    }
    if (this.rainAudio && !this.rainMediaNode) {
      this.rainAudio.volume = this.currentVolume;
    }
  }

  public stop() {
    this.currentMode = "silent";
    this.clearActiveTimers();
    this.clearActiveNodes();
    this.stopRainAudio();
  }
}

export const soundscapeEngine = new AmbientSoundEngine();
