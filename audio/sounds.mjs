// Every sound effect in the film, synthesised. sound(name, k) returns a mono buffer; k is pitch, grade or variant.
import { SR, TAU, rng, make, noise, svf, gain, mixIn, drive, norm, edge, glide, clamp } from './dsp.mjs';

const exp = (r) => (t) => Math.exp(-r * t);
const hz = (semi, base = 293.66) => base * 2 ** (semi / 12); // from D4
const MINOR = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];

const sub = (sec, f0, f1, decay, dirt = 1.6) => drive(gain(glide(sec, f0 * 1.25, f1 * 1.25, 7), exp(decay * 1.25)), dirt * 1.3);
const burst = (sec, cut, decay, seed, type = 'lp', q = 0.7) => gain(svf(noise(sec, seed), cut, q, type), exp(decay));
const partials = (sec, list) => make(sec, (t) => list.reduce((s, [f, a, d]) => s + a * Math.sin(TAU * f * t) * Math.exp(-d * t), 0));
const bell = (f, sec, d = 1) => partials(sec, [[f * 0.5, 0.5, 0.9 * d], [f, 1, 1.2 * d], [f * 1.19, 0.45, 1.7 * d], [f * 1.5, 0.35, 2.2 * d], [f * 2.0, 0.6, 2.6 * d], [f * 2.52, 0.25, 4 * d], [f * 2.66, 0.2, 4.4 * d], [f * 3.01, 0.22, 5 * d], [f * 4.1, 0.14, 7 * d]]);
const drum = (f, sec, decay, seed, snap = 0.35) => { const y = gain(glide(sec, f * 2.1, f, 26), exp(decay)); mixIn(y, burst(0.12, 1800, 40, seed), 0, snap); mixIn(y, burst(0.3, 420, 14, seed + 1), 0, 0.5); return drive(y, 1.5); };
const whoosh = (sec, f0, f1, peak, seed, q = 1.1) => gain(svf(noise(sec, seed), (t) => f0 * (f1 / f0) ** (t / sec), q, 'bp'), (t) => { const u = t / sec; return u < peak ? (u / peak) ** 2.2 : ((1 - u) / (1 - peak)) ** 1.6; });
const metal = (sec, seed, lo, hi, n, d) => { const r = rng(seed); return partials(sec, Array.from({ length: n }, () => [lo * (hi / lo) ** r(), 0.4 + 0.6 * r(), d * (0.5 + r())])); };
const sum = (sec, ...parts) => { const y = make(sec, () => 0); parts.forEach(([b, at = 0, g = 1]) => mixIn(y, b, at, g)); return y; };

