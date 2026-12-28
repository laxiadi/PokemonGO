// 100% Procedural Web Audio API sound effects & Pokémon synth cries (zero external audio files)

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    delaySec = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + durationSec);
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.02);
  }

  playThrow() {
    this.playTone(280, 740, 0.18, 'triangle', 0.12);
  }

  playWobble() {
    this.playTone(240, 310, 0.11, 'sine', 0.1);
    this.playTone(310, 220, 0.12, 'sine', 0.08, 0.11);
  }

  playCatchSuccess() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, n * 1.01, 0.22, 'triangle', 0.14, i * 0.11));
  }

  playEscape() {
    this.playTone(420, 160, 0.22, 'sawtooth', 0.1);
  }

  playAttack(isCharged = false) {
    if (isCharged) {
      this.playTone(180, 880, 0.28, 'sawtooth', 0.14);
      this.playTone(620, 120, 0.32, 'square', 0.1, 0.16);
    } else {
      this.playTone(340, 150, 0.1, 'triangle', 0.1);
    }
  }

  playSpinStop() {
    [440, 554, 659, 880].forEach((f, idx) => this.playTone(f, f, 0.12, 'sine', 0.1, idx * 0.06));
  }

  playEvolve() {
    const scale = [392, 440, 494, 523, 587, 659, 784, 1046];
    scale.forEach((f, idx) => this.playTone(f, f * 1.02, 0.16, 'triangle', 0.13, idx * 0.09));
  }

  playPokemonCry(speciesId: number) {
    // Deterministic melodic synth cry derived from Pokédex ID
    const base = 220 + ((speciesId * 37) % 360);
    const wave: OscillatorType = speciesId % 3 === 0 ? 'sawtooth' : speciesId % 2 === 0 ? 'triangle' : 'square';
    this.playTone(base, base * 1.35, 0.14, wave, 0.1);
    this.playTone(base * 1.35, base * 0.85, 0.2, wave, 0.09, 0.14);
  }

  playShinySparkle() {
    // Iconic shimmering ascending crystalline arpeggio for Shiny Pokémon encounters!
    const notes = [880, 1108.73, 1318.51, 1760, 2217.46, 2637.02];
    notes.forEach((f, idx) => {
      this.playTone(f, f * 1.015, 0.28, 'sine', 0.11, idx * 0.065);
      this.playTone(f * 1.5, f * 1.51, 0.16, 'triangle', 0.05, idx * 0.065 + 0.02);
    });
  }

  playCurveSpin() {
    this.playTone(420, 680, 0.09, 'sine', 0.05);
  }

  playBallOpen() {
    this.playTone(540, 1280, 0.16, 'triangle', 0.13);
    this.playTone(980, 380, 0.24, 'sine', 0.1, 0.14);
  }

  playBallBounce() {
    this.playTone(190, 95, 0.09, 'triangle', 0.11);
  }

  playCatchClick() {
    this.playTone(1180, 1560, 0.08, 'sine', 0.13);
    this.playTone(1560, 2093, 0.14, 'triangle', 0.12, 0.06);
  }
}

export const soundFx = new SoundEngine();
