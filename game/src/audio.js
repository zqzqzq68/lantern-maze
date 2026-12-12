// All sound is synthesised with WebAudio — no audio files, no network.
// A soft pluck for steps, a chime for keys, a low toll for the gate.
export class LanternAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.ambientTimer = null;
  }

  ensure() {
    if (!this.context) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) this.context = new Ctor();
    }
    if (this.context && this.context.state === "suspended") this.context.resume();
    return this.context;
  }

  tone(freq, seconds, type = "sine", gain = 0.12, slideTo = null) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  step(sprinting) { this.tone(sprinting ? 210 : 170, 0.07, "triangle", 0.035, 120); }
  bump() { this.tone(90, 0.1, "square", 0.05, 60); }
  key() { this.tone(880, 0.18, "sine", 0.12); setTimeout(() => this.tone(1318, 0.3, "sine", 0.12), 90); }
  flask() { this.tone(520, 0.25, "sine", 0.1, 780); }
  chalk() { this.tone(1400, 0.05, "square", 0.03, 900); }
  flare() { this.tone(300, 0.5, "sawtooth", 0.05, 1500); }
  crack() { this.tone(140, 0.3, "square", 0.14, 45); }
  snare() { this.tone(660, 0.35, "sawtooth", 0.1, 180); }
  wispHit() { this.tone(1100, 0.6, "sine", 0.14, 220); }
  gateLocked() { this.tone(196, 0.3, "triangle", 0.12); setTimeout(() => this.tone(147, 0.4, "triangle", 0.12), 140); }
  gateOpen() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.45, "sine", 0.12), i * 130)); }
  levelClear() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, "triangle", 0.13), i * 140)); }
  oilOut() { this.tone(440, 1.1, "sine", 0.13, 110); }
  click() { this.tone(700, 0.06, "triangle", 0.06); }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
