export type MusicMood = 'off' | 'explore' | 'combat' | 'boss';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  public musicEnabled = true;
  private currentMood: MusicMood = 'explore';
  private musicTimer: number | null = null;
  private beatStep = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gain = 0.08,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  public setMusicMood(mood: MusicMood) {
    this.currentMood = mood;
  }

  public startAdaptiveMusic() {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    const exploreScale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    const combatScale = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0];
    const bossScale = [146.83, 164.81, 174.61, 220.0, 233.08, 293.66];

    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.musicEnabled || this.currentMood === 'off') return;
      if (!this.ctx || this.ctx.state !== 'running') return;
      const step = this.beatStep++;
      if (this.currentMood === 'explore') {
        if (step % 2 === 0) {
          const n = exploreScale[(step * 3) % exploreScale.length];
          this.tone(n, n * 0.995, 0.55, 'sine', 0.016);
        }
      } else if (this.currentMood === 'combat') {
        const n = combatScale[(step * 2) % combatScale.length];
        this.tone(n * 0.5, n * 0.49, 0.22, 'triangle', 0.02);
        if (step % 4 === 0) this.tone(95, 52, 0.14, 'sine', 0.028);
      } else if (this.currentMood === 'boss') {
        const n = bossScale[(step * 5) % bossScale.length];
        this.tone(n, n * 0.98, 0.25, 'sawtooth', 0.016);
        if (step % 2 === 0) this.tone(72, 38, 0.18, 'triangle', 0.036);
      }
    }, 340);
  }

  public stopAdaptiveMusic() {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playJump() {
    this.tone(240, 520, 0.12, 'triangle', 0.085);
  }

  playStep() {
    this.tone(110, 75, 0.04, 'triangle', 0.022);
  }

  playDash() {
    this.tone(360, 140, 0.14, 'sine', 0.065);
  }

  playParry() {
    this.tone(980, 1480, 0.16, 'triangle', 0.11);
    this.tone(1420, 880, 0.22, 'sine', 0.08, 0.03);
  }

  playSkill(heavy = false) {
    this.tone(heavy ? 180 : 420, heavy ? 70 : 880, heavy ? 0.28 : 0.18, 'sawtooth', 0.07);
    this.tone(heavy ? 640 : 720, 260, 0.22, 'triangle', 0.06, 0.03);
  }

  playUltimate() {
    [261.63, 329.63, 392.0, 523.25].forEach((n, idx) => {
      this.tone(n, n * 1.15, 0.28, 'sawtooth', 0.055, idx * 0.05);
    });
  }

  playLevelUp() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      this.tone(n, n, 0.24, 'triangle', 0.095, idx * 0.08);
    });
  }

  playBossRoar() {
    this.tone(140, 55, 0.45, 'sawtooth', 0.09);
    this.tone(95, 42, 0.52, 'triangle', 0.11, 0.06);
  }

  playCheckpoint() {
    this.tone(523.25, 523.25, 0.12, 'sine', 0.09, 0);
    this.tone(659.25, 659.25, 0.14, 'sine', 0.09, 0.07);
    this.tone(783.99, 783.99, 0.22, 'sine', 0.1, 0.14);
  }

  playCoin() {
    this.tone(987.77, 1318.5, 0.14, 'sine', 0.08);
  }

  playBoost() {
    this.tone(330, 880, 0.22, 'sawtooth', 0.05);
  }

  playOof() {
    this.tone(310, 145, 0.18, 'triangle', 0.11, 0);
    this.tone(190, 82, 0.24, 'sawtooth', 0.07, 0.05);
  }

  playSword() {
    this.tone(620, 210, 0.11, 'triangle', 0.065);
  }

  playBlaster() {
    this.tone(880, 240, 0.14, 'square', 0.05);
  }

  playEquip() {
    this.tone(420, 580, 0.06, 'sine', 0.05);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.tone(n, n, 0.22, 'triangle', 0.1, idx * 0.09));
  }
}

export const soundEngine = new SoundEngine();
