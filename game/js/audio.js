// CRACKLINE GP — fully procedural WebAudio: engine hum, drift crackle,
// pickup chimes, boost whoosh and a finish fanfare. No audio files.
'use strict';

const GameAudio = (() => {
  let ctx = null, master = null, engineOsc = null, engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 70;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(master);
    engineOsc.start();
  }

  function tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, freqFrom, freqTo) {
    if (!ctx) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(freqFrom, ctx.currentTime);
    f.frequency.exponentialRampToValueAtTime(freqTo, ctx.currentTime + dur);
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(master);
    src.start();
  }

  return {
    ensure,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted: () => muted,
    engine(speedRatio, drifting) {
      if (!ctx || !engineOsc) return;
      engineOsc.frequency.value = 65 + speedRatio * 175 + (drifting ? 22 : 0);
      engineGain.gain.value = 0.028 + speedRatio * 0.05;
    },
    engineOff() { if (engineGain) engineGain.gain.value = 0; },
    countdown(final) { tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.16); },
    pickup() { tone(660, 0.12, 'sine', 0.22); tone(990, 0.16, 'sine', 0.22, null, 0.08); },
    coin() { tone(1320, 0.09, 'triangle', 0.16); tone(1760, 0.12, 'triangle', 0.14, null, 0.05); },
    boost() { noise(0.5, 0.3, 400, 2400); tone(220, 0.45, 'sawtooth', 0.1, 660); },
    crackle() { noise(0.09, 0.16, 1800, 500); },
    thud() { tone(90, 0.2, 'sine', 0.35, 45); noise(0.15, 0.2, 300, 90); },
    spin() { tone(700, 0.55, 'triangle', 0.2, 140); },
    patch() { tone(392, 0.14, 'triangle', 0.22); tone(523, 0.14, 'triangle', 0.22, null, 0.1); tone(784, 0.24, 'triangle', 0.22, null, 0.2); },
    lap() { tone(587, 0.16, 'square', 0.13); tone(880, 0.28, 'square', 0.13, null, 0.13); },
    fanfare(win) {
      const notes = win ? [523, 659, 784, 1047, 784, 1047] : [392, 440, 523, 440];
      notes.forEach((f, i) => tone(f, 0.34, 'triangle', 0.24, null, i * 0.16));
    },
  };
})();
