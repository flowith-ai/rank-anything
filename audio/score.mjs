// The score: a D minor battle groove at 96 BPM that gains a layer with every grade, and slow music for the shorts.
import { TAU, make, noise, svf, gain, mixIn, drive, norm, edge, clamp, rng, SR } from './dsp.mjs';
import { drum, burst, choir } from './sounds.mjs';

const BT = 60 / 96;
const PC = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
export const freq = (name) => { const [, n, o] = /^([A-G][b#]?)(-?\d)$/.exec(name); return 440 * 2 ** ((PC[n] + 12 * (+o + 1) - 69) / 12); };
const CHORDS = { Dm: ['D', 'F', 'A'], Bb: ['Bb', 'D', 'F'], F: ['F', 'A', 'C'], C: ['C', 'E', 'G'], Gm: ['G', 'Bb', 'D'], A: ['A', 'C#', 'E'], D: ['D', 'F#', 'A'], Am: ['A', 'C', 'E'], Eb: ['Eb', 'G', 'Bb'] };
const f0 = (n, o) => freq(n + o);

const cache = new Map();
const once = (id, fn) => { if (!cache.has(id)) cache.set(id, fn()); return cache.get(id); };

/** A section of slightly detuned saws. */
export function section(f, sec, { voices = 5, spread = 0.006, cut = 2200, attack = 0.02, release = 0.2, open = 0, seed = 1 }) {
  const r = rng(seed + Math.round(f)), y = make(sec, () => 0);
  for (let v = 0; v < voices; v++) {
    const ff = f * (1 + (v / Math.max(1, voices - 1) - 0.5) * 2 * spread), ph = r(), vr = 4.8 + r();
    let p = ph;
    for (let i = 0; i < y.length; i++) { p += (ff * (1 + 0.0022 * Math.sin((TAU * vr * i) / SR))) / SR; p -= Math.floor(p); y[i] += p * 2 - 1; }
  }
  const z = svf(y, (t) => cut * (open ? clamp(t / open, 0.25, 1) : 1), 0.75);
  gain(z, (t) => clamp(t / attack) ** 1.4 * clamp((sec - t) / release) ** 1.3);
  return norm(z, 0.8);
}
const pluck = (n, o) => once(`pl${n}${o}`, () => edge(gain(section(f0(n, o), 0.3, { voices: 3, cut: 520, attack: 0.004, release: 0.12, seed: 3 }), (t) => Math.exp(-6 * t))));
const spic = (n, o) => once(`sp${n}${o}`, () => edge(gain(section(f0(n, o), 0.2, { voices: 6, cut: 3000, attack: 0.006, release: 0.1, seed: 5 }), (t) => Math.exp(-11 * t))));
const stab = (n, o, sec) => once(`st${n}${o}${sec}`, () => section(f0(n, o), sec, { voices: 5, cut: 2100, attack: 0.03, release: sec * 0.6, open: 0.18, seed: 7 }));
const pad = (n, o, sec) => once(`pd${n}${o}${sec}`, () => section(f0(n, o), sec, { voices: 7, spread: 0.009, cut: 1500, attack: Math.min(1.4, sec * 0.4), release: Math.min(1.6, sec * 0.45), seed: 9 }));
const low = (n, o, sec) => once(`lo${n}${o}${sec}`, () => section(f0(n, o), sec, { voices: 4, cut: 300, attack: Math.min(0.8, sec * 0.3), release: Math.min(1, sec * 0.4), seed: 11 }));
const sing = (names, sec) => once(`ch${names}${sec}`, () => choir(sec, names.map((q) => freq(q)), 1));
const keys = (n, o) => once(`pn${n}${o}`, () => { const f = f0(n, o); return edge(make(4.5, (t) => { let y = 0; for (let h = 1; h < 9; h++) { const fh = f * h * Math.sqrt(1 + 0.00035 * h * h); if (fh > 5200) break; y += h ** -1.6 * Math.exp(-((fh / 1900) ** 1.4)) * Math.sin(TAU * fh * t) * Math.exp(-t * (0.55 + 0.35 * h ** 0.8) * (f / 262) ** 0.45); } return y * clamp(t / 0.005); }), 0.002, 0.6); });
const D = {
  kick: () => once('kick', () => drum(50, 0.7, 7, 201, 0.25)),
  taiko: (i) => once('tk' + i, () => drum([64, 74, 58][i], 0.9, 6, 205 + i, 0.4)),
  shake: (i) => once('sh' + i, () => burst(0.07, 7200, 60, 215 + i, 'hp')),
  clap: () => once('cl', () => burst(0.22, 1900, 20, 221, 'bp', 1.1)),
  crash: () => once('cr', () => burst(2.6, 5200, 1.7, 223, 'hp')),
};

/** put(buffer, time, gain, pan, send) writes into the music bus. */
export function compose(plan, ep, put) {
  const PROG = ['Dm', 'Bb', 'F', 'C'];
  const chordAt = (beat) => PROG[Math.floor(beat / 4) % 4];

  // One stretch of groove. `level(t)` says how many layers are playing, `quiet(t)` thins it out.
  const groove = (t0, beats, level, quiet = () => false) => {
    for (let b = 0; b < beats; b++) {
      const at = t0 + b * BT, [r, , fifth] = CHORDS[chordAt(b)], q = b % 4;
      for (let e = 0; e < 2; e++) {
        const t = at + (e * BT) / 2, lv = level(t);
        if (lv < 0) continue;
        if (quiet(t)) { if (!e) put(D.kick(), t, 0.25, 0, 0.1); continue; }
        put(pluck(r, e && q === 3 ? 2 : 1), t, 0.26 + 0.02 * lv, 0, 0.05);
        if (lv >= 1) for (let s = 0; s < 2; s++) {
          const k = e * 2 + s, n = [r, fifth, r, fifth][k], o = [3, 3, 4, 3][k];
          put(spic(n, o), t + (s * BT) / 4, 0.20 + 0.042 * lv, k % 2 ? 0.45 : -0.45, 0.22);
          put(D.shake(k % 3), t + (s * BT) / 4, (k === 0 ? 0.05 : 0.028) + 0.006 * lv, 0.3, 0.05);
        }
      }
      const lv = level(at);
      if (lv < 0 || quiet(at)) continue;
      if (q === 0 || q === 2) put(D.kick(), at, 0.46, 0, 0.06);
      if (lv >= 1 && (q === 1 || q === 3)) put(D.clap(), at, 0.16 + 0.03 * lv, 0.08, 0.25);
      if (lv >= 2) for (const [d, i, g] of [[0, 0, 0.5], [0.75, 1, 0.3], [q === 1 ? 0.5 : -1, 2, 0.34], [q === 3 ? 0.25 : -1, 1, 0.3], [q === 3 ? 0.5 : -1, 0, 0.42]]) if (d >= 0) put(D.taiko(i), at + d * BT, g * (0.7 + 0.07 * lv), i ? (i === 1 ? -0.35 : 0.35) : 0, 0.22);
      if (lv >= 3 && q === 0) { CHORDS[chordAt(b)].forEach((n, i) => put(stab(n, 3, 1), at, 0.22 + 0.032 * lv, [-0.4, 0, 0.4][i], 0.35)); put(stab(r, 2, 1), at, 0.22, 0, 0.25); }
      if (lv >= 4 && q === 2) put(stab(r, 3, 0.5), at + BT / 2, 0.26, 0.1, 0.3);
      if (lv >= 5 && q === 0) put(sing(CHORDS[chordAt(b)].map((n) => n + 4), 2.5), at, 0.3 + 0.04 * lv, 0, 0.6);
    }
  };
  const chord = (name, t, sec, g = 1) => {
    const c = CHORDS[name];
    put(low(c[0], 1, sec), t, 0.22 * g, 0, 0.12);
    c.forEach((n, i) => { put(pad(n, 3, sec), t, 0.26 * g, [-0.5, 0.1, 0.5][i], 0.5); if (g > 0.8) put(pad(n, 4, sec), t, 0.15 * g, [0.5, -0.1, -0.5][i], 0.6); });
  };

  for (const m of plan.marks) {
    const L = m.beats * BT, t0 = m.t, end = t0 + L;
    if (m.type === 'open') {
      put(low('D', 1, 4.7), t0, 0.3, 0, 0.2);
      groove(t0 + 5, m.beats - 8, (t) => (t < t0 + 8.7 ? 4 : 1));
      put(D.crash(), t0 + 4.75, 0.35, 0.2, 0.3);
    } else if (m.type === 'card') {
      const last = m.hits.length - 1, base = m.rank <= 3 ? 1 : 0;
      groove(t0, m.beats, (t) => { let lv = base; for (const h of m.hits) if (t >= h + t0 - 0.05) lv++; return lv; }, (t) => last >= 5 && m.hits.some((h, k) => k >= 5 && t > t0 + h - 1.9 && t < t0 + h - 0.05));
      m.hits.forEach((h, k) => k >= 3 && put(D.crash(), t0 + h, 0.12 + 0.05 * k, k % 2 ? 0.4 : -0.4, 0.3));
      for (let i = 0; i < 4; i++) put(D.taiko(i % 3), end - BT + (i * BT) / 4, 0.24 + 0.08 * i, i % 2 ? 0.4 : -0.4, 0.25); // a fill into the next card
    } else if (m.type === 'gate' || m.type === 'list') groove(t0, m.beats, () => 4);
    else if (m.type === 'ten' || m.type === 'three') {
      const drop = (m.type === 'ten' ? 10 : 8) * BT;
      for (let b = 0; b < drop / BT; b += 4) chord(['Dm', 'Bb', 'A'][b / 4], t0 + b * BT, Math.min(4 * BT, drop - b * BT) + 0.4, 0.8 + 0.06 * b);
      put(D.crash(), t0 + drop, 0.45, 0, 0.4);
      groove(t0 + drop, m.beats - drop / BT, () => 5);
    } else if (m.type === 'five') groove(t0 + 2 * BT, m.beats - 2, () => 5);
    else if (m.type === 'short') {
      const s = { chords: ['Dm', 'Bb', 'Gm', 'A'], every: 4, ...(m.score || {}) }, n = Math.ceil(m.beats / s.every), quietKeys = ['D', 'A', 'F', 'E', 'C', 'A', 'Bb', 'A'];
      for (let i = 0; i < n; i++) {
        const t = t0 + i * s.every * BT, name = s.chords[i % s.chords.length], g = (s.level || [0.55, 1.05])[0] + (((s.level || [0.55, 1.05])[1] - (s.level || [0.55, 1.05])[0]) * i) / Math.max(1, n - 1);
        chord(name, t, Math.min(s.every * BT, end - t) + 0.5, g);
        if (s.keys !== false) CHORDS[name].forEach((q, j) => put(keys(q, 4 + (j === 2 ? 1 : 0)), t + j * BT * 1.33, 0.2, -0.2 + 0.2 * j, 0.6));
        if (s.pulse) for (let e = 0; e < s.every * 2; e++) put(pluck(CHORDS[name][0], 1), t + (e * BT) / 2, 0.2 + 0.3 * g * (e / (s.every * 2)), 0, 0.1);
      }
      if (s.keys !== false) for (let i = 0; i < quietKeys.length && i * 2 < m.beats; i++) put(keys(quietKeys[i], 5), t0 + (i * 4 + 2) * BT < end ? t0 + (i * 4 + 2) * BT : end - 1, 0.1, 0.3, 0.7);
    } else if (m.type === 'sources') for (let b = 0; b < m.beats; b += 4) { const c = ['Bb', 'F', 'C', 'Dm'][(b / 4) % 4]; chord(c, t0 + b * BT, 3, 0.5); put(keys(CHORDS[c][1], 4), t0 + b * BT, 0.2, -0.2, 0.6); put(keys(CHORDS[c][2], 5), t0 + (b + 2) * BT, 0.14, 0.2, 0.6); }
    else if (m.type === 'end') { chord('Dm', t0, L, 1.1); put(sing(['D4', 'F4', 'A4', 'D5'], 6), t0, 0.35, 0, 0.7); put(D.crash(), t0, 0.4, 0, 0.4); [['A', 4], ['D', 5], ['F', 5], ['A', 5]].forEach(([n, o], i) => put(keys(n, o), t0 + (1 + i) * BT * 1.5, 0.2, 0.1 * i, 0.7)); }
  }
}
