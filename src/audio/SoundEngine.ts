import type { Sector, WorldEventKind } from '../core';

// Lydian / C-major pentatonic scale for harmonious ascending feedback.
const PENTATONIC_SCALE = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.0, // G4
  440.0, // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
] as const;

const SEQUENCE_RESET_MS = 1800;

interface AudioContextConstructor {
  new (): AudioContext;
}

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as Window & {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

export function getAmbientToneForWorldY(worldY: number): number {
  // Deepest roots: warm low tonic; Canopy space: airy crystalline higher pitch.
  if (worldY > 3400) return 55.0; // A1 — Fissura Cósmica
  if (worldY > 2700) return 61.74; // B1 — Manto Etéreo
  if (worldY > 2050) return 65.41; // C2 — Veios de Magma
  if (worldY > 1380) return 73.42; // D2 — Aquífero Cristalino
  if (worldY > 718) return 82.41; // E2 — Gruta Micelial
  if (worldY > 0) return 98.0; // G2 — Solo Fértil
  if (worldY > -360) return 110.0; // A2 — Sub-bosque
  if (worldY > -680) return 130.81; // C3 — Copa das Nuvens
  if (worldY > -1020) return 146.83; // D3 — Estratosfera
  if (worldY > -1360) return 164.81; // E3 — Termosfera
  if (worldY > -1720) return 196.0; // G3 — Órbita Baixa
  return 220.0; // A3 — Coroa Estelar
}

interface AmbientNodes {
  oscA: OscillatorNode;
  oscB: OscillatorNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  filter: BiquadFilterNode;
  masterGain: GainNode;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private ambient: AmbientNodes | null = null;
  private sequenceStep = 0;
  private lastUpgradeAt = 0;

  private getOrCreateContext(): AudioContext | null {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) {
      return null;
    }
    try {
      if (!this.ctx) {
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private ensureContext(volume: number, muted: boolean): AudioContext | null {
    if (muted || volume <= 0.001) {
      return null;
    }
    return this.getOrCreateContext();
  }

  unlock(): void {
    this.getOrCreateContext();
  }

  playPulse(sector: Sector, volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const startFreq = sector === 'roots' ? 190 : sector === 'trunk' ? 290 : 480;
    const endFreq = sector === 'roots' ? 320 : sector === 'trunk' ? 520 : 780;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.09);

    const peak = Math.min(0.18, volume * 0.16);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playUpgrade(volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const nowMs = Date.now();
    if (nowMs - this.lastUpgradeAt > SEQUENCE_RESET_MS) {
      this.sequenceStep = 0;
    } else {
      this.sequenceStep = (this.sequenceStep + 1) % PENTATONIC_SCALE.length;
    }
    this.lastUpgradeAt = nowMs;

    const freq = PENTATONIC_SCALE[this.sequenceStep]!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.01, now + 0.12);

    const peak = Math.min(0.16, volume * 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playMilestone(volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const notes = [392.0, 523.25, 659.25, 783.99];
    const now = ctx.currentTime;
    const peak = Math.min(0.15, volume * 0.13);

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  playUnlock(volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const notes = [261.63, 329.63, 392.0, 523.25];
    const now = ctx.currentTime;
    const peak = Math.min(0.14, volume * 0.12);

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  }

  playBarrierBreak(volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;

    // Resonant sub-bass impact
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.45);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.exponentialRampToValueAtTime(Math.min(0.24, volume * 0.22), now + 0.025);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.58);

    // Expanding luminous major-9th chord
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.5);
    filter.connect(ctx.destination);

    const chord = [196.0, 293.66, 392.0, 493.88, 587.33];
    const peak = Math.min(0.09, volume * 0.08);
    chord.forEach((freq, idx) => {
      const start = now + 0.05 + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.05);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + 1.08);
    });
  }

  playGuardianActivate(sector: Sector, volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const notes =
      sector === 'roots'
        ? [196.0, 293.66, 392.0]
        : sector === 'trunk'
          ? [261.63, 392.0, 523.25]
          : [392.0, 523.25, 659.25];
    const peak = Math.min(0.14, volume * 0.12);

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = sector === 'canopy' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * 0.98, start);
      osc.frequency.exponentialRampToValueAtTime(freq, start + 0.08);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.44);
    });
  }

  playSymphony(tier: 2 | 3, volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(tier === 3 ? 3200 : 1900, now + 0.65);
    filter.frequency.exponentialRampToValueAtTime(520, now + 1.9);
    filter.connect(ctx.destination);

    // Bass (Roots) + Mid (Trunk) + High Shimmer (Canopy)
    const freqs =
      tier === 3
        ? [130.81, 196.0, 261.63, 329.63, 392.0, 523.25, 659.25]
        : [196.0, 261.63, 329.63, 392.0];
    const peak = Math.min(0.09, (volume * 0.1) / Math.max(1, freqs.length * 0.35));

    freqs.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.85);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + 1.9);
    });
  }

  playEventSpawn(volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const notes = [659.25, 987.77]; // E5 -> B5 gentle wind chime
    const peak = Math.min(0.11, volume * 0.09);

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  playEventCatch(
    kind: WorldEventKind,
    step: number,
    totalSteps: number,
    volume: number,
    muted: boolean,
  ): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const peak = Math.min(0.15, volume * 0.13);

    if (kind === 'resonance_node' && step < totalSteps) {
      const base = PENTATONIC_SCALE[Math.min(PENTATONIC_SCALE.length - 1, 2 + step * 2)]!;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.03, now + 0.15);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.34);
      return;
    }

    // Crystalline bell + octave harmonic
    const bellBase =
      kind === 'dew_comet' ? 587.33 : kind === 'resonance_node' ? 523.25 : 440.0;
    const notes = [bellBase, bellBase * 1.5, bellBase * 2];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak * (idx === 2 ? 0.65 : 1), start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.68);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.72);
    });
  }

  syncAmbient(ambientVolume: number, muted: boolean, zoneToneHz = 110): void {
    const shouldPlay = !muted && ambientVolume > 0.001;
    if (!shouldPlay) {
      if (this.ambient && this.ctx) {
        this.ambient.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
      }
      return;
    }

    if (!this.ctx) {
      return; // Wait until user gesture creates context.
    }
    if (this.ctx.state === 'suspended') {
      return;
    }

    if (!this.ambient) {
      try {
        const ctx = this.ctx;
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const masterGain = ctx.createGain();

        oscA.type = 'sine';
        oscB.type = 'triangle';
        oscA.frequency.setValueAtTime(zoneToneHz, ctx.currentTime);
        oscB.frequency.setValueAtTime(zoneToneHz * 1.498, ctx.currentTime); // Gentle fifth

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(240, ctx.currentTime);
        filter.Q.setValueAtTime(1.2, ctx.currentTime);

        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.12, ctx.currentTime); // Slow organic breathing
        lfoGain.gain.setValueAtTime(95, ctx.currentTime);

        masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);

        oscA.connect(filter);
        oscB.connect(filter);
        filter.connect(masterGain);
        masterGain.connect(ctx.destination);

        oscA.start();
        oscB.start();
        lfo.start();

        this.ambient = { oscA, oscB, lfo, lfoGain, filter, masterGain };
      } catch {
        return;
      }
    }

    const now = this.ctx.currentTime;
    const clampedVol = Math.max(0, Math.min(1, ambientVolume)) * 0.055;
    this.ambient.oscA.frequency.setTargetAtTime(zoneToneHz, now, 0.85);
    this.ambient.oscB.frequency.setTargetAtTime(zoneToneHz * 1.498, now, 0.85);
    this.ambient.masterGain.gain.setTargetAtTime(clampedVol, now, 0.45);
  }

  playPollination(volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + 1.1);
    filter.frequency.exponentialRampToValueAtTime(640, now + 2.6);
    filter.connect(ctx.destination);

    // Ethereal autumn chord progression
    const notes = [196.0, 246.94, 293.66, 392.0, 493.88, 587.33, 783.99];
    const peak = Math.min(0.085, volume * 0.08);
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.006, start + 1.6);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.2);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + 2.25);
    });
  }

  playAchievement(volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const peak = Math.min(0.11, volume * 0.1);
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  playStellarSeed(volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(3600, now + 1.2);
    filter.frequency.exponentialRampToValueAtTime(720, now + 2.8);
    filter.connect(ctx.destination);

    const chord = [196.0, 293.66, 392.0, 493.88, 587.33, 783.99, 1046.5];
    const peak = Math.min(0.09, volume * 0.085);
    chord.forEach((freq, idx) => {
      const start = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq * 0.99, start);
      osc.frequency.exponentialRampToValueAtTime(freq, start + 0.25);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.6);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + 2.65);
    });
  }

  playAwakeningPulse(step: 1 | 2 | 3 | 4 | 5, volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const cutoff = 600 + step * 520;
    filter.frequency.setValueAtTime(cutoff * 0.5, now);
    filter.frequency.exponentialRampToValueAtTime(cutoff, now + 0.25);
    filter.frequency.exponentialRampToValueAtTime(480, now + 1.4);
    filter.connect(ctx.destination);

    // Ascending harmonic crescendo matching the 5 planetary fragments
    const roots = [196.0, 220.0, 261.63, 293.66, 329.63];
    const base = roots[step - 1] ?? 261.63;
    const freqs = [base, base * 1.5, base * 2, base * 2.5];
    const peak = Math.min(0.11, (0.045 + step * 0.014) * volume);

    freqs.forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : idx === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.35);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + 1.4);
    });
  }

  playAwakeningFinale(volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }
    const now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260, now);
    filter.frequency.exponentialRampToValueAtTime(4800, now + 1.6);
    filter.frequency.exponentialRampToValueAtTime(900, now + 4.2);
    filter.connect(ctx.destination);

    const freqs = [130.81, 196.0, 261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    const peak = Math.min(0.085, volume * 0.075);
    freqs.forEach((freq, idx) => {
      const start = now + idx * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 3 ? 'sawtooth' : idx < 6 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 4.0);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + 4.1);
    });
  }

  playTranscendence(volume: number, muted: boolean): void {
    const ctx = this.ensureContext(volume, muted);
    if (!ctx) {
      return;
    }
    const now = ctx.currentTime;
    const notes = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51];
    const peak = Math.min(0.11, volume * 0.1);
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * 0.96, start);
      osc.frequency.exponentialRampToValueAtTime(freq, start + 0.18);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.55);
    });
  }

  stopAmbient(): void {
    if (!this.ambient) {
      return;
    }
    try {
      this.ambient.oscA.stop();
      this.ambient.oscB.stop();
      this.ambient.lfo.stop();
      this.ambient.oscA.disconnect();
      this.ambient.oscB.disconnect();
      this.ambient.lfo.disconnect();
      this.ambient.filter.disconnect();
      this.ambient.masterGain.disconnect();
    } catch {
      // Ignore already-stopped nodes.
    }
    this.ambient = null;
  }
}

export const soundEngine = new SoundEngine();