const S = {
  // a rank number lands
  slam0: () => sum(1.6, [sub(1.4, 150, 40, 3.2)], [burst(0.5, 2600, 9, 3), 0, 0.8], [metal(0.9, 5, 500, 3200, 9, 7), 0, 0.12]),
  slam1: () => sum(1.4, [whoosh(0.2, 600, 5200, 0.9, 8), 0, 0.5], [sub(1.2, 170, 46, 4), 0.02], [burst(0.35, 3800, 12, 9), 0.02, 0.7]),
  slam2: () => sum(1.8, [sub(1.6, 130, 36, 2.6)], [burst(0.7, 1500, 6, 11), 0, 0.8], [bell(146.8, 1.4, 1.6), 0, 0.14]),
  slam3: () => sum(1.4, ...[0, 0.04, 0.08].map((t, i) => [burst(0.08, 5200, 50, 20 + i, 'bp'), t, 0.7]), [sub(1.2, 160, 44, 3.6), 0.1], [burst(0.4, 2800, 11, 24), 0.1, 0.7]),
  // a grade is reached: the note climbs with it
  hit1: (k) => sum(1.2, [drum(72, 0.8, 7, 30)], [bell(hz(MINOR[k]), 1.1, 2.4), 0, 0.22], [burst(0.12, 6000, 30, 31, 'hp'), 0, 0.25]),
  hit2: (k) => sum(1.6, [drum(62, 1.1, 5, 32)], [sub(1, 120, 42, 5), 0, 0.7], [bell(hz(MINOR[k]), 1.5, 1.9), 0, 0.26], [burst(0.25, 5000, 16, 33, 'hp'), 0, 0.3]),
  hit3: (k) => sum(2.4, [drum(54, 1.5, 3.6, 34)], [sub(1.8, 140, 34, 2.6), 0, 0.9], [bell(hz(MINOR[k]), 2.2, 1.4), 0, 0.28], [bell(hz(MINOR[k] + 7), 2, 1.6), 0, 0.16], [burst(1.4, 7000, 4, 35, 'hp'), 0, 0.22]),
  exboom: () => sum(3.4, [sub(3.2, 120, 27, 1.5, 2.4)], [burst(1.6, 1900, 3.4, 40), 0, 1], [burst(2.6, 6200, 1.9, 41, 'hp'), 0, 0.28], [metal(2, 42, 300, 2400, 12, 3), 0, 0.12]),
  plusboom: () => sum(4.2, [sub(4, 150, 24, 1.1, 2.8)], [burst(2.2, 2300, 2.6, 44), 0, 1], [burst(3.6, 5600, 1.3, 45, 'hp'), 0, 0.3], [bell(73.4, 3.8, 0.6), 0, 0.35], [metal(2.6, 46, 260, 3200, 14, 2.2), 0, 0.14]),
  boomlow: () => sum(2.6, [sub(2.4, 84, 30, 1.6)], [burst(1.2, 420, 3, 48), 0, 0.5]),
  subdrop: () => sub(3, 96, 22, 0.9, 1.8),
  drumhit: () => drum(66, 1, 5.4, 50),
  drumbig: () => sum(2, [drum(52, 1.8, 3, 52)], [sub(1.6, 110, 34, 2.6), 0, 0.8]),
  heart: () => sum(0.9, [drum(46, 0.4, 13, 54, 0.05)], [drum(42, 0.45, 11, 55, 0.04), 0.24, 0.75]),
  // the climb
  charge: (k) => gain(sum(0.9, [svf(make(0.9, (t) => { const f = 80 * 2 ** (k / 5 + t * 1.3); return (((t * f) % 1) - 0.5) * 1.4; }), (t) => 260 + 2600 * (t / 0.9) ** 2, 2.2), 0, 0.6], [whoosh(0.9, 500, 5200, 0.92, 60 + k), 0, 0.6]), (t) => (t / 0.9) ** 1.3),
  tick: (k) => { const f = 880 * 2 ** (k / 12); return partials(0.09, [[f, 1, 60], [f * 2.76, 0.4, 90], [f * 5.4, 0.2, 130]]); },
  lock: (k) => sum(0.2, [burst(0.03, 3600 + 300 * k, 160, 62, 'bp', 3)], [burst(0.04, 2100, 120, 63, 'bp', 3), 0.045, 0.9], [gain(glide(0.14, 260, 150, 30), exp(34)), 0.045, 0.5]),
  riser: () => { const n = 2.1; return sum(n, [gain(svf(noise(n, 65), (t) => 240 * 36 ** (t / n), 1.6, 'bp'), (t) => (t / n) ** 2.4)], [gain(make(n, (t) => Math.sin(TAU * (110 * t + (290 * t ** 3) / (3 * n * n))) * 0.5 + Math.sin(TAU * (165 * t + (440 * t ** 3) / (3 * n * n))) * 0.3), (t) => (t / n) ** 3), 0, 0.7]); },
  suck: () => gain(svf(noise(1.5, 67), (t) => 300 + 5200 * (t / 1.5) ** 3, 1, 'bp'), (t) => (t / 1.5) ** 4),
  open: () => sum(0.6, [gain(glide(0.5, 240, 920, 7), (t) => Math.exp(-6 * t) * clamp(t * 60)), 0, 0.35], [whoosh(0.5, 900, 6000, 0.3, 69), 0, 0.6]),
  glass: () => { const r = rng(71), y = make(1.7, () => 0); for (let i = 0; i < 46; i++) { const f = 1800 + 7600 * r(), d = 14 + 40 * r(); mixIn(y, partials(0.28, [[f, 1, d], [f * 1.51, 0.5, d * 1.4]]), 0.9 * r() ** 2.4, 0.1 + 0.3 * r()); } return mixIn(y, burst(0.18, 5200, 26, 72, 'hp'), 0, 0.8); },
  // pictures and words
  swap: (k) => [
    () => { const r = rng(74); return gain(make(0.8, () => (r() < 0.02 ? r() * 2 - 1 : 0) + (r() - 0.5) * 0.16), (t) => Math.sin(Math.PI * clamp(t / 0.8)) ** 0.7); }, // burn
    () => { const r = rng(75); let v = 0, f = 90; return gain(make(0.6, (t, i) => { if (i % 2400 === 0) { v = r() > 0.35 ? 1 : 0; f = 60 + 500 * r(); } return v * Math.sign(Math.sin(TAU * f * t)) * 0.5; }), exp(3)); }, // glitch
    () => whoosh(0.7, 500, 9000, 0.45, 76), // light sweep
    () => gain(make(0.8, (t) => Math.sin(TAU * 130 * t + 5 * Math.sin(TAU * 11 * t))), (t) => Math.sin(Math.PI * clamp(t / 0.8))), // ripple
  ][k % 4](),
  brush: () => whoosh(0.5, 1200, 3600, 0.3, 78, 0.8),
  type: (k) => burst(0.018, 3400 + 500 * k, 260, 80 + k, 'bp', 2.4),
  page: () => sum(0.5, [whoosh(0.34, 1800, 5200, 0.35, 84, 0.7)], [burst(0.06, 2600, 60, 85, 'bp'), 0.3, 0.5]),
  tag: (k) => sum(0.4, [drum(96 + 10 * k, 0.3, 16, 86 + k, 0.8)], [burst(0.05, 4200, 80, 89, 'bp', 2), 0, 0.6]),
  whip: () => whoosh(0.44, 700, 7200, 0.93, 90),
  sword: () => sum(1.6, [whoosh(0.14, 2600, 9500, 0.8, 92), 0, 0.7], [partials(1.4, [[2310, 1, 3.2], [3470, 0.8, 3.9], [5230, 0.7, 4.6], [6840, 0.5, 6], [8120, 0.3, 8]]), 0.11, 0.3]),
  bell: () => bell(146.8, 4.5, 0.7),
  choirhit: () => choir(2.8, [146.8, 220, 293.7, 349.2], 1),
  // weather
  thunder: (k) => { const r = rng(95 + k), y = burst(2.8, 1500 - 120 * (k % 5), 1.5, 96 + k); gain(y, (t) => 0.55 + 0.45 * Math.sin(t * 17 + k) ** 2); for (let i = 0; i < 4; i++) mixIn(y, burst(0.3, 3400, 13, 110 + i + k), 0.05 + 0.22 * r() * i, 0.8 * r()); return mixIn(y, sub(2, 70, 30, 1.7), 0, 0.8); },
  wind: () => { const r = noise(6, 99); return gain(svf(r, (t) => 420 + 260 * Math.sin(t * 1.3) + 120 * Math.sin(t * 3.1), 2.2, 'bp'), (t) => Math.sin((Math.PI * clamp(t / 6)) ) ** 0.7); },
  hiss: () => gain(svf(noise(3, 101), 5200, 0.8, 'hp'), (t) => Math.sin(Math.PI * clamp(t / 3)) ** 1.5),
  crush: () => { const y = gain(svf(noise(1.6, 103), (t) => 1500 * Math.exp(-t), 1.8, 'bp'), (t) => Math.exp(-2.4 * t) * (0.5 + 0.5 * Math.sign(Math.sin(t * 70 + 9 * Math.sin(t * 13))))); return mixIn(y, sub(1.5, 90, 30, 2), 0, 0.9); },
  // ---- small, silly ones, for punch lines
  pop: (k) => sum(0.25, [glide(0.12, 300 + 40 * (k % 5), 900 + 90 * (k % 7), 30), 0, 0.7], [burst(0.03, 3800, 140, 110 + (k % 4), 'bp', 2), 0, 0.5], [drum(120, 0.2, 18, 111), 0, 0.5]),
  boing: (k) => { let p = 0; const f0 = 150 + 18 * (k % 5); return edge(make(0.9, (t) => { p += (TAU * f0 * (1 + 0.9 * Math.exp(-3 * t) * Math.abs(Math.sin(TAU * 9.5 * t)))) / SR; return (Math.sin(p) + 0.4 * Math.sin(2 * p) + 0.2 * Math.sin(3 * p)) * Math.exp(-3.6 * t); }), 0.003, 0.1); },
  wobble: () => { let p = 0; return edge(make(1.1, (t) => { p += (TAU * (190 - 60 * t) * (1 + 0.35 * Math.sin(TAU * (6 + 5 * t) * t))) / SR; return (Math.sin(p) + 0.5 * Math.sin(2 * p)) * Math.exp(-2.2 * t); }), 0.01, 0.2); },
  squeak: (k) => { let p = 0; return edge(make(0.32, (t) => { p += (TAU * (1150 + 60 * (k % 6) + 900 * Math.sin(Math.PI * clamp(t / 0.3)) + 40 * Math.sin(TAU * 34 * t))) / SR; return (Math.sin(p) + 0.35 * Math.sin(2 * p)) * Math.sin(Math.PI * clamp(t / 0.32)); }), 0.005, 0.03); },
  slide: (k) => { let p = 0; const up = k % 2; return edge(make(0.95, (t) => { const u = t / 0.95, f = up ? 420 * 3.2 ** u : 1350 * 0.28 ** u; p += (TAU * f * (1 + 0.012 * Math.sin(TAU * 7 * t))) / SR; return (Math.sin(p) + 0.12 * Math.sin(2 * p)) * Math.min(1, t * 30) * (1 - 0.5 * u); }), 0.01, 0.08); },
  honk: () => { const one = (sec) => { let p = 0; return edge(svf(make(sec, (t) => { p += (233 * (1 + 0.05 * Math.exp(-30 * t))) / SR; const q = p - Math.floor(p); return (q < 0.32 ? 1 : -0.5) * Math.min(1, t * 90); }), 1300, 2.2, 'bp'), 0.004, 0.04); }; return sum(0.62, [one(0.14), 0, 0.9], [one(0.3), 0.2, 1]); },
  trombone: () => { const y = make(1.75, () => 0); [[0, 0.3, 233], [0.32, 0.3, 220], [0.64, 0.3, 207.7], [0.96, 0.78, 196]].forEach(([at, sec, f], i) => { let p = 0; const n = svf(make(sec, (t) => { p += (f * (1 + (i === 3 ? 0.02 * Math.sin(TAU * 6.5 * t) - 0.05 * t : 0))) / SR; return (p - Math.floor(p)) * 2 - 1; }), (t) => 420 + 1100 * Math.sin(Math.PI * clamp(t / sec)) ** 1.5, 2.4); mixIn(y, edge(gain(n, (t) => Math.min(1, t * 26)), 0.01, 0.06), at, 0.9); }); return y; },
  splat: () => sum(0.7, [gain(svf(noise(0.5, 121), (t) => 2600 * Math.exp(-7 * t) + 240, 1.6), (t) => Math.exp(-9 * t)), 0, 1], [drum(82, 0.4, 11, 122), 0, 0.9], [glide(0.18, 420, 140, 14), 0.05, 0.35]),
  gulp: () => sum(0.5, [glide(0.14, 520, 170, 12), 0, 0.8], [glide(0.16, 190, 430, 12), 0.15, 0.7]),
  knock: () => sum(0.5, ...[0, 0.13].map((t) => [partials(0.16, [[420, 1, 34], [1130, 0.5, 50], [1870, 0.25, 70]]), t, 0.9])),
  stamp: () => sum(0.7, [drum(74, 0.5, 9, 131, 0.7), 0, 1], [burst(0.07, 1700, 46, 132, 'bp', 1.2), 0, 0.9], [burst(0.18, 480, 22, 133), 0.01, 0.7]),
  drumroll: () => { const y = make(0.55, () => 0); for (let i = 0; i < 17; i++) mixIn(y, burst(0.05, 2400, 60, 141 + (i % 3), 'bp', 0.9), 0.03 * i, 0.25 + 0.045 * i); return y; },
  ding: () => bell(1318.5, 1.4, 3.2),
  splash: () => { const y = gain(svf(noise(0.62, 151), (t) => 500 + 2600 * Math.sin(Math.PI * clamp(t / 0.6)), 1.1, 'bp'), (t) => Math.sin(Math.PI * clamp(t / 0.62)) ** 1.6), r = rng(152); for (let i = 0; i < 9; i++) { const f = 300 + 700 * r(); mixIn(y, glide(0.07, f, f * 1.9, 20), 0.1 + 0.4 * r(), 0.16); } return y; },
  beep: (k) => edge(make(0.12, (t) => Math.sin(TAU * (1046 + 131 * k) * t)), 0.004, 0.03),
};

