'use strict';
/* audio.js: every sound synthesised with WebAudio — granite clack,
   slide rumble that rises while sweeping, club chimes, crowd swell. */

const AudioBox = {
  ac: null, muted: false, slideGain: null, noiseBuf: null,
  ensure() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try {
      this.ac = new (window.AudioContext || window.webkitAudioContext)();
      const len = this.ac.sampleRate * 2;
      const buf = this.ac.createBuffer(1, len, this.ac.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3.2; }
      this.noiseBuf = buf;
      const src = this.ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = this.ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
      this.slideGain = this.ac.createGain(); this.slideGain.gain.value = 0;
      src.connect(lp).connect(this.slideGain).connect(this.ac.destination);
      src.start();
    } catch (e) { /* silent club */ }
  },
  setSlide(level, sweeping) {
    if (!this.ac || !this.slideGain) return;
    const t = this.ac.currentTime;
    this.slideGain.gain.setTargetAtTime(this.muted ? 0 : clamp(level, 0, 0.16) * (sweeping ? 1.7 : 1), t, 0.08);
  },
  clack(vol) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(1900 + Math.random() * 500, t);
    o.frequency.exponentialRampToValueAtTime(640, t + 0.07);
    g.gain.setValueAtTime(clamp(vol, 0.02, 0.5), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(g).connect(this.ac.destination); o.start(t); o.stop(t + 0.12);
    const n = this.ac.createBufferSource(); n.buffer = this.noiseBuf;
    const hp = this.ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
    const ng = this.ac.createGain();
    ng.gain.setValueAtTime(clamp(vol, 0.02, 0.4) * 0.7, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(hp).connect(ng).connect(this.ac.destination); n.start(t); n.stop(t + 0.06);
  },
  tone(freq, dur, vol, type) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ac.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  chime(win) { [523, 659, 784, win ? 1047 : 392].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 0.12, 'triangle'), i * 130)); },
  crowdSwell() {
    if (!this.ac || this.muted || !this.noiseBuf) return;
    const t = this.ac.currentTime;
    const n = this.ac.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const bp = this.ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    n.connect(bp).connect(g).connect(this.ac.destination);
    n.start(t); n.stop(t + 1.9);
  },
  click() { this.tone(880, 0.06, 0.06, 'square'); },
};
