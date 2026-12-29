// Aurora Curling — synthesized sound: granite clacks, ice rumble,
// sweeping swishes and a small chime for scoring. No audio files,
// everything is generated with WebAudio after the first user gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    // Looping filtered noise for the stone rumbling over pebbled ice.
    const buffer = this.noiseBuffer(2);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.slideGain = this.ctx.createGain();
    this.slideGain.gain.value = 0;
    source.connect(filter).connect(this.slideGain).connect(this.ctx.destination);
    source.start();
  }

  noiseBuffer(seconds) {
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  setSlideLevel(level) {
    if (!this.ctx || !this.slideGain) return;
    const target = this.muted ? 0 : Math.min(0.16, level);
    this.slideGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  clack(strength = 0.6) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900 + strength * 700, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.07);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22 * strength + 0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  sweepSwish() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer(0.22);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1500, now);
    filter.frequency.exponentialRampToValueAtTime(700, now + 0.2);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    source.connect(filter).connect(gain).connect(this.ctx.destination);
    source.start(now);
  }

  release() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  scoreChime(good) {
    if (!this.ctx || this.muted) return;
    const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
    notes.forEach((freq, i) => {
      const start = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.55);
    });
  }
}