/** Sung vowel: a buzzing source through three formants. */
export function choir(sec, notes, open = 1) {
  const y = make(sec, () => 0), r = rng(120);
  for (const f of notes) for (let v = 0; v < 4; v++) {
    const ff = f * 2 ** ((r() - 0.5) / 60), ph = r(), vr = 4.6 + r();
    mixIn(y, make(sec, (t) => ((((t * ff + ph + 0.004 * f * 0.01 * Math.sin(TAU * vr * t)) % 1) + 1) % 1) * 2 - 1), 0, 0.12);
  }
  const f = open ? [[730, 9, 1], [1090, 10, 0.6], [2440, 12, 0.25]] : [[430, 8, 1], [820, 9, 0.45], [2500, 12, 0.1]];
  const o = make(sec, () => 0);
  for (const [c, q, a] of f) mixIn(o, svf(y, c, q, 'bp'), 0, a);
  return gain(norm(o), (t) => clamp(t / 0.12) * clamp((sec - t) / (sec * 0.6)) ** 1.5);
}

const cache = new Map();
/** Rendered once, then reused. Unknown names return null, so a typo in `cues` is reported, not fatal. */
export function sound(name, k = 0) {
  const id = name + ':' + k;
  if (!cache.has(id)) cache.set(id, S[name] ? edge(norm(S[name](Math.round(k)), 0.9)) : null);
  return cache.get(id);
}
export const SOUND_NAMES = Object.keys(S);
export { drum, bell, burst };
