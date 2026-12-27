// The score of the countdown style: "In the Hall of the Mountain King" (Edvard Grieg, 1875, public domain), played by
// this engine's own instruments at 150 BPM. It starts on tiptoe with one plucked bass and gains a layer every few
// ranks, stops dead for every punch line, and comes back in on the beat.
import { make, svf, gain, edge, clamp } from './dsp.mjs';
import { drum, burst } from './sounds.mjs';
import { section, freq } from './score.mjs';

const BT = 0.4, E = BT / 2;
// eighth notes: name + octave, "-" holds the note before
const A = 'B2 C#3 D3 E3 F#3 D3 F#3 - F3 C#3 F3 - E3 C3 E3 - B2 C#3 D3 E3 F#3 D3 F#3 B3 A3 F#3 D3 F#3 A3 - - -';
const B = 'F#3 Ab3 Bb3 B3 C#4 Bb3 C#4 - D4 Bb3 D4 - C#4 Bb3 C#4 - F#3 Ab3 Bb3 B3 C#4 Bb3 C#4 - D4 Bb3 D4 - C#4 - - -';
const TUNE = [A, A, B, B, A, A].join(' ').split(' ');
const ROOT = (i) => (Math.floor(i / 32) % 6 === 2 || Math.floor(i / 32) % 6 === 3 ? ['F#', 'C#'] : ['B', 'F#']);
const up = (n, o) => n.replace(/-?\d$/, (d) => String(+d + o));

const cache = new Map();
const once = (id, fn) => { if (!cache.has(id)) cache.set(id, fn()); return cache.get(id); };
const pluck = (n) => once('p' + n, () => edge(gain(svf(section(freq(n), 0.32, { voices: 2, cut: 1500, attack: 0.003, release: 0.1, seed: 21 }), (t) => 300 + 1500 * Math.exp(-16 * t), 1.1), (t) => Math.exp(-9 * t)), 0.002, 0.03));
const reed = (n, sec) => once(`r${n}${sec}`, () => edge(svf(make(sec, (t) => { const p = freq(n) * t, q = p - Math.floor(p); return (q < 0.22 ? 1 : -0.28) * clamp(t / 0.012) * clamp((sec - t) / 0.05); }), Math.min(2600, freq(n) * 6), 1.3), 0.004, 0.03));
const strings = (n, sec) => once(`s${n}${sec}`, () => edge(gain(section(freq(n), sec, { voices: 6, spread: 0.007, cut: 3400, attack: 0.008, release: 0.06, seed: 23 }), (t) => 0.35 + 0.65 * Math.exp(-7 * t))));
const brass = (n, sec) => once(`b${n}${sec}`, () => section(freq(n), sec, { voices: 5, cut: 2300, attack: 0.025, release: 0.08, open: 0.09, seed: 25 }));
const D = {
  kick: () => once('k', () => drum(52, 0.5, 9, 301, 0.3)), snare: () => once('sn', () => burst(0.2, 2100, 17, 303, 'bp', 0.8)), hat: () => once('h', () => burst(0.05, 8200, 80, 305, 'hp')),
  tom: () => once('t', () => drum(78, 0.6, 7, 307, 0.4)), crash: () => once('c', () => burst(2.2, 5400, 2, 309, 'hp')),
};

