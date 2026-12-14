import type { BuzzerProfile } from '../shared/types';

class ArcheryAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(10, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(8, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.1, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(1, this.ctx.currentTime);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  public stopAll(): void {
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.activeNodes = [];
  }

  private scheduleSingleBlast(
    ctx: AudioContext,
    startTime: number,
    durationSec: number,
    profile: BuzzerProfile
  ): void {
    if (!this.masterGain) return;

    const env = ctx.createGain();
    env.connect(this.masterGain);

    if (profile === 'whistle') {
      // Official sports pea-whistle simulation with dual-tone & 42Hz trill
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(2820, startTime);
      osc2.frequency.setValueAtTime(2990, startTime);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(42, startTime);
      lfoGain.gain.setValueAtTime(115, startTime);

      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);

      const g1 = ctx.createGain();
      const g2 = ctx.createGain();
      g1.gain.setValueAtTime(0.65, startTime);
      g2.gain.setValueAtTime(0.35, startTime);

      osc1.connect(g1);
      osc2.connect(g2);
      g1.connect(env);
      g2.connect(env);

      env.gain.setValueAtTime(0.001, startTime);
      env.gain.exponentialRampToValueAtTime(1.15, startTime + 0.025);
      env.gain.setValueAtTime(1.1, startTime + Math.max(0.03, durationSec - 0.04));
      env.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

      osc1.start(startTime);
      osc2.start(startTime);
      lfo.start(startTime);
      osc1.stop(startTime + durationSec + 0.02);
      osc2.stop(startTime + durationSec + 0.02);
      lfo.stop(startTime + durationSec + 0.02);
      this.activeNodes.push(osc1, osc2, lfo);
    } else if (profile === 'horn') {
      // World Archery stadium electronic horn
      const freqs = [330, 440, 660];
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, startTime);
      filter.connect(env);

      env.gain.setValueAtTime(0.001, startTime);
      env.gain.exponentialRampToValueAtTime(1.2, startTime + 0.02);
      env.gain.setValueAtTime(1.15, startTime + Math.max(0.03, durationSec - 0.04));
      env.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

      for (const f of freqs) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, startTime);
        g.gain.setValueAtTime(0.38, startTime);
        osc.connect(g);
        g.connect(filter);
        osc.start(startTime);
        osc.stop(startTime + durationSec + 0.02);
        this.activeNodes.push(osc);
      }
    } else if (profile === 'buzzer') {
      // Crisp digital competition buzzer
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'square';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(980, startTime);
      osc2.frequency.setValueAtTime(1960, startTime);

      const g1 = ctx.createGain();
      const g2 = ctx.createGain();
      g1.gain.setValueAtTime(0.55, startTime);
      g2.gain.setValueAtTime(0.25, startTime);

      osc1.connect(g1);
      osc2.connect(g2);
      g1.connect(env);
      g2.connect(env);

      env.gain.setValueAtTime(0.001, startTime);
      env.gain.exponentialRampToValueAtTime(1.05, startTime + 0.012);
      env.gain.setValueAtTime(1.0, startTime + Math.max(0.02, durationSec - 0.02));
      env.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + durationSec + 0.02);
      osc2.stop(startTime + durationSec + 0.02);
      this.activeNodes.push(osc1, osc2);
    } else {
      // Championship athletic bell chime
      const partials = [
        { freq: 880, gain: 0.6 },
        { freq: 1320, gain: 0.35 },
        { freq: 1760, gain: 0.25 },
        { freq: 2640, gain: 0.15 },
      ];
      const decayDuration = Math.max(durationSec, 0.75);
      env.gain.setValueAtTime(0.001, startTime);
      env.gain.exponentialRampToValueAtTime(1.25, startTime + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, startTime + decayDuration);

      for (const p of partials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, startTime);
        g.gain.setValueAtTime(p.gain, startTime);
        osc.connect(g);
        g.connect(env);
        osc.start(startTime);
        osc.stop(startTime + decayDuration + 0.03);
        this.activeNodes.push(osc);
      }
    }
  }

  public playPattern(
    count: 1 | 2 | 3 | 5,
    profile: BuzzerProfile,
    volumePercent: number,
    muted: boolean
  ): void {
    if (muted || volumePercent <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    // Volume curve up to MAX 100% with slight loudness boost via compressor
    const normalized = Math.max(0, Math.min(100, volumePercent)) / 100;
    const gainValue = Math.pow(normalized, 1.4) * 1.4;
    this.masterGain.gain.setValueAtTime(gainValue, ctx.currentTime);

    const baseTime = ctx.currentTime + 0.02;

    if (count === 1) {
      this.scheduleSingleBlast(ctx, baseTime, 0.58, profile);
    } else if (count === 2) {
      this.scheduleSingleBlast(ctx, baseTime, 0.38, profile);
      this.scheduleSingleBlast(ctx, baseTime + 0.58, 0.42, profile);
    } else if (count === 3) {
      this.scheduleSingleBlast(ctx, baseTime, 0.34, profile);
      this.scheduleSingleBlast(ctx, baseTime + 0.52, 0.34, profile);
      this.scheduleSingleBlast(ctx, baseTime + 1.04, 0.52, profile);
    } else if (count === 5) {
      // Emergency 5 rapid whistle blasts per World Archery rules
      for (let i = 0; i < 5; i += 1) {
        this.scheduleSingleBlast(ctx, baseTime + i * 0.34, 0.22, profile);
      }
    }
  }
}

export const audioEngine = new ArcheryAudioEngine();
