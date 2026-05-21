// Synthesized ambient + UI sounds via WebAudio (no asset deps)
export class GazicityAudio {
  ctx: AudioContext | null = null;
  ambientGain: GainNode | null = null;
  windNode: AudioNode | null = null;
  started = false;
  muted = false;

  ensure() {
    if (this.ctx) return this.ctx;
    const C = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
    this.ctx = new C();
    return this.ctx;
  }

  startAmbient() {
    if (this.started) return;
    const ctx = this.ensure();
    this.started = true;

    // brown noise wind
    const bufferSize = 2 * ctx.sampleRate;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      out[i] = (last + 0.02 * white) / 1.02;
      last = out[i];
      out[i] *= 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass"; filt.frequency.value = 380;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start();
    g.gain.linearRampToValueAtTime(this.muted ? 0 : 0.08, ctx.currentTime + 2);
    this.ambientGain = g;

    // slow drone pad
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = "sine"; osc2.type = "triangle";
    osc1.frequency.value = 55; osc2.frequency.value = 82.5;
    const pg = ctx.createGain(); pg.gain.value = 0;
    osc1.connect(pg); osc2.connect(pg); pg.connect(ctx.destination);
    osc1.start(); osc2.start();
    pg.gain.linearRampToValueAtTime(this.muted ? 0 : 0.04, ctx.currentTime + 3);
  }

  click() {
    if (this.muted) return;
    const ctx = this.ensure();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square"; o.frequency.value = 660;
    g.gain.value = 0.08;
    o.connect(g).connect(ctx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
    o.stop(ctx.currentTime + 0.09);
  }

  hover() {
    if (this.muted) return;
    const ctx = this.ensure();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine"; o.frequency.value = 1200;
    g.gain.value = 0.03;
    o.connect(g).connect(ctx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
    o.stop(ctx.currentTime + 0.13);
  }

  achievement() {
    if (this.muted) return;
    const ctx = this.ensure();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle"; o.frequency.value = n;
      g.gain.value = 0;
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.08);
      g.gain.linearRampToValueAtTime(0.07, ctx.currentTime + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.08 + 0.5);
      o.stop(ctx.currentTime + i * 0.08 + 0.55);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.linearRampToValueAtTime(this.muted ? 0 : 0.08, this.ctx.currentTime + 0.3);
    }
    return this.muted;
  }
}

export const audio = new GazicityAudio();
