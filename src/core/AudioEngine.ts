/**
 * Web Audio API spatial soundscape & tactile UI micro-interaction synthesizer.
 * Strictly user-gated (muted by default) with clickless exponential gain ramping.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public async toggle(): Promise<boolean> {
    if (!this.ctx) {
      this.initContext();
    }
    if (!this.ctx || !this.masterGain) return false;

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.22 : 0.0001, now, 0.08);

    if (this.enabled) {
      this.playMicroTick(880, 0.06);
    }
    return this.enabled;
  }

  private initContext(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(this.ctx.destination);

    // Subtle warm harmonic pad (C# minor 9th / futuristic Lusion-like room tone)
    this.filterNode = this.ctx.createBiquadFilter();
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.value = 260;
    this.filterNode.Q.value = 1.8;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.16;

    const freqs = [110, 164.81, 220, 277.18];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.filterNode) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (idx - 1.5) * 4;
      osc.connect(this.filterNode);
      osc.start();
    });

    this.filterNode.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
  }

  /** Modulates spatial filter cutoff smoothly from pointer & scroll velocity */
  public updateVelocity(normalizedSpeed: number): void {
    if (!this.enabled || !this.ctx || !this.filterNode) return;
    const clamped = Math.min(1, Math.max(0, normalizedSpeed));
    const targetFreq = 240 + clamped * 920;
    this.filterNode.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.12);
  }

  /** Crisp 90ms crystalline harmonic tick on tactile press or detent */
  public playMicroTick(freq = 660, volume = 0.08): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.075);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Subtle spatial whoosh on seamless route / case-study transitions */
  public playTransitionSweep(opening = true): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 180 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 380 : 160, now + 0.24);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.27);
  }
}
