// plan + episode -> one stereo WAV: score (or your own tracks), sound effects, voice, ducking, hall, limiter.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { SR, TAU, svf, db, hall } from './dsp.mjs';
import { sound } from './sounds.mjs';
import { compose as power } from './score.mjs';
import { compose as countdown } from './bounce.mjs';

/** Any audio file as [left, right] at 48 kHz. */
export function decode(ffmpeg, file) {
  const r = spawnSync(ffmpeg, ['-nostdin', '-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 30 });
  if (r.status) throw Error(`cannot read ${file}: ${r.stderr}`);
  const x = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.length >> 2), n = x.length >> 1, a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i] = x[2 * i]; b[i] = x[2 * i + 1]; }
  return [a, b];
}

export async function mix({ plan, ep, files, ffmpeg, out, log = () => {} }) {
  const N = Math.round(plan.dur * SR), bus = () => [new Float32Array(N), new Float32Array(N)];
  const music = bus(), sfx = bus(), voice = bus(), send = new Float32Array(N), act = new Float32Array(N), duck = new Float32Array(N).fill(1);
  const placer = (to, wet = 1) => (x, t, g = 1, pan = 0, s = 0) => {
    const o = Math.round(t * SR), a = Math.cos(((pan + 1) * Math.PI) / 4) * 1.414 * g, b = Math.sin(((pan + 1) * Math.PI) / 4) * 1.414 * g, n = Math.min(x.length, N - o);
    for (let i = Math.max(0, -o); i < n; i++) { const v = x[i]; to[0][o + i] += v * a; to[1][o + i] += v * b; if (s) send[o + i] += v * g * s * wet; }
  };

  // ---- music
  if (ep.music?.length) for (const m of ep.music) {
    const [a, b] = decode(ffmpeg, files(m.file)), g = db(m.gain ?? 0), o = Math.round((m.from || 0) * SR), n = Math.min(N, Math.round((m.to ?? plan.dur) * SR)) - o, off = Math.round((m.offset || 0) * SR), fade = 0.05 * SR;
    for (let i = 0; i < n && i + off < a.length; i++) { const e = Math.min(1, i / fade, (n - i) / fade) * g; music[0][o + i] += a[off + i] * e; music[1][o + i] += b[off + i] * e; }
  } else (ep.style === 'countdown' ? countdown : power)(plan, ep, placer(music, 0.55));
  log('score');

  // ---- effects: heavy hits push the music down for a moment
  const put = placer(sfx), unknown = new Set(), HEAVY = { exboom: 0.4, plusboom: 0.3, hit3: 0.6, slam0: 0.7, slam2: 0.7, suck: 0.5 };
  const LEVEL = { tick: 0.16, type: 0.07, lock: 0.24, charge: 0.2, open: 0.25, brush: 0.2, page: 0.25, tag: 0.4, whip: 0.4, swap: 0.42, riser: 0.42, suck: 0.5, glass: 0.4, bell: 0.45, wind: 0.35, thunder: 0.7, hiss: 0.3, beep: 0.25, choirhit: 0.55, heart: 0.8, sword: 0.5, pop: 0.5, boing: 0.6, squeak: 0.4, slide: 0.45, honk: 0.5, splat: 0.7, stamp: 0.85, drumroll: 0.35, ding: 0.45, trombone: 0.55, splash: 0.4, gulp: 0.6, knock: 0.7, wobble: 0.5 };
  const WET = { exboom: 0.35, plusboom: 0.45, bell: 0.7, choirhit: 0.7, glass: 0.4, sword: 0.45, thunder: 0.4, drumbig: 0.35, hit3: 0.35, hit2: 0.25, tick: 0.15 };
  for (const c of plan.cues) {
    const x = sound(c.name, c.k);
    if (!x) { unknown.add(c.name); continue; }
    put(x, c.t, (LEVEL[c.name] ?? 0.62) * c.gain, c.name === 'tick' || c.name === 'type' ? (((c.k * 37) % 10) / 10 - 0.5) * 0.8 : 0, WET[c.name] ?? 0.12);
    if (HEAVY[c.name]) for (let i = 0, o = Math.round(c.t * SR), n = 0.7 * SR; i < n && o + i < N; i++) if (o + i >= 0) duck[o + i] = Math.min(duck[o + i], HEAVY[c.name] + ((1 - HEAVY[c.name]) * i) / n);
  }
  if (unknown.size) log('unknown sounds skipped: ' + [...unknown].join(', '));
  log('effects');

  // ---- voice: level, gentle compression, and everything else steps back while it speaks
  for (const v of plan.voice) {
    const [a, b] = decode(ffmpeg, files(ep.voiceFiles[v.key])), y = svf(a.map((q, i) => (q + b[i]) / 2), 75, 0.7, 'hp');
    let e = 0, n = 0;
    for (const q of y) if (Math.abs(q) > 0.02) { e += q * q; n++; }
    const g = 0.13 / Math.sqrt(e / Math.max(1, n) || 1e-4);
    let env = 0;
    for (let i = 0; i < y.length; i++) { const q = y[i] * g; env += (Math.abs(q) - env) * (Math.abs(q) > env ? 0.004 : 0.0003); y[i] = q * (env > 0.16 ? (0.16 / env) ** 0.7 : 1); }
    placer(voice)(y, v.t, 1, 0, 0.08);
    for (let i = Math.max(0, Math.round((v.t - 0.12) * SR)), z = Math.min(N, Math.round((v.t + 0.2) * SR) + y.length); i < z; i++) act[i] = 1;
  }

  // ---- sum
  let k = 0;
  const L = new Float32Array(N), R = new Float32Array(N), M = db(ep.mix?.music ?? -7), E = db(ep.mix?.effects ?? -3), V = db(ep.mix?.voice ?? 3);
  hall(send, [L, R], { level: 0.5 * E });
  for (let i = 0; i < N; i++) {
    k += (act[i] - k) * 0.0001;
    const m = duck[i] * M * (1 - 0.62 * k), s = E * (1 - 0.45 * k);
    L[i] += music[0][i] * m + sfx[0][i] * s + voice[0][i] * V;
    R[i] += music[1][i] * m + sfx[1][i] * s + voice[1][i] * V;
  }
  // tone: less weight under 130 Hz, more presence around 3 kHz, so it holds up on phone speakers
  const k1 = 1 - Math.exp((-TAU * 130) / SR);
  for (const x of [L, R]) {
    const bite = svf(x, 2900, 0.7, 'bp'), deep = svf(x, 36, 0.7, 'hp');
    let low = 0;
    for (let i = 0; i < N; i++) { low += (deep[i] - low) * k1; x[i] = deep[i] - 0.76 * low + 0.9 * bite[i]; }
  }
  // look-ahead limiter
  const ahead = Math.round(0.004 * SR);
  let g = 1;
  for (let i = 0; i < N; i++) {
    const j = Math.min(N - 1, i + ahead), p = Math.max(Math.abs(L[j]), Math.abs(R[j])), want = p > 0.8 ? 0.8 / p : 1;
    g += (want - g) * (want < g ? 0.03 : 0.00012);
    L[i] = Math.tanh(L[i] * g * 1.02);
    R[i] = Math.tanh(R[i] * g * 1.02);
  }
  const pcm = Buffer.alloc(44 + N * 4);
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { pcm.writeInt16LE(Math.round(L[i] * 32767), 44 + i * 4); pcm.writeInt16LE(Math.round(R[i] * 32767), 46 + i * 4); }
  fs.writeFileSync(out, pcm);
}
