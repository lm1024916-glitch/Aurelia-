export type SoundscapeMode =
  | "silent"
  | "rain"
  | "hearth"
  | "ocean"
  | "forest"
  | "stream"
  | "amber"
  | "nocturne"
  | "brown";

export interface SoundscapeOption {
  id: SoundscapeMode;
  label: string;
  tagline: string;
}

export const SOUNDSCAPE_OPTIONS: SoundscapeOption[] = [
  { id: "silent", label: "Quiet", tagline: "Pure silence" },
  { id: "rain", label: "Rain on Leaves", tagline: "Soft drops & calm storm" },
  { id: "hearth", label: "Cozy Fireplace", tagline: "Warm embers & crackle" },
  { id: "ocean", label: "Ocean Tide", tagline: "Rolling waves & calm ebb" },
  { id: "forest", label: "Morning Grove", tagline: "Breeze & distant birdsong" },
  { id: "stream", label: "Zen Fountain", tagline: "Bubbling brook & bamboo" },
  { id: "amber", label: "Velvet Chords", tagline: "Slow warm synth pads" },
  { id: "nocturne", label: "Felt Piano", tagline: "Sparse calm night notes" },
  { id: "brown", label: "Deep Brown", tagline: "Silky low-warmth blanket" },
];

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

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeTimers: number[] = [];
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

  private createSoftEchoBus(
    ctx: AudioContext,
    delaySeconds = 0.34,
    feedbackAmt = 0.32,
    toneHz = 1700,
    wetLevel = 0.38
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

  private finalizeStereoLoop(
    ctx: AudioContext,
    buffer: AudioBuffer,
    targetRms: number
  ): AudioBuffer {
    const channels = buffer.numberOfChannels ?? 1;
    const len = buffer.length ?? buffer.getChannelData(0).length;
    const fadeSamples = Math.min(
      Math.floor(ctx.sampleRate * 0.3),
      Math.floor(len / 4)
    );

    for (let ch = 0; ch < channels; ch += 1) {
      const data = buffer.getChannelData(ch);
      let mean = 0;
      for (let i = 0; i < len; i += 1) mean += data[i];
      mean /= len;

      let sumSq = 0;
      for (let i = 0; i < len; i += 1) {
        data[i] -= mean;
        sumSq += data[i] * data[i];
      }
      const rms = Math.sqrt(sumSq / len) || 1;
      const scale = Math.min(12, targetRms / rms);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.max(-0.92, Math.min(0.92, data[i] * scale));
      }

      for (let i = 0; i < fadeSamples; i += 1) {
        const t = i / fadeSamples;
        const tailIdx = len - fadeSamples + i;
        const blended = data[i] * t + data[tailIdx] * (1 - t);
        data[i] = blended;
        data[tailIdx] = blended;
      }
    }
    return buffer;
  }

  private createNoiseBuffer(
    ctx: AudioContext,
    type: "pink" | "brown",
    durationSeconds = 5
  ): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * durationSeconds);
    const buffer = ctx.createBuffer(2, len, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      if (type === "brown") {
        let lastOut = 0;
        for (let i = 0; i < len; i += 1) {
          const w = Math.random() * 2 - 1;
          lastOut = (lastOut + 0.022 * w) / 1.022;
          data[i] = lastOut;
        }
      } else {
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        for (let i = 0; i < len; i += 1) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856;
          b4 = 0.55 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.016898;
          data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
          b6 = w * 0.115926;
        }
      }
    }

    return this.finalizeStereoLoop(ctx, buffer, 0.22);
  }

  /** Soft natural rain droplets pattering on leaves & glass */
  private createRainBuffer(ctx: AudioContext): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 8);
    const buffer = ctx.createBuffer(2, len, sr);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);

      // Silky distant rain hush underneath
      let lp = 0;
      for (let i = 0; i < len; i += 1) {
        const w = Math.random() * 2 - 1;
        lp = lp * 0.94 + w * 0.06;
        data[i] = lp * 0.45;
      }

      // 240 distinct soft pattering water droplets per channel
      for (let d = 0; d < 240; d += 1) {
        const start = Math.floor(Math.random() * (len - sr * 0.08));
        const baseFreq = 520 + Math.random() * 1150;
        const dropLen = Math.floor(sr * (0.014 + Math.random() * 0.022));
        const amp = 0.12 + Math.random() * 0.24;
        let phase = 0;
        for (let i = 0; i < dropLen; i += 1) {
          const env = Math.exp(-i / (dropLen * 0.24));
          const freq = baseFreq * (1 + (i / dropLen) * 0.35);
          phase += (2 * Math.PI * freq) / sr;
          data[start + i] += Math.sin(phase) * env * amp;
        }
      }
    }

    return this.finalizeStereoLoop(ctx, buffer, 0.23);
  }

  /** Cozy fireplace: warm woody fire roar + distinct crackles & hollow ember pops */
  private createHearthBuffer(ctx: AudioContext): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 8);
    const buffer = ctx.createBuffer(2, len, sr);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);

      // Deep velvety fire rumble
      let r1 = 0;
      let r2 = 0;
      for (let i = 0; i < len; i += 1) {
        const w = Math.random() * 2 - 1;
        r1 = r1 * 0.985 + w * 0.015;
        r2 = r2 * 0.996 + r1 * 0.008;
        const flicker = 0.8 + 0.2 * Math.sin((2 * Math.PI * 0.7 * i) / sr + ch);
        data[i] = (r1 * 2.2 + r2 * 4.0) * flicker;
      }

      // Crispy short hearth crackles
      for (let c = 0; c < 110; c += 1) {
        const start = Math.floor(Math.random() * (len - sr * 0.03));
        const snapLen = Math.floor(sr * (0.003 + Math.random() * 0.007));
        const amp = 0.16 + Math.random() * 0.28;
        let hpPrev = 0;
        let hpOut = 0;
        for (let i = 0; i < snapLen; i += 1) {
          const w = Math.random() * 2 - 1;
          hpOut = 0.75 * (hpOut + w - hpPrev);
          hpPrev = w;
          const env = Math.exp(-i / (snapLen * 0.25));
          data[start + i] += hpOut * env * amp;
        }
      }

      // Soft warm wooden log thumps / ember pops
      for (let p = 0; p < 24; p += 1) {
        const start = Math.floor(Math.random() * (len - sr * 0.06));
        const popLen = Math.floor(sr * 0.035);
        const hz = 120 + Math.random() * 140;
        const amp = 0.22 + Math.random() * 0.22;
        for (let i = 0; i < popLen; i += 1) {
          const env = Math.exp(-i / (popLen * 0.28));
          data[start + i] +=
            Math.sin((2 * Math.PI * hz * i) / sr) * env * amp;
        }
      }
    }

    return this.finalizeStereoLoop(ctx, buffer, 0.24);
  }

  /** Zen water fountain & brook: upward resonant water bubbles + soft stream */
  private createBrookBuffer(ctx: AudioContext): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 8);
    const buffer = ctx.createBuffer(2, len, sr);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);

      let lp = 0;
      for (let i = 0; i < len; i += 1) {
        const w = Math.random() * 2 - 1;
        lp = lp * 0.91 + w * 0.09;
        data[i] = lp * 0.42;
      }

      // 160 distinct buoyant water bubbles (smooth upward frequency pitch-glide)
      for (let b = 0; b < 160; b += 1) {
        const start = Math.floor(Math.random() * (len - sr * 0.08));
        const fStart = 280 + Math.random() * 440;
        const bubbleLen = Math.floor(sr * (0.025 + Math.random() * 0.03));
        const amp = 0.12 + Math.random() * 0.18;
        let phase = 0;
        for (let i = 0; i < bubbleLen; i += 1) {
          const progress = i / bubbleLen;
          const env = Math.sin(Math.PI * progress);
          const freq = fStart * (1 + progress * 0.75);
          phase += (2 * Math.PI * freq) / sr;
          data[start + i] += Math.sin(phase) * env * amp;
        }
      }
    }

    return this.finalizeStereoLoop(ctx, buffer, 0.23);
  }

  private playVoiceBuffer(
    ctx: AudioContext,
    buffer: AudioBuffer,
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    gainLevel: number,
    target: AudioNode
  ): { src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.value = gainLevel;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);
    src.start();
    this.activeNodes.push(src, filter, gain);
    return { src, filter, gain };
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
    cutoffHz = 900
  ) {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.value = hz;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoffHz;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + attackSec);
    env.gain.exponentialRampToValueAtTime(0.0001, now + attackSec + decaySec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(target);

    osc.start(now);
    osc.stop(now + attackSec + decaySec + 0.05);
    const tracked: AudioNode[] = [osc, filter, env];
    this.activeNodes.push(...tracked);
    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore cleanup errors on closed contexts
      }
      const rm = new Set(tracked);
      this.activeNodes = this.activeNodes.filter((n) => !rm.has(n));
    };
  }

  private scheduleBirdCall(ctx: AudioContext, target: AudioNode) {
    const now = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 2);
    const rootHz = 1850 + Math.random() * 650;

    for (let n = 0; n < notes; n += 1) {
      const start = now + n * (0.14 + Math.random() * 0.08);
      const dur = 0.09 + Math.random() * 0.06;
      const f0 = rootHz * (1 + (Math.random() - 0.5) * 0.18);
      const f1 = f0 * (Math.random() > 0.4 ? 1.24 : 0.84);

      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f1, start + dur);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.11, start + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(env);
      env.connect(target);
      osc.start(start);
      osc.stop(start + dur + 0.03);
      const tracked: AudioNode[] = [osc, env];
      this.activeNodes.push(...tracked);
      osc.onended = () => {
        try {
          osc.disconnect();
          env.disconnect();
        } catch {
          // Ignore cleanup errors on closed contexts
        }
        const rm = new Set(tracked);
        this.activeNodes = this.activeNodes.filter((n) => !rm.has(n));
      };
    }
  }

  public start(mode: SoundscapeMode, volume = this.currentVolume) {
    this.currentMode = mode;
    this.currentVolume = Math.min(1, Math.max(0, volume));
    this.clearActiveTimers();
    this.clearActiveNodes();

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

    if (mode === "brown") {
      const buf = this.createNoiseBuffer(ctx, "brown", 6);
      this.playVoiceBuffer(ctx, buf, "lowpass", 240, 0.6, 1.3, this.masterGain);
      return;
    }

    if (mode === "rain") {
      const echo = this.createSoftEchoBus(ctx, 0.24, 0.24, 1900, 0.28);
      const rainBuf = this.createRainBuffer(ctx);
      this.playVoiceBuffer(ctx, rainBuf, "lowpass", 2200, 0.6, 1.15, echo);
      return;
    }

    if (mode === "hearth") {
      const echo = this.createSoftEchoBus(ctx, 0.14, 0.15, 1400, 0.2);
      const hearthBuf = this.createHearthBuffer(ctx);
      this.playVoiceBuffer(ctx, hearthBuf, "lowpass", 2600, 0.65, 1.25, echo);
      return;
    }

    if (mode === "ocean") {
      // Dynamic ocean waves that crest gently and recede into quiet ebb
      const buf = this.createNoiseBuffer(ctx, "pink", 6);
      const { filter, gain } = this.playVoiceBuffer(
        ctx,
        buf,
        "lowpass",
        640,
        0.55,
        0.56,
        this.masterGain
      );

      const waveFilterLfo = ctx.createOscillator();
      const waveFilterGain = ctx.createGain();
      waveFilterLfo.frequency.value = 0.09; // ~11s wave period
      waveFilterGain.gain.value = 500;
      waveFilterLfo.connect(waveFilterGain);
      waveFilterGain.connect(filter.frequency);
      waveFilterLfo.start();

      const waveAmpLfo = ctx.createOscillator();
      const waveAmpGain = ctx.createGain();
      waveAmpLfo.frequency.value = 0.09;
      waveAmpGain.gain.value = 0.46; // Cycles softly from 0.10 to 1.02
      waveAmpLfo.connect(waveAmpGain);
      waveAmpGain.connect(gain.gain);
      waveAmpLfo.start();

      this.activeNodes.push(
        waveFilterLfo,
        waveFilterGain,
        waveAmpLfo,
        waveAmpGain
      );
      return;
    }

    if (mode === "forest") {
      // Quiet leafy breeze + soft melodic dawn bird chirps through soft delay
      const breezeBuf = this.createNoiseBuffer(ctx, "pink", 6);
      const { filter } = this.playVoiceBuffer(
        ctx,
        breezeBuf,
        "lowpass",
        460,
        0.6,
        0.65,
        this.masterGain
      );
      const swayLfo = ctx.createOscillator();
      const swayGain = ctx.createGain();
      swayLfo.frequency.value = 0.13;
      swayGain.gain.value = 180;
      swayLfo.connect(swayGain);
      swayGain.connect(filter.frequency);
      swayLfo.start();
      this.activeNodes.push(swayLfo, swayGain);

      const birdBus = this.createSoftEchoBus(ctx, 0.28, 0.28, 2200, 0.35);
      this.scheduleBirdCall(ctx, birdBus);
      const timerId = globalThis.setInterval(() => {
        if (this.currentMode !== "forest" || !this.ctx) return;
        this.scheduleBirdCall(this.ctx, birdBus);
      }, 2900) as unknown as number;
      this.activeTimers.push(timerId);
      return;
    }

    if (mode === "stream") {
      const echo = this.createSoftEchoBus(ctx, 0.22, 0.26, 2000, 0.32);
      const brookBuf = this.createBrookBuffer(ctx);
      this.playVoiceBuffer(ctx, brookBuf, "bandpass", 920, 0.5, 1.25, echo);
      // Periodic mellow bamboo water chime
      const triggerBamboo = () => {
        if (this.currentMode !== "stream" || !this.ctx) return;
        const notes = [293.66, 329.63, 440.0, 523.25];
        const hz = notes[Math.floor(Math.random() * notes.length)];
        this.scheduleNote(this.ctx, echo, hz, 0.02, 0.015, 0.65, 0.14, "sine", 1100);
      };
      triggerBamboo();
      const timerId = globalThis.setInterval(triggerBamboo, 3400) as unknown as number;
      this.activeTimers.push(timerId);
      return;
    }

    if (mode === "amber") {
      // Slow, breathing Lo-Fi ambient chord progression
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
      return;
    }

    if (mode === "nocturne") {
      // Sparse, intimate felt-hammer study piano notes with gentle echo
      const pianoBus = this.createSoftEchoBus(ctx, 0.38, 0.34, 1500, 0.45);
      let phrase = 0;

      const playBar = () => {
        if (this.currentMode !== "nocturne" || !this.ctx) return;
        const voicing =
          FELT_PIANO_VOICINGS[phrase % FELT_PIANO_VOICINGS.length];
        phrase += 1;

        // Warm soft bass root note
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

        // Two sparse upper felt notes spaced calmly across the bar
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
  }

  public stop() {
    this.currentMode = "silent";
    this.clearActiveTimers();
    this.clearActiveNodes();
  }
}

export const soundscapeEngine = new AmbientSoundEngine();
