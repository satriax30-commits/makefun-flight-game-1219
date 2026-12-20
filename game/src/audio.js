// Lanternwing Post — sound: a tiny procedural synth. No audio files, no
// network: the engine hum is an oscillator, the ring chime and the landing
// bell are short envelopes. The context is created on the first user
// gesture, so screenshot runs stay silent.

export function createAudio() {
  const audio = {
    ctx: null,
    engine: null,
    engineGain: null,
    muted: false,
    ensure() {
      if (this.ctx) return;
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        this.engineGain.connect(this.ctx.destination);
        this.engine = this.ctx.createOscillator();
        this.engine.type = 'sawtooth';
        this.engine.frequency.value = 55;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        this.engine.connect(filter);
        filter.connect(this.engineGain);
        this.engine.start();
      } catch {
        this.ctx = null;
      }
    },
    /** Engine hum follows throttle and speed. */
    setEngine(throttle, speed) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      this.engineGain.gain.setTargetAtTime(0.05 + throttle * 0.05, t, 0.2);
      this.engine.frequency.setTargetAtTime(42 + throttle * 38 + speed * 0.12, t, 0.2);
    },
    /** A short two-note chime for a ring or a delivery. */
    chime() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      for (const [offset, freq] of [[0, 660], [0.09, 880]]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t + offset);
        gain.gain.exponentialRampToValueAtTime(0.18, t + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.5);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t + offset);
        osc.stop(t + offset + 0.55);
      }
    },
    /** A low bell for a landing. */
    bell() {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 392;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.2);
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.engineGain) this.engineGain.gain.value = this.muted ? 0 : 0.05;
      return this.muted;
    },
  };
  return audio;
}