/** put(buffer, time, gain, pan, send) writes into the music bus. */
export function compose(plan, ep, put) {
  const cards = plan.marks.filter((m) => m.type === 'card'), open = plan.marks.find((m) => m.type === 'open'), gate = plan.marks.find((m) => m.type === 'gate'), end = plan.marks.find((m) => m.type === 'end'), quiet = plan.marks.filter((m) => m.type === 'quiet'), N = ep.entries.length;
  const start = cards[0]?.t ?? 0, stop = end?.t ?? plan.dur, told = gate ? gate.t : start;
  const hush = (t) => quiet.some((q) => t >= q.t - 0.02 && t < q.t + q.len - 0.02) || (gate && t >= gate.t && t < gate.t + (gate.beats * 0.625) - 0.02);
  // 0 to 6: the fast part climbs once, the told part starts lower and climbs again
  const level = (t) => { const c = cards.filter((m) => m.t <= t + 0.01).pop(); if (!c) return 0; const n = ep.told ?? 10; return t < told ? 1 + (4.2 * (N - c.rank)) / Math.max(1, N - n) : 2.4 + (3.6 * (n - c.rank)) / Math.max(1, n - 1); };
  // opening: two chords under the title, then a heartbeat of plucks under the voice
  put(brass('B1', 1.6), 0, 0.5, 0, 0.4); put(brass('F#2', 1.6), 0, 0.4, 0.2, 0.4); put(D.crash(), 0, 0.3, 0, 0.4);
  put(brass('B2', 0.8), 0.55, 0.45, 0, 0.4); put(brass('D3', 0.8), 0.55, 0.4, -0.2, 0.4);
  for (let t = 1.6; t < (open ? open.beats * 0.625 : 0) - 0.05; t += E) { const i = Math.round(t / E); put(pluck(['B1', 'F#2', 'D2', 'F#2'][i % 4]), t, 0.34, i % 2 ? 0.2 : -0.2, 0.06); if (i % 2 === 0) put(D.hat(), t, 0.05, 0.2, 0.05); }
  if (gate) for (let i = 0; i < 6; i++) put(brass(['B1', 'F#2', 'B2', 'D3', 'F#3', 'B3'][i], 1.8), gate.t, 0.3, i / 3 - 0.8, 0.5);

  for (const [from, to] of [[start, told], [gate ? gate.t + gate.beats * 0.625 : told, stop]]) {
    for (let i = 0, t = from; t < to - 0.02; i++, t = from + i * E) {
      if (hush(t)) continue;
      const lv = level(t), n = TUNE[i % TUNE.length], q = i % 8, [r, f] = ROOT(i);
      let sec = E;
      for (let j = i + 1; TUNE[j % TUNE.length] === '-' && sec < 0.8; j++) sec += E;
      // oom-pah
      if (q % 2 === 0) put(pluck((q % 4 ? f : r) + (q % 4 ? 2 : 1)), t, 0.4, 0, 0.05);
      else if (lv > 1) { put(pluck(r + 3), t, 0.16, 0.35, 0.1); put(pluck(f + 3), t, 0.13, -0.35, 0.1); }
      if (n !== '-') {
        put(pluck(n), t, 0.42, -0.1, 0.1);
        if (lv > 1.6) put(reed(up(n, 0), Math.min(sec, 0.34)), t, 0.15 + 0.02 * lv, 0.25, 0.14);
        if (lv > 2.6) put(strings(up(n, 1), Math.min(sec, 0.4)), t, 0.11 + 0.035 * (lv - 2), -0.4, 0.2);
        if (lv > 3.8) put(strings(up(n, 2), Math.min(sec, 0.4)), t, 0.08 + 0.03 * (lv - 3), 0.45, 0.22);
        if (lv > 4.6) put(brass(up(n, 0), Math.min(sec, 0.4)), t, 0.16 + 0.04 * (lv - 4), 0, 0.2);
      }
      if (lv > 1.3) put(D.hat(), t, q % 2 ? 0.07 : 0.04, 0.3, 0.05);
      if (lv > 2 && q % 4 === 0) put(D.kick(), t, 0.5, 0, 0.08);
      if (lv > 3 && q % 4 === 2) put(D.snare(), t, 0.2 + 0.03 * lv, 0.05, 0.16);
      if (lv > 4 && q % 2 === 1) put(D.tom(), t, 0.16, q % 4 === 1 ? -0.4 : 0.4, 0.12);
      if (lv > 4.4 && i % 32 === 0) put(D.crash(), t, 0.22, 0, 0.3);
    }
  }
  // the last chord, twice, and a plucked goodbye under the credits
  if (end) {
    for (const [t, sec] of [[0, 0.35], [0.9, 2.6]]) { ['B1', 'F#2', 'B2', 'D3', 'F#3', 'B3', 'D4'].forEach((n, i) => { put(brass(n, sec), end.t + t, 0.24, i / 4 - 0.75, 0.5); if (i > 2) put(strings(n, sec), end.t + t, 0.14, 0.75 - i / 4, 0.4); }); put(D.kick(), end.t + t, 0.7, 0, 0.3); put(D.crash(), end.t + t, 0.35, 0, 0.5); }
    for (let i = 0, t = end.t + 4; t < plan.dur - 0.7; i++, t += E) { const n = TUNE[i % 64]; if (n !== '-') put(pluck(n), t, 0.34, -0.1, 0.12); if (i % 4 === 0) put(pluck('B1'), t, 0.3, 0, 0.05); }
  }
}
