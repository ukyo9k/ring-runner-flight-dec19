// audio.js — engine, wind and chimes synthesised live with WebAudio.
// No audio files; the engine note tracks throttle and airspeed.

export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, wind = null, windGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return false; }
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    // Wind: filtered noise whose level follows airspeed.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    wind = ctx.createBufferSource();
    wind.buffer = buffer; wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 900;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();
    return true;
  }

  function tone(freq, at, dur, type = 'sine', gain = 0.16) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    const t0 = ctx.currentTime + at;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (muted && engineGain) { engineGain.gain.value = 0; windGain.gain.value = 0; } return muted; },
    update(plane, flying) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(52 + plane.throttle * 88 + plane.speed * 0.22, t, 0.08);
      engineGain.gain.setTargetAtTime(flying && plane.fuel > 0 ? 0.028 + plane.throttle * 0.05 : 0, t, 0.12);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.075, plane.speed / 1600) : 0, t, 0.2);
    },
    ringChime() { tone(880, 0, 0.35); tone(1318, 0.09, 0.45); },
    warningBeep() { tone(1180, 0, 0.14, 'square', 0.05); },
    touchdown() { tone(120, 0, 0.3, 'triangle', 0.22); tone(660, 0.12, 0.4); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.14, 0.55, 'triangle', 0.18)); },
    crash() { tone(70, 0, 0.8, 'sawtooth', 0.25); tone(48, 0.08, 1.0, 'triangle', 0.25); },
  };
}
