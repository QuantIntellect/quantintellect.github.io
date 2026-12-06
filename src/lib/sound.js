// A tiny synth for the games. Everything is generated, so there are no audio files to load.
let ctx = null;
let master = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('sound') === 'off';

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function isMuted() {
  return muted;
}

export function setMuted(next) {
  muted = next;
  localStorage.setItem('sound', next ? 'off' : 'on');
  if (master) master.gain.setTargetAtTime(next ? 0 : 0.6, ctx.currentTime, 0.05);
}

/** One short enveloped tone. */
export function blip(freq, { dur = 0.09, type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
  const ac = audio();
  if (!ac || muted) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(env).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const PENTATONIC = [0, 2, 4, 7, 9];
/** Notes that climb a pentatonic scale, so a streak of hits sounds like a melody. */
export function note(step, base = 392) {
  const octave = Math.floor(step / PENTATONIC.length);
  const semis = PENTATONIC[step % PENTATONIC.length] + 12 * Math.min(octave, 2);
  return base * Math.pow(2, semis / 12);
}

/** A soft evolving pad for the 3D piece. Returns a stop function. */
export function drone() {
  const ac = audio();
  if (!ac) return () => {};
  const out = ac.createGain();
  out.gain.value = 0;
  out.gain.setTargetAtTime(0.16, ac.currentTime, 1.2);
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  filter.Q.value = 0.7;
  filter.connect(out).connect(master);

  const lfo = ac.createOscillator();
  const lfoGain = ac.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 240;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();

  const voices = [73.42, 110, 146.83, 164.81].map((f, i) => {
    const o = ac.createOscillator();
    o.type = i % 2 ? 'triangle' : 'sine';
    o.frequency.value = f;
    o.detune.value = (i - 1.5) * 6;
    const g = ac.createGain();
    g.gain.value = i === 0 ? 0.5 : 0.22;
    o.connect(g).connect(filter);
    o.start();
    return o;
  });

  return () => {
    const t = ac.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setTargetAtTime(0, t, 0.25);
    setTimeout(() => {
      voices.forEach((o) => o.stop());
      lfo.stop();
      out.disconnect();
    }, 1200);
  };
}

/** Desert wind: filtered noise whose strength follows `level` (0–1). Returns { set, stop }. */
export function wind() {
  const ac = audio();
  if (!ac) return { set() {}, stop() {} };
  const seconds = 2;
  const buffer = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    // Brown-ish noise: softer and lower than white noise.
    last = (last + (Math.random() * 2 - 1) * 0.02) / 1.02;
    data[i] = last * 3.5;
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 420;
  filter.Q.value = 0.6;
  const out = ac.createGain();
  out.gain.value = 0;
  src.connect(filter).connect(out).connect(master);
  src.start();
  // Slow gusts.
  const lfo = ac.createOscillator();
  const lfoGain = ac.createGain();
  lfo.frequency.value = 0.09;
  lfoGain.gain.value = 180;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();
  return {
    set(level) {
      out.gain.setTargetAtTime(0.05 + level * 0.12, ac.currentTime, 0.6);
    },
    stop() {
      out.gain.cancelScheduledValues(ac.currentTime);
      out.gain.setTargetAtTime(0, ac.currentTime, 0.3);
      setTimeout(() => {
        src.stop();
        lfo.stop();
        out.disconnect();
      }, 1500);
    },
  };
}
