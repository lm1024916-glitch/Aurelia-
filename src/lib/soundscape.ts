export type SoundscapeMode = "silent" | "rain" | "forest" | "brown" | "amber";

export const SOUNDSCAPE_OPTIONS: {
  id: SoundscapeMode;
  label: string;
  tagline: string;
}[] = [
  { id: "silent", label: "Quiet", tagline: "Pure silence" },
  { id: "rain", label: "Warm Rain", tagline: "Soft filtered rainfall" },
  { id: "forest", label: "Forest Wind", tagline: "Gentle pine breeze" },
  { id: "brown", label: "Deep Cocoon", tagline: "Velvet brown noise" },
  { id: "amber", label: "Amber Drone", tagline: "Warm calm chords" },
];

class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private currentMode: SoundscapeMode = "silent";
  private currentVolume = 0.35;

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
      this.masterGain.gain.value = this.currentVolume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private clearActiveNodes() {
    for (const node of this.activeNodes) {
      try {
        if ("stop" in node && typeof (node as AudioBufferSourceNode).stop === "function") {
          (node as AudioBufferSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already-stopped audio nodes
      }
    }
    this.activeNodes = [];
  }

  private createNoiseBuffer(ctx: AudioContext, type: "pink" | "brown"): AudioBuffer {
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (type === "brown") {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.2;
      }
      return buffer;
    }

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
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  public start(mode: SoundscapeMode, volume = this.currentVolume) {
    this.currentMode = mode;
    this.currentVolume = volume;
    this.clearActiveNodes();

    if (mode === "silent") {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.masterGain.gain.setTargetAtTime(volume, ctx.currentTime, 0.08);

    if (mode === "brown" || mode === "rain" || mode === "forest") {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(
        ctx,
        mode === "brown" ? "brown" : "pink"
      );
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = mode === "rain" ? "bandpass" : "lowpass";
      filter.frequency.value =
        mode === "brown" ? 280 : mode === "rain" ? 950 : 420;
      filter.Q.value = mode === "rain" ? 0.55 : 0.7;

      const gain = ctx.createGain();
      gain.gain.value = mode === "rain" ? 0.55 : mode === "forest" ? 0.65 : 0.8;

      if (mode === "forest") {
        // Gentle swaying wind LFO
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 210;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
        this.activeNodes.push(lfo, lfoGain);
      }

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start();
      this.activeNodes.push(src, filter, gain);
      return;
    }

    if (mode === "amber") {
      const freqs = [130.81, 196.0, 293.66]; // C3, G3, D4 calm fifths
      freqs.forEach((hz, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? "sine" : "triangle";
        osc.frequency.value = hz;

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 540;

        const oscGain = ctx.createGain();
        oscGain.gain.value = idx === 0 ? 0.14 : 0.06;

        osc.connect(filter);
        filter.connect(oscGain);
        oscGain.connect(this.masterGain!);
        osc.start();
        this.activeNodes.push(osc, filter, oscGain);
      });
    }
  }

  public setVolume(volume: number) {
    this.currentVolume = Math.min(1, Math.max(0, volume));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.currentVolume,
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
