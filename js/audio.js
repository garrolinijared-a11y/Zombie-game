// Every sound is synthesised, so there are no audio files to download.
import { settings } from './save.js';
let ctx, out, noise, last = {};
export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  if (!ctx) {
    ctx = new AC();
    out = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = 0.55; out.connect(g); g.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export const suspend = () => { if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); };
function ready(id, gap) {
  if (!ctx || !settings.sound || ctx.state !== 'running') return false;
  const t = ctx.currentTime; if (t - (last[id] ?? -9) < gap) return false; last[id] = t; return true;
}
function burst(vol, dur, freq, type = 'lowpass', delay = 0, endFreq = freq * 0.3) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5, dur + 0.02);
}
function tone(vol, dur, f0, f1, type = 'sine', delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
const GUN = { pistol: [0.5, 0.16, 3200, 170], smg: [0.36, 0.1, 4200, 210], shotgun: [0.9, 0.34, 2000, 95], rifle: [0.55, 0.17, 3600, 130], lmg: [0.6, 0.19, 2600, 110] };
// The bed under everything: wind, a low drone, rain, and your own heartbeat when you are nearly dead.
let bed;
export function ambience(on, under, rain, dying) {
  if (!ctx || ctx.state !== 'running') return; on = on && settings.sound;
  if (!bed) {
    const loop = (type, f, q) => { const s = ctx.createBufferSource(), F = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.value = 0; s.connect(F); F.connect(g); g.connect(out); s.start(); return { F, g }; };
    const d = ctx.createGain(); d.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.frequency.value = 220; for (const f of [41.2, 43.7, 61.9]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); } lp.connect(d); d.connect(out);
    bed = { wind: loop('bandpass', 380, 1.4), rain: loop('highpass', 2400, 0.3), d, beat: 0, cry: 12 };
  }
  const t = ctx.currentTime, set = (g, v) => g.gain.setTargetAtTime(on ? v : 0, t, 0.5); set(bed.wind.g, under ? 0.03 : 0.1 + 0.05 * Math.sin(t * 0.4)); bed.wind.F.frequency.setTargetAtTime(under ? 150 : 380 + 170 * Math.sin(t * 0.23) + 90 * Math.sin(t * 0.71), t, 0.4); set(bed.rain.g, rain ? (under ? 0.01 : 0.055) : 0); set({ gain: bed.d.gain }, under ? 0.09 : 0.055);
  if (!on) return; if (dying && t > bed.beat) { bed.beat = t + 0.85; tone(0.7, 0.13, 62, 38); tone(0.5, 0.15, 55, 34, 'sine', 0.2); }
  if (t > bed.cry) { bed.cry = t + 14 + Math.random() * 22; if (bed.cried) voice(0.05, 1.6, 330, 180, 900); bed.cried = true; } // something, a long way off
}
// a throat: rough sawtooth through a moving formant, plus breath
function voice(vol, dur, f0, f1, form) {
  const t = ctx.currentTime, o = ctx.createOscillator(), w = ctx.createOscillator(), wg = ctx.createGain(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
  w.type = 'square'; w.frequency.value = 23 + Math.random() * 14; wg.gain.value = f0 * 0.22; w.connect(wg); wg.connect(o.frequency); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(form, t); f.frequency.linearRampToValueAtTime(form * 0.55, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * 3, t + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(f); f.connect(g); g.connect(out); o.start(t); w.start(t); o.stop(t + dur); w.stop(t + dur); burst(vol * 0.7, dur * 0.8, form * 1.5, 'bandpass');
}
export const sfx = {
  scream(dist) { if (ready('scream', 1.1)) voice(0.34 / (1 + dist * 0.09), 0.9 + Math.random() * 0.5, 420 + Math.random() * 160, 240, 1500); },
  gore() { if (ready('gore', 0.06)) { burst(0.45, 0.16, 700, 'lowpass'); burst(0.25, 0.1, 1600, 'bandpass', 0.03, 300); } },
  thunder(delay) { if (!ready('thunder', 3)) return; burst(0.9, 0.5, 900, 'lowpass', delay, 90); burst(0.8, 0.95, 240, 'lowpass', delay + 0.3, 50); },
  gun(id) { if (!ready('gun', 0.03)) return; const [v, d, f, b] = GUN[id]; burst(v, d, f); tone(v * 0.8, d * 0.8, b, 40, 'triangle'); },
  ally(dist) { if (!ready('ally', 0.06)) return; const v = 0.2 / (1 + dist * 0.05); burst(v, 0.1, 2200); },
  dry() { if (ready('dry', 0.2)) burst(0.15, 0.03, 5000, 'highpass'); },
  reload(t) { if (!ready('reload', 0.2)) return; burst(0.2, 0.05, 2500, 'bandpass'); burst(0.2, 0.05, 1800, 'bandpass', t * 0.55); burst(0.28, 0.06, 3200, 'bandpass', t * 0.9); },
  hit(head) { if (!ready('hit', 0.03)) return; if (head) tone(0.18, 0.09, 1500, 900, 'square'); burst(0.25, 0.07, 900); },
  kill() { if (ready('kill', 0.05)) { tone(0.16, 0.09, 880, 1320, 'triangle'); tone(0.12, 0.12, 1320, 1760, 'triangle', 0.06); } },
groan(dist) { if (ready('groan', 0.55)) voice(0.3 / (1 + dist * 0.1), 0.8 + Math.random() * 0.8, 85 + Math.random() * 55, 65, 420 + Math.random() * 350); },
  thud(dist) { if (ready('thud', 0.12)) burst(0.5 / (1 + dist * 0.08), 0.14, 420); },
  crash() { if (ready('crash', 0.2)) { burst(0.8, 0.6, 900); tone(0.5, 0.5, 110, 35, 'triangle'); } },
  hurt() { if (ready('hurt', 0.15)) { tone(0.4, 0.18, 220, 90, 'sawtooth'); burst(0.3, 0.1, 700); } },
  buy() { if (ready('buy', 0.05)) { tone(0.2, 0.08, 990, 1000, 'triangle'); tone(0.2, 0.18, 1480, 1490, 'triangle', 0.07); } },
  deny() { if (ready('deny', 0.1)) tone(0.2, 0.18, 190, 140, 'square'); },
  tap() { if (ready('tap', 0.03)) tone(0.08, 0.05, 620, 520, 'triangle'); },
horn() { if (ready('horn', 1)) { for (const f of [55, 58.3, 82.4, 116.5]) tone(0.2, 2.6, f, f * 0.94, 'sawtooth'); tone(0.9, 1.2, 70, 28); voice(0.16, 1.8, 300, 520, 1100); } },
clear() { if (ready('clear', 1)) { tone(0.7, 1.6, 65, 40); [196, 233, 147].forEach((f, i) => tone(0.16, 1.5, f, f * 0.995, 'triangle', i * 0.35)); } },
  over() { if (ready('over', 1)) [294, 247, 196, 147].forEach((f, i) => tone(0.25, 0.6, f, f * 0.97, 'sawtooth', i * 0.3)); },
};
