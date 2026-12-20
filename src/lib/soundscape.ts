export type SoundscapeMode =
  | "silent"
  | "rain"
  | "forest"
  | "brown"
  | "amber"
  | "ocean"
  | "cafe"
  | "stream"
  | "binaural";

export interface SoundscapeOption {
  id: SoundscapeMode;
  label: string;
  tagline: string;
}

export const SOUNDSCAPE_OPTIONS: SoundscapeOption[] = [
  { id: "silent", label: "Quiet", tagline: "Pure silence" },
  { id: "rain", label: "Warm Rain", tagline: "Lush steady rainfall" },
  { id: "forest", label: "Forest Wind", tagline: "Swaying pine breeze" },
  { id: "brown", label: "Deep Cocoon", tagline: "Velvet brown noise" },
  { id: "ocean", label: "Ocean Waves", tagline: "Rolling coastal surf" },
  { id: "stream", label: "Woodland Brook", tagline: "Flowing mountain stream" },
  { id: "cafe", label: "Warm Café", tagline: "Cozy ambient murmur" },
  { id: "amber", label: "Amber Drone", tagline: "Warm analog chords" },
  { id: "binaural", label: "Alpha Flow", tagline: "10Hz focus resonance" },
];

export const DEFAULT_SOUNDSCAPE_VOLUME = 0.75;
const MASTER_OUTPUT_SCALE = 1.45;

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private activeNodes: AudioNode[] = [];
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

      // Transparent limiter protects speakers/headphones cleanly at high volume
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

  /**
   * Generates seamless, RMS-normalized, loop-crossfaded noise buffers
   * so speakers/headphones get clear loudness without 3s loop clicks.
   */
  private createNoiseBuffer(
    ctx: AudioContext,
    type: "pink" | "brown" | "white",
    durationSeconds = 4
  ): AudioBuffer {
    const bufferSize = Math.floor(ctx.sampleRate * durationSeconds);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (type === "white") {
      for (let i = 0; i < bufferSize; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    } else if (type === "brown") {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.024 * white) / 1.024;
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
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        b6 = white * 0.115926;
      }
    }

    // Remove DC offset and normalize RMS to an audible, consistent level
    let mean = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      mean += data[i];
    }
    mean /= bufferSize;

    let sumSq = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] -= mean;
      sumSq += data[i] * data[i];
    }
    const rms = Math.sqrt(sumSq / bufferSize) || 1;
    const scale = Math.min(10, 0.24 / rms);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = Math.max(-0.95, Math.min(0.95, data[i] * scale));
    }

    // Crossfade end into start for click-free looping
    const fadeSamples = Math.min(
      Math.floor(ctx.sampleRate * 0.25),
      Math.floor(bufferSize / 4)
    );
    for (let i = 0; i < fadeSamples; i += 1) {
      const t = i / fadeSamples;
      const tailIdx = bufferSize - fadeSamples + i;
      const blended = data[i] * t + data[tailIdx] * (1 - t);
      data[i] = blended;
      data[tailIdx] = blended;
    }

    return buffer;
  }

  private createNoiseVoice(
    ctx: AudioContext,
    noiseType: "pink" | "brown" | "white",
    filterType: BiquadFilterType,
    freq: number,
    q: number,
    gainLevel: number,
    durationSeconds = 4
  ): { src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode } {
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, noiseType, durationSeconds);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.value = gainLevel;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start();
    this.activeNodes.push(src, filter, gain);
    return { src, filter, gain };
  }

  public start(mode: SoundscapeMode, volume = this.currentVolume) {
    this.currentMode = mode;
    this.currentVolume = Math.min(1, Math.max(0, volume));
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
      this.createNoiseVoice(ctx, "brown", "lowpass", 460, 0.7, 1.35);
      return;
    }

    if (mode === "rain") {
      // Layered steady body + warm pattering sheen
      this.createNoiseVoice(ctx, "pink", "bandpass", 1150, 0.45, 0.95);
      this.createNoiseVoice(ctx, "brown", "lowpass", 420, 0.65, 0.65);
      return;
    }

    if (mode === "forest") {
      const { filter } = this.createNoiseVoice(
        ctx,
        "pink",
        "lowpass",
        560,
        0.75,
        1.15
      );
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      this.activeNodes.push(lfo, lfoGain);
      return;
    }

    if (mode === "ocean") {
      // Rhythmic rolling coastal waves (~10s swell cycle)
      const { filter, gain } = this.createNoiseVoice(
        ctx,
        "pink",
        "lowpass",
        680,
        0.6,
        0.75,
        5
      );
      this.createNoiseVoice(ctx, "brown", "lowpass", 260, 0.7, 0.65, 5);

      const waveFilterLfo = ctx.createOscillator();
      const waveFilterGain = ctx.createGain();
      waveFilterLfo.frequency.value = 0.095;
      waveFilterGain.gain.value = 440;
      waveFilterLfo.connect(waveFilterGain);
      waveFilterGain.connect(filter.frequency);
      waveFilterLfo.start();

      const waveAmpLfo = ctx.createOscillator();
      const waveAmpGain = ctx.createGain();
      waveAmpLfo.frequency.value = 0.095;
      waveAmpGain.gain.value = 0.42;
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

    if (mode === "stream") {
      // Flowing woodland creek with lively high water sparkle
      this.createNoiseVoice(ctx, "pink", "bandpass", 720, 0.5, 0.9, 4);
      const { filter } = this.createNoiseVoice(
        ctx,
        "pink",
        "bandpass",
        1950,
        1.1,
        0.55,
        4
      );
      const rippleLfo = ctx.createOscillator();
      const rippleGain = ctx.createGain();
      rippleLfo.frequency.value = 0.42;
      rippleGain.gain.value = 520;
      rippleLfo.connect(rippleGain);
      rippleGain.connect(filter.frequency);
      rippleLfo.start();
      this.activeNodes.push(rippleLfo, rippleGain);
      return;
    }

    if (mode === "cafe") {
      // Cozy low-mid room warmth with gentle conversational cadence
      this.createNoiseVoice(ctx, "brown", "lowpass", 320, 0.65, 0.85, 5);
      const { gain } = this.createNoiseVoice(
        ctx,
        "pink",
        "bandpass",
        620,
        0.85,
        0.85,
        5
      );
      const murmurLfo = ctx.createOscillator();
      const murmurGain = ctx.createGain();
      murmurLfo.frequency.value = 0.65;
      murmurGain.gain.value = 0.16;
      murmurLfo.connect(murmurGain);
      murmurGain.connect(gain.gain);
      murmurLfo.start();
      this.activeNodes.push(murmurLfo, murmurGain);
      return;
    }

    if (mode === "amber") {
      const freqs = [130.81, 196.0, 293.66, 392.0]; // C3, G3, D4, G4 warm open chord
      freqs.forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.value = hz;

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 720;

        const oscGain = ctx.createGain();
        oscGain.gain.value = idx === 0 ? 0.3 : idx === 1 ? 0.18 : 0.1;

        osc.connect(filter);
        filter.connect(oscGain);
        oscGain.connect(this.masterGain!);
        osc.start();
        this.activeNodes.push(osc, filter, oscGain);
      });
      return;
    }

    if (mode === "binaural") {
      // 174Hz / 184Hz stereo alpha tone + gentle warm brown bed
      this.createNoiseVoice(ctx, "brown", "lowpass", 240, 0.7, 0.45, 4);

      const tones: { hz: number; pan: number; gain: number }[] = [
        { hz: 174, pan: -0.65, gain: 0.24 },
        { hz: 184, pan: 0.65, gain: 0.24 },
        { hz: 87, pan: 0, gain: 0.16 },
      ];

      for (const tone of tones) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = tone.hz;

        const oscGain = ctx.createGain();
        oscGain.gain.value = tone.gain;

        if (typeof ctx.createStereoPanner === "function") {
          const panner = ctx.createStereoPanner();
          panner.pan.value = tone.pan;
          osc.connect(oscGain);
          oscGain.connect(panner);
          panner.connect(this.masterGain!);
          this.activeNodes.push(panner);
        } else {
          osc.connect(oscGain);
          oscGain.connect(this.masterGain!);
        }

        osc.start();
        this.activeNodes.push(osc, oscGain);
      }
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
    this.clearActiveNodes();
  }
}

export const soundscapeEngine = new AmbientSoundEngine();
