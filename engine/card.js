// One card: rank slam -> portrait -> the dial fills grade by grade -> reasons, quote, verdict.
import { TEXT, wrapW, wrapC, W, H, V, BT, cl, lerp, ss, out, inn, rnd, pulse, TIER, CAP, C1, C2, tierOf, mixHex, al, PAPER, DIM, GOLD, RED } from './util.js';

export let CX = 950, CY = 456, R = 240, Z = 1; // the dial: centre, radius, and its size against the wide layout
/** Tall films: picture on top, dial in the middle, ladder along the bottom. */
export const layout = () => { CX = 540; CY = 1112; R = 185; Z = R / 240; };
const HX = (i) => [Math.sin((i * Math.PI) / 3), -Math.cos((i * Math.PI) / 3)];
// 60 sits a third of the way out, 100 on the frame, anything above breaks through it
const radius = (v) => R * (v <= 60 ? 0.14 + (0.22 * v) / 60 : v <= 100 ? 0.36 + (0.64 * (v - 60)) / 40 : 1 + (v - 100) * (V ? 0.068 : 0.125));

/** Beats on which the card reaches each of its grades. Short cards squeeze the ladder, never the order. */
export function ladder(p) {
  const n = TIER.indexOf(tierOf(p.total)) + 1;
  const base = [4, 6, 8, 10, 12, 17, 24].slice(0, n), last = base[n - 1];
  const k = Math.min(1, (p.beats - 5) / last);
  const hits = base.map((b) => b * k);
  const starts = [2 * k, ...hits.slice(0, -1).map((b, i) => (i === 4 ? 15.6 * k : i === 5 ? 22.6 * k : b + 0.45 * k))];
  return { n, hits: hits.map((b) => b * BT), starts: starts.map((b) => b * BT) };
}

/** Sound cues, from the same numbers the picture uses. */
export function cues(p, style) {
  const L = ladder(p), q = [];
  const a = (t, name, gain = 1, k = 0) => q.push([t, name, gain, k]);
  a(0, 'slam' + style, p.rank <= 10 ? 1 : 0.8);
  a(0.62, 'open', 0.6);
  L.hits.forEach((h, k) => {
    const s = L.starts[k], lo = k ? CAP[k - 1] : 0;
    if (k < 5) a(s, 'charge', 0.5, k);
    p.scores.forEach((v, i) => {
      if (v <= lo) return;
      a(s + (h - s) * (0.12 + 0.13 * i), 'tick', 0.5, k * 2 + i * 0.5);
      if (v <= CAP[k] || k === L.n - 1) a(h + 0.12 + 0.07 * i, 'lock', 0.5, k);
    });
    a(h, k < 2 ? 'hit1' : k < 4 ? 'hit2' : 'hit3', 0.8 + 0.05 * k, k);
    if (k === 5) { a(h - 2.1, 'riser', 1); a(h, 'exboom', 1); a(h + 0.05, 'glass', 1); }
    if (k === 6) { a(h - 1.5, 'suck', 1); a(h, 'plusboom', 1); a(h + 0.3, 'thunder', 0.9); }
  });
  for (const s of swaps(p, L)) a(s.t, 'swap', 0.8, s.mode);
  const rd = reads(p, L);
  if (p.quote) { a(rd.quote, 'brush', 0.5); for (let i = 0; i < [...p.quote.text].length; i += 2) a(rd.quote + 0.1 + i * 0.04, 'type', 0.25, i % 5); }
  if (p.verdict) a(rd.verdict, 'page', 0.6);
  p.tags.forEach((_, i) => a(rd.tags + i * 0.16, 'tag', 0.6, i));
  a(p.beats * BT - 0.42, 'whip', 0.6);
  return q;
}

// The portrait changes on a grade change: two pictures once, three pictures twice. Four kinds of change.
function swaps(p, L) {
  const n = p.images.length, h = L.hits, last = h[h.length - 1], m = (p.rank * 7) % 4;
  if (n < 2) return [];
  if (n === 2) return [{ t: last, mode: m, d: 0.75 }];
  if (h.length >= 6) return [{ t: h[3], mode: m, d: 0.8 }, { t: h[5], mode: (m + 2) % 4, d: 0.7 }];
  return [{ t: h[Math.max(0, h.length - 3)], mode: m, d: 0.75 }, { t: last, mode: (m + 1) % 4, d: 0.75 }];
}
function reads(p, L) {
  const last = L.hits[L.hits.length - 1];
  return { quote: Math.min(last + 0.35, L.hits[Math.min(2, L.hits.length - 1)] + 0.4), tags: last + 0.25, verdict: last + (p.rank <= 10 ? 1.3 : 0.55), fact: 2.2 * BT };
}

// Two engraved rings around the dial, drawn once.
let ringCache;
function rings(word) {
  if (ringCache) return ringCache;
  const make = () => {
    const cv = new OffscreenCanvas(900, 900), c = cv.getContext('2d');
    c.translate(450, 450);
    c.strokeStyle = c.fillStyle = '#fff';
    return [cv, c];
  };
  const [a, c] = make(), [b, d] = make();
  const circle = (r, w, al_) => { c.globalAlpha = al_; c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); };
  circle(288, 1.4, 0.7); circle(330, 1.4, 0.5); circle(334, 0.8, 0.3);
  let s = word + ' / ';
  while ([...s].length < (TEXT.cjk ? 26 : 64)) s += word + ' / ';
  c.font = `${TEXT.weight.Label || ''}25px Label`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  [...s].forEach((k, i, A) => { c.save(); c.rotate((i / A.length) * Math.PI * 2); c.globalAlpha = 0.75; c.fillText(k, 0, -309); c.restore(); });
  for (let i = 0; i < 180; i++) { c.save(); c.rotate((i / 90) * Math.PI); c.globalAlpha = i % 15 ? 0.3 : 0.8; c.fillRect(-0.6, -346, 1.2, i % 15 ? 6 : 12); c.restore(); }
  for (let i = 0; i < 12; i++) {
    d.save();
    d.rotate((i / 12) * Math.PI * 2);
    d.globalAlpha = 0.8;
    for (let j = 0; j < 11; j++) d.fillRect(-30 + j * 5.6, -402, 1 + Math.floor(rnd(i * 13 + j) * 3.4), 10 + Math.floor(rnd(i * 7 + j * 3) * 2) * 12);
    d.restore();
  }
  d.globalAlpha = 0.35; d.lineWidth = 1; d.beginPath(); d.arc(0, 0, 412, 0, 7); d.stroke();
  d.setLineDash([2, 9]); d.lineWidth = 3; d.beginPath(); d.arc(0, 0, 368, 0, 7); d.stroke();
  return (ringCache = [a, b]);
}

/** Everything the picture needs to know about the climb at time t. */
function state(p, t) {
  const L = ladder(p), n = L.n;
  let k = -1;
  for (let i = 0; i < n; i++) if (t >= L.hits[i]) k = i;
  const tier = k < 0 ? TIER[0] : TIER[k], since = k < 0 ? 9 : t - L.hits[k];
  const value = (v, i) => {
    let x = 0;
    for (let j = 0; j < n; j++) {
      const a = Math.min(v, j ? CAP[j - 1] : 0), b = Math.min(v, j === n - 1 ? 999 : CAP[j]);
      if (b <= a || t < L.starts[j]) continue;
      const q = (t - L.starts[j]) / (L.hits[j] - L.starts[j]);
      x = lerp(a, b, cl(j >= 5 ? inn(q) ** 0.8 : ss(q * 1.15 - i * 0.025)));
    }
    return x;
  };
  const vals = p.scores.map(value);
  let tot = 0;
  for (let j = 0; j < n; j++) {
    const a = Math.min(p.total, j ? CAP[j - 1] : 0), b = Math.min(p.total, CAP[j]);
    if (t >= L.starts[j] && b > a) tot = lerp(a, b, ss((t - L.starts[j]) / (L.hits[j] - L.starts[j])));
  }
  const old = k <= 0 ? TIER[0] : TIER[k - 1], mx = k < 0 ? 1 : ss(since / 0.09);
  let tension = 0; // the long breath before the last two grades
  for (let j = 5; j < n; j++) { const h = L.hits[j], w = j === 5 ? 2.4 : 1.6; if (t < h && t > h - w) tension = ((t - (h - w)) / w) ** 2; }
  return {
    L, k, tier, since, vals, tot, tension,
    c1: mixHex(C1[old], C1[tier], mx), c2: mixHex(C2[old], C2[tier], mx),
    energy: k < 0 ? 0.1 : 0.12 + 0.15 * k + (0.8 * pulse(since, 0.7) * (1 + k * 0.2)) / 2,
  };
}

export function drawCard(X, p, t, style, ringWord) {
  const { T, G, gpu, hex } = X, st = state(p, t), { L, c1, c2 } = st, D = p.beats * BT;
  const hud = out((t - 0.55) / 0.6), end = ss((t - (D - 0.42)) / 0.42), S = swaps(p, L), RD = reads(p, L), EN = !TEXT.cjk;
  const fx = { sh: [0, 0], zb: 0, ca: 0.0022, flash: 0, rot: 0, zoom: 1, bloom: 0.62, rays: 0, inv: 0, glit: 0, vig: 0.75, grain: 0.05, fcol: [1, 1, 1], zc: [CX / W, 1 - CY / H] };

  // ---- camera: every grade hits harder than the one before
  L.hits.forEach((h, k) => {
    const d = t - h;
    if (d < 0 || d > 2) return;
    const w = [0.35, 0.5, 0.7, 0.95, 1.25, 2.2, 3][k], e = Math.exp(-d * 8);
    fx.sh[0] += w * 0.0062 * e * Math.sin(d * 92 + k);
    fx.sh[1] += w * 0.0062 * e * Math.cos(d * 77 + k * 2);
    fx.zb += w * 0.1 * Math.exp(-d * 10);
    fx.ca += w * 0.006 * Math.exp(-d * 6);
    fx.flash += (k >= 5 ? 1.15 : 0.1 + 0.06 * k) * Math.exp(-d * (k >= 5 ? 13 : 16));
    fx.zoom += w * 0.022 * Math.exp(-d * 5);
    fx.rays += (k >= 3 ? 0.25 + 0.35 * (k - 3) : 0) * Math.exp(-d * 1.6);
    if (k >= 4) fx.glit += 0.5 * Math.exp(-d * 9);
    if (k === 6 && d < 0.32) fx.inv = d < 0.2 ? 1 : 1 - (d - 0.2) / 0.12;
  });
  const ten = st.tension;
  if (ten > 0) { fx.sh[0] += ten * 0.0035 * Math.sin(t * 71); fx.sh[1] += ten * 0.0035 * Math.sin(t * 83); fx.zoom += ten * 0.05; fx.ca += ten * 0.006; fx.vig += ten * 0.5; }
  if (st.k >= 4) fx.rays += 0.1 + 0.05 * (st.k - 4);
  fx.zoom *= lerp(1.1, 1, out(t / 1.1)) * (1 + 0.012 * Math.sin(t * 0.45)) * lerp(1, 1.16, end * end);
  fx.zb += 0.16 * Math.exp(-t * 9) + 0.22 * end * end;
  fx.rot = 0.004 * Math.sin(t * 0.37 + p.rank) + end * end * 0.02;
  fx.flash += 0.35 * Math.exp(-t * 14);
  fx.fadeb = 1 - 0.55 * end * end;

  // ---- background
  gpu.clear(gpu.scene);
  gpu.pass('bg', gpu.half, { col: hex(c1), col2: hex(c2), t: t + p.rank * 31, energy: st.energy + ten * 0.4, seed: p.rank * 0.37 + 0.1 });
  gpu.pass('quad', gpu.scene, { A: gpu.half.t, k: 1, a: 1 });

  // ---- portrait
  let ia = 0, ib = 0, pp = 0, mode = 0, lt = 9;
  S.forEach((s, i) => { if (t >= s.t - 0.12) { ia = i; ib = i + 1; pp = cl((t - s.t + 0.12) / s.d); mode = s.mode; lt = t - s.t; } });
  const A = p.images[ia], B = p.images[ib] || A;
  const crop = (m, k) => {
    const s = (m.fh * m.h) / (m.want ?? (m.line ? 165 : 285)), z = s / (1 + 0.05 * ss(t / D) + 0.02 * k);
    return [z / m.w, z / m.h, m.fx - ((m.tx ?? 352) * z) / m.w, m.fy - ((m.ty ?? 395) * z) / m.h];
  };
  // tall: the picture fills the top of the frame and the face stays left of the quote
  const cropTall = (m, k) => {
    const want = Math.min(500, Math.max(290, (1090 * m.fh * m.h) / m.w, (m.fh * 800) / (m.fy + 0.55))), s = (m.fh * m.h) / want, z = s / (1 + 0.05 * ss(t / D) + 0.02 * k), wd = m.w / s, hd = m.h / s;
    const x = wd < 1085 ? 540 + (m.fx - 0.5) * wd : Math.min(m.fx * wd - 4, Math.max(1084 - (1 - m.fx) * wd, 430)), y = Math.min(m.fy * hd - 4, 350);
    return [z / m.w, z / m.h, m.fx - (x * z) / m.w, m.fy - (y * z) / m.h];
  };
  const cropped = V ? cropTall : crop;
  gpu.pass('port', gpu.scene, {
    A: gpu.image(A.url), B: gpu.image(B.url), ra: cropped(A, ia), rb: cropped(B, ib), p: pp, mode, t, inn: cl((t - 0.28) / 0.75),
    line0: A.line ? 1 : 0, line1: B.line ? 1 : 0, key0: A.key ? 1 : 0, key1: B.key ? 1 : 0,
    flash: 0.9 * pulse(lt, 0.16) * (pp > 0 ? 1 : 0) + 0.6 * pulse(t - 0.3, 0.12) * (t > 0.3 ? 1 : 0),
    dim: 1, col: hex(c1), sway: [Math.sin(t * 0.55 + p.rank), Math.cos(t * 0.43) * 0.6], seed: p.rank * 0.13 + ia,
  }, 'over');

  // ---- the polygon and its fire
  const jit = ten * 7;
  const P = st.vals.map((v, i) => {
    const h = HX(i), bump = 1 + 0.05 * pulse(st.since, 0.25) * (st.k >= 0 ? 1 : 0);
    const r = Math.min(radius(v) * bump, i === 3 ? 376 * Z : 1e9) + (rnd(i + Math.floor(t * 40)) - 0.5) * jit;
    return [CX + h[0] * r, CY + h[1] * r];
  });
  const polyOn = ss((t - L.starts[0]) / 0.4);
  const power = [0, 0.05, 0.2, 0.5, 0.85, 1.15, 0.95][Math.max(0, st.k)] * (st.k < 0 ? 0 : 1) + ten * 0.5;
  if (polyOn > 0) gpu.pass('fire', gpu.scene, { P: new Float32Array(P.flat()), ctr: [CX, CY], col: hex(c1), col2: hex(c2), t, power, fill: (st.k >= 6 ? 0.34 : 0.5) * polyOn, R: R * 1.35 }, 'add');

  // ---- glow layer
  const g = G.c, a0 = hud * (1 - end * 0.6), [r1, r2] = rings(ringWord);
  G.clear();
  g.globalCompositeOperation = 'lighter';
  const spin = t * 0.05 + p.rank, burst = st.k >= 0 ? 0.05 * pulse(st.since, 0.35) : 0, open = lerp(1.5, 1, out((t - 0.5) / 0.9));
  const ring = (img, rot, sc, a) => {
    sc *= Z;
    X.tmp.clear();
    const q = X.tmp.c;
    q.save(); q.translate(CX, CY); q.rotate(rot); q.scale(sc, sc); q.drawImage(img, -450, -450); q.restore();
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = c1;
    q.fillRect(0, 0, W, H);
    g.globalAlpha = a;
    g.drawImage(X.tmp.cv, 0, 0, W, H);
    g.globalAlpha = 1;
  };
  ring(r1, spin * (1 + st.k * 0.12) + burst * 3, open * (1 + burst), 0.55 * a0);
  ring(r2, -spin * 1.4, open * (1 + burst * 1.6), (0.28 + 0.08 * Math.max(0, st.k)) * a0);
  g.save();
  g.globalAlpha = a0;
  // the frame cracks before the sixth grade and is blown apart on it
  const broke = t - (L.hits[5] ?? 1e9), hexagon = (k) => [0, 1, 2, 3, 4, 5].map((i) => [CX + HX(i)[0] * R * k, CY + HX(i)[1] * R * k]);
  if (broke < 0) {
    [1, 0.8, 0.6, 0.4].forEach((k, i) => G.line(hexagon(k * (1 + burst)), al(c1, i ? 0.16 : 0.55), i ? 1 : 2.2, true));
    hexagon(1).forEach((q) => G.line([[CX, CY], q], al(c1, 0.2), 1));
    if (ten > 0) for (let i = 0; i < 22; i++) {
      const a = rnd(i * 3 + 1) * 6.28, r0 = R * (0.35 + 0.6 * rnd(i * 5)), l = R * 0.5 * rnd(i * 7) * ten * 1.6;
      let x = CX + Math.cos(a) * r0, y = CY + Math.sin(a) * r0;
      const pts = [[x, y]];
      for (let j = 1; j < 5; j++) { const b = a + (rnd(i * 11 + j) - 0.5) * 1.7; x += (Math.cos(b) * l) / 4; y += (Math.sin(b) * l) / 4; pts.push([x, y]); }
      G.line(pts, al('#fff4dd', ten), 1.6);
    }
  } else {
    for (let i = 0; i < 120; i++) {
      const a = rnd(i * 1.7) * 6.283, sp = 260 + 1500 * rnd(i * 2.3) ** 1.6, d = 1 - Math.exp(-broke * 2.6), r = R * (0.55 + 0.5 * rnd(i * 3.1)) + sp * d;
      const x = CX + Math.cos(a) * r, y = CY + Math.sin(a) * r + 110 * broke * broke, s = (6 + 34 * rnd(i * 4.7) ** 2) * cl(1.5 - broke * 0.55), ro = broke * (rnd(i) * 10 - 5) + i;
      const f = Math.abs(Math.cos(broke * (3 + rnd(i * 9) * 6) + i));
      if (s > 1 && broke < 2.8) G.poly([0, 1, 2].map((k) => { const b = ro + k * 2.1 + rnd(i * k + 3) * 0.6; return [x + Math.cos(b) * s, y + Math.sin(b) * s * (0.25 + 0.75 * f)]; }), al(i % 3 ? c1 : '#fff2d8', (0.12 + 0.6 * f) * cl(1.6 - broke * 0.7)));
    }
    [0.8, 0.6, 0.4].forEach((k) => G.line(hexagon(k), al(c1, 0.14), 1, true));
  }
  if (polyOn > 0) P.forEach((q, i) => {
    const hot = st.vals[i] < p.scores[i] - 0.01 ? 1 : 0.35;
    G.at(q[0], q[1], 1, t * 2, () => G.poly([[0, -9], [9, 0], [0, 9], [-9, 0]].map((z) => z.map((v) => v * (1 + 0.4 * hot))), al('#fff8ea', 0.95)));
    G.arc(q[0], q[1], 14 + 5 * Math.sin(t * 9 + i) * hot, 0, 7, al(c1, 0.8), 2);
  });
  // shock rings and streaks
  L.hits.forEach((h, k) => {
    const d = t - h;
    if (d < 0 || d > 1.6) return;
    const w = [0.5, 0.6, 0.8, 1, 1.3, 1.8, 2.2][k];
    for (let j = 0; j < 1 + k; j++) {
      if (d < j * 0.06) continue;
      const e = out((d - j * 0.06) / (0.9 + 0.1 * k));
      G.arc(CX, CY, R * 0.5 + e * R * (1.6 + 0.75 * k) * (1 - j * 0.09), 0, 7, al(j % 2 ? c2 : '#fff3dc', (1 - e) ** 1.4), (16 - j * 2) * (1 - e) * w + 1);
    }
    if (k >= 3) for (let i = 0; i < 26 + k * 8; i++) {
      const a = rnd(i + k * 50) * 6.283, e = out(d / 0.7), r0 = R * 0.7 + e * 700, r9 = r0 + (60 + 260 * rnd(i * 3)) * (1 - e);
      G.line([[CX + Math.cos(a) * r0, CY + Math.sin(a) * r0], [CX + Math.cos(a) * r9, CY + Math.sin(a) * r9]], al(i % 3 ? c1 : '#fff', (1 - e) * 0.9), 1 + 3 * rnd(i));
    }
  });
  // lightning for the top grades
  if (st.k >= 4 || ten > 0) for (let i = 0; i < (st.k >= 5 ? 7 : 3); i++) {
    const s = Math.floor(t * 14 + i * 0.37);
    if (rnd(s * 3.3 + i * 17) < 0.45 && ten < 0.3) continue;
    const a = rnd(s + i * 9) * 6.283, l = R * (1.1 + 0.9 * rnd(s * 2 + i)), q = [];
    let x = CX + Math.cos(a) * R * 0.9, y = CY + Math.sin(a) * R * 0.9;
    for (let j = 0; j < 9; j++) { q.push([x, y]); const b = a + (rnd(s * 5 + j * 3 + i) - 0.5) * 2.3; x += (Math.cos(b) * l) / 8; y += (Math.sin(b) * l) / 8; }
    G.line(q, al(st.k >= 6 ? C2[TIER[6]] : '#ffe9cf', 0.9), 2.4);
    G.line(q, al(c1, 0.35), 8);
  }
  g.restore();
  rankSlam(X, p, t, style, c1, c2, true);

  // the grade letter: arrives big, settles in the dial
  const letter = (pen, glow) => {
    if (st.k < 0) return;
    const c = pen.c, d = st.since, n = [...st.tier].length;
    const s = (st.k >= 5 ? lerp(lerp(8, st.k === 6 ? 3.1 : 2.6, out(d / 0.16)), 1, ss((d - (st.k === 6 ? 0.95 : 0.7)) / 0.35)) : lerp(3.4 + st.k * 0.35, 1, out(d / 0.24))) * (1 + 0.1 * pulse(d - 0.2, 0.3) * (d > 0.2 ? 1 : 0)) * Z;
    const size = n <= 1 ? 200 : n === 2 ? 180 : n === 3 ? 150 : 440 / n;
    c.save();
    c.globalAlpha = cl(d / 0.05) * a0;
    pen.at(CX, CY - 6, s, (1 - out(d / 0.3)) * -0.12, () => {
      pen.font(size, 'Display');
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (glow) { c.fillStyle = al(c1, 0.85); c.fillText(st.tier, 0, 8); return; }
      c.lineJoin = 'round'; c.lineWidth = 12; c.strokeStyle = '#070a10e8'; c.strokeText(st.tier, 0, 8);
      const gr = c.createLinearGradient(0, -size * 0.45, 0, size * 0.5);
      gr.addColorStop(0, '#fffdf4'); gr.addColorStop(0.48, mixHex(c1, '#ffffff', 0.55)); gr.addColorStop(0.52, c1); gr.addColorStop(1, mixHex(c1, '#200a08', 0.45));
      c.fillStyle = gr;
      c.fillText(st.tier, 0, 8);
    });
    c.restore();
  };
  letter(G, true);

  // the ladder on the right
  const MX = EN ? 1562 : 1492, M0 = 846, M1 = 128, rung = (i) => lerp(M0, M1, i / 6), MY = 1712, X0 = 112, X1 = 962, step = (i) => lerp(X0, X1, i / 6);
  let lv = -1;
  for (let j = 0; j < L.n; j++) if (t >= L.starts[j]) lv = j - 1 + cl((t - L.starts[j]) / (L.hits[j] - L.starts[j]));
  const yy = lv < 0 ? lerp(M0 + 46, M0, cl(lv + 1)) : rung(lv);
  if (V) { // along the bottom instead
    const xx = lv < 0 ? lerp(X0 - 52, X0, cl(lv + 1)) : step(lv), q = g.createLinearGradient(X0 - 52, 0, xx, 0);
    q.addColorStop(0, al(c1, 0.25)); q.addColorStop(1, al(c1, 1));
    g.save();
    g.globalAlpha = a0;
    g.fillStyle = q;
    g.fillRect(X0 - 52, MY - 5, xx - X0 + 52, 10);
    G.arc(xx, MY, 12 + 4 * Math.sin(t * 12), 0, 7, '#fff6e2', 3);
    G.line([[xx, MY - 26], [xx, MY + 26]], al('#ffffff', 0.9), 2);
    for (let i = 0; i <= st.k; i++) { const e = 1 + pulse(t - L.hits[i], 0.4) * 2; G.poly([[0, -10], [10, 0], [0, 10], [-10, 0]].map((z) => [step(i) + z[0] * e, MY + z[1] * e]), C1[TIER[i]]); }
    g.restore();
  }
  g.save();
  g.globalAlpha = V ? 0 : a0;
  const gr = g.createLinearGradient(0, M0 + 46, 0, yy);
  gr.addColorStop(0, al(c1, 0.25)); gr.addColorStop(1, al(c1, 1));
  g.fillStyle = gr;
  g.fillRect(MX - 5, yy, 10, M0 + 46 - yy);
  G.arc(MX, yy, 12 + 4 * Math.sin(t * 12), 0, 7, '#fff6e2', 3);
  G.line([[MX - 26, yy], [MX + 26, yy]], al('#ffffff', 0.9), 2);
  for (let i = 0; i <= st.k; i++) { const e = 1 + pulse(t - L.hits[i], 0.4) * 2; G.poly([[0, -10], [10, 0], [0, 10], [-10, 0]].map((q) => [MX + q[0] * e, rung(i) + q[1] * e]), C1[TIER[i]]); }
  g.restore();
  gpu.canvas(gpu.txG, G.cv);
  gpu.pass('tex', gpu.scene, { A: gpu.txG, k: 1.75, a: 1 }, 'add');

  // ---- particles
  const bursts = L.hits.map((h, k) => ({ x: CX, y: CY, t: h, p: [0.5, 0.65, 0.85, 1.05, 1.35, 2.1, 2.6][k], c: hex(C1[TIER[k]]), r: R * 0.6 })).filter((b) => t >= b.t && t - b.t < 2.2);
  if (t < 2) bursts.push({ x: W / 2, y: H / 2, t: 0, p: 1.1, c: hex(c1), r: 60 });
  S.forEach((s) => { if (t >= s.t && t - s.t < 2) bursts.push({ x: V ? 450 : 420, y: V ? 350 : 430, t: s.t, p: 0.7, c: hex(c2), r: 120 }); });
  gpu.particles(t, bursts, 380 + Math.max(0, st.k) * 160, hex(c1).map((x) => x * 0.9 + 0.06));

  // ---- text layer
  T.clear();
  const c = T.c;
  c.save();
  c.globalAlpha = a0;
  if (t > 0.6) {
    c.save();
    c.translate(0, V ? 38 : 0);
    c.globalAlpha = a0 * out((t - 0.62) / 0.4);
    T.font(30, 'Display').txt('NO.', 62, 92, c1);
    T.font(132, 'Display');
    const q = c.createLinearGradient(0, 40, 0, 170);
    q.addColorStop(0, '#fffaf0'); q.addColorStop(1, mixHex(c1, '#ffffff', 0.35));
    T.txt(String(p.rank).padStart(2, '0'), 112, 168, q);
    c.restore();
  }
  // name block
  const NY = V ? -250 : 0;
  {
    const nb = out((t - 0.75) / 0.5), n = [...p.name].length, px = n <= 3 ? 136 : n === 4 ? 122 : 100, NM = EN ? p.name.toUpperCase() : p.name, AL = EN ? p.alias.toUpperCase() : p.alias;
    c.save();
    c.translate(-60 * (1 - nb), NY);
    c.globalAlpha = a0 * nb;
    if (AL) {
      T.font(EN ? 37 : 34, 'Label');
      const w = T.w(AL) + 44;
      c.save(); c.translate(60, 770); c.transform(1, 0, -0.18, 1, 0, 0); T.rect(0, 0, w * out((t - 0.8) / 0.35), 54, RED); c.restore();
      T.txt(AL, 78, EN ? 811 : 809, '#fff7ea');
    }
    EN ? T.fit(NM, 126, 'Name', 640) : T.fit(NM, px, 'Name', 640);
    c.shadowColor = '#000c'; c.shadowBlur = 26;
    T.txt(NM, EN ? 58 : 54, EN ? 952 : 842 + px * 0.72, PAPER);
    c.restore();
    T.font(EN ? 34 : 29, 'Label');
    c.globalAlpha = a0 * out((t - 1) / 0.5);
    const cw = T.w(p.side);
    T.txt(p.side, 60, 996 + NY, GOLD);
    if (p.trait) T.txt('/  ' + p.trait, 60 + cw + 16, 996 + NY, DIM);
    c.globalAlpha = a0;
  }
  // tags slam in
  {
    let x = 60;
    p.tags.forEach((s, i) => {
      const d = t - RD.tags - i * 0.16, px = EN ? 31 : 28;
      T.font(px, 'Label');
      const w = T.w(s) + 36;
      if (d > 0) T.at(x + w / 2, 1036 + NY, lerp(2.1, 1, out(d / 0.2)), (1 - out(d / 0.2)) * 0.2, () => {
        c.save(); c.transform(1, 0, -0.18, 1, 0, 0); T.rect(-w / 2, -21, w, 42, i ? '#0b1119e0' : c1);
        if (i) { c.strokeStyle = c1; c.lineWidth = 2; c.strokeRect(-w / 2, -21, w, 42); }
        c.restore();
        T.font(px, 'Label').txt(s, 0, 10, i ? PAPER : '#0a0c10', 'center');
      }, cl(d / 0.06) * a0);
      x += w + 16;
    });
  }
  // what the current picture is
  const label = p.images[pp > 0.5 ? ib : ia]?.label;
  if (label) {
    const d = S.length && lt < 9 && pp > 0.5 ? lt - 0.3 : t - 1.1;
    T.font(EN ? 28 : 25, 'Label');
    c.globalAlpha = a0 * out(d / 0.4);
    const ly = V ? 160 : 126;
    T.rect(250, ly, T.w(label) + 34, 42, '#070b11c8');
    T.rect(250, ly, 5, 42, c1);
    T.txt(label, 270, ly + 30, PAPER);
    c.globalAlpha = a0;
  }
  // six axes: name, live grade, live score, then the reason
  p.scores.forEach((v, i) => {
    const h = HX(i), side = i === 0 || i === 3 ? 0 : i < 3 ? 1 : -1, x = CX + h[0] * 394, y = CY + h[1] * (i === 0 ? 392 : 394), val = st.vals[i];
    let lockT = 1e9;
    for (let k = 0; k < L.n; k++) if (v <= CAP[k] || k === L.n - 1) { lockT = L.hits[k] + 0.12 + 0.07 * i; break; }
    const d = t - lockT, shown = Math.floor(val + 0.02);
    const tr = st.k === L.n - 1 ? tierOf(shown) : TIER[Math.min(TIER.indexOf(tierOf(v)), Math.max(0, Math.min(st.k < 0 ? 0 : st.k + (val > CAP[st.k] ? 1 : 0), 6)))];
    const col = mixHex(C1[tr], '#ffffff', 0.12), ox = side === 0 ? x : V ? CX + side * 200 : side > 0 ? x - 46 : x + 46, oy = V ? CY + (i === 0 ? -288 : i === 3 ? 232 : i === 1 || i === 5 ? -112 : 64) : i === 0 ? y - 18 : i === 3 ? y : y - 26;
    c.save();
    c.globalAlpha = a0 * out((t - 0.9 - i * 0.05) / 0.4);
    const why = p.why[i], wf = EN ? 28 : 25, df = EN ? 35 : 30, name = p.axes[i], vs = String(shown);
    T.font(wf, 'Body'); const ww = T.w(why);
    T.font(42, 'Display'); const vw = T.w(vs);
    T.font(34, 'Display'); const tw = T.w(tr);
    T.font(df, 'Label');
    const bw = Math.min(Math.max(18 + T.w(name) + 18 + tw + 12 + vw + 14, ww + 30), V && side ? 326 : 1e9), bx = side === 0 ? ox - bw / 2 : side > 0 ? ox : ox - bw, by = oy - 22;
    T.rect(bx, by, bw, 58, '#060a10b8');
    T.rect(side < 0 ? bx + bw - 4 : bx, by, 4, 58, col);
    T.fit(name, df, 'Label', bw - 18 - 18 - tw - 12 - vw - 14); T.txt(name, bx + 18, by + 41, PAPER);
    T.font(42, 'Display').txt(vs, bx + bw - 14, by + 46, '#fffaf0', 'right');
    T.font(34, 'Display').txt(t > L.starts[0] + 0.2 ? tr : '', bx + bw - 26 - vw, by + 44, col, 'right');
    if (d > 0) {
      const e = out(d / 0.3);
      c.globalAlpha = a0 * e;
      c.save();
      c.beginPath(); c.rect(bx, by + 58, bw * e, 40); c.clip();
      T.rect(bx, by + 58, bw, 38, al(mixHex(C1[tr], '#05080c', 0.72), 0.92));
      T.fit(why, wf, 'Body', bw - 26); T.txt(why, side < 0 ? bx + bw - 15 : side > 0 ? bx + 15 : bx + bw / 2, by + 86, PAPER, side < 0 ? 'right' : side > 0 ? 'left' : 'center');
      c.restore();
      if (d < 0.25) { c.globalAlpha = (1 - d / 0.25) * 0.8; T.rect(bx, by, bw, 96, '#fff3dc'); }
    }
    c.restore();
  });
  letter(T, false);
  if (t > L.starts[0]) {
    c.save();
    c.globalAlpha = a0 * out((t - L.starts[0]) / 0.3);
    T.font(40, 'Display');
    c.lineWidth = 8; c.strokeStyle = '#070a10e0'; c.lineJoin = 'round'; c.textAlign = 'center';
    c.strokeText(st.tot.toFixed(1), CX, CY + 128 * Z);
    T.txt(st.tot.toFixed(1), CX, CY + 128 * Z, '#fff6e4', 'center');
    c.restore();
  }
  // ladder names; the ones still out of reach stay a question mark
  if (V) {
    T.rect(X0 - 52, MY - 1, X1 - X0 + 104, 2, '#ffffff30');
    for (let i = 0; i < 7; i++) { const now = st.k === i; T.fit(TIER[i], now ? 56 : 36, 'Display', now ? 170 : 126); T.txt(i <= Math.max(st.k + 1, 3) ? TIER[i] : '?', step(i), MY + (now ? 78 : 66), st.k >= i ? mixHex(C1[TIER[i]], '#ffffff', now ? 0.25 : 0) : '#6b7b88', 'center'); }
  } else for (let i = 0; i < 7; i++) {
    const now = st.k === i;
    T.font(now ? (EN ? 44 : 52) : EN ? 28 : 32, 'Display');
    T.txt(i <= Math.max(st.k + 1, 3) ? TIER[i] : '?', MX + (EN ? 20 : 30), rung(i) + (now ? 19 : 12), st.k >= i ? mixHex(C1[TIER[i]], '#ffffff', now ? 0.25 : 0) : '#5b6b78');
  }
  if (!V) T.rect(MX - 1, M1, 2, M0 + 46 - M1, '#ffffff30');
  if (p.quote && t > RD.quote) (EN ? quoteLatin : quoteCjk)(T, p.quote, t - RD.quote, c1, a0);
  band(T, p, t, RD, c1, a0);
  c.restore();
  rankSlam(X, p, t, style, c1, c2, false);
  gpu.canvas(gpu.txT, T.cv);
  gpu.post({ t, ...fx });
}

// The quote writes itself down the right edge.
function quoteLatin(T, q, d, c1, a0) {
  const c = T.c, x1 = V ? 1044 : 1876;
  let px = 46, lines;
  for (; px > 26; px -= 2) { T.font(px, 'Quote'); lines = wrapW(T, q.text, 224); if (lines.length * px * 1.16 < 470 && Math.max(...lines.map((l) => T.w(l))) <= 226) break; }
  const lh = px * 1.16;
  c.save(); c.globalAlpha = a0 * out(d / 0.35); T.font(150, 'Display'); T.txt('“', x1 + 4, 232, c1, 'right'); c.restore();
  const n = Math.floor(d / 0.026);
  let used = 0;
  lines.forEach((l, i) => {
    const m = cl(n - used, 0, l.length);
    used += l.length;
    if (m <= 0) return;
    T.font(px, 'Quote');
    c.save();
    if (V) { c.shadowColor = '#000'; c.shadowBlur = 16; }
    if (m < l.length) { c.shadowColor = c1; c.shadowBlur = 16; }
    T.txt(l.slice(0, m), x1 - T.w(l), 206 + i * lh, m < l.length ? '#fff' : PAPER);
    c.restore();
  });
  const y = 206 + (lines.length - 1) * lh + 50;
  c.globalAlpha = a0 * out((d - q.text.length * 0.026) / 0.4);
  T.font(28, 'Body');
  wrapW(T, q.src, 226).forEach((l, i) => T.txt(l, x1, y + i * 31, GOLD, 'right'));
  c.globalAlpha = a0;
  T.rect(x1 + 14, 170, 3, (y - 150) * out(d / 0.8), c1);
}

// Chinese and Japanese quotes are set in vertical columns.
function quoteCjk(T, Q, d, c1, a0) {
  const c = T.c, q = [...Q.text].map((k) => ({ '“': '「', '”': '」', '‘': '『', '’': '』' })[k] || k), n = q.length;
  const per = n > 20 ? Math.ceil(n / 3) : n > 10 ? Math.ceil(n / 2) : n, px = per > 10 ? 48 : 52, lh = px * 1.17, cw = px * 1.42, x0 = V ? 1026 : 1848, MARK = '，。；：、！？……';
  let col = 0, row = -1;
  const pos = q.map((k) => {
    const pn = '，。；：、！？」』》〉'.includes(k);
    if (row + 1 >= per && !pn) { col++; row = 0; } else if (!(pn && row < 0)) row++;
    return [col, row];
  });
  q.forEach((k, i) => {
    const e = cl(d / 0.055 - i);
    if (e <= 0) return;
    const mark = MARK.includes(k) && k !== '…', x = x0 - pos[i][0] * cw - px / 2 + (mark ? px * 0.55 : 0), y = 140 + pos[i][1] * lh + px * 0.86 - (mark ? px * 0.52 : 0);
    c.save();
    c.globalAlpha = a0 * e;
    T.font(px, 'Quote');
    if (V) { c.shadowColor = '#000'; c.shadowBlur = 12; }
    if (e < 1) { c.shadowColor = c1; c.shadowBlur = 20; }
    if ('「」『』《》〈〉—…'.includes(k)) { c.translate(x, y - px * 0.36); c.rotate(Math.PI / 2); T.txt(k, 0, px * 0.36, PAPER, 'center'); } else T.txt(k, x, y, PAPER, 'center');
    c.restore();
  });
  c.globalAlpha = a0 * out(d / 0.5);
  T.rect(x0 + 12, 140, 3, per * lh * out(d / 0.8), c1);
  c.globalAlpha = a0 * out((d - n * 0.055) / 0.5);
  const y = 140 + (Math.max(...pos.map((v) => v[1])) + 1) * lh + 50;
  T.fit(Q.src, 26, 'Body', 330);
  T.txt(Q.src, x0 + 12, y, GOLD, 'right');
  c.globalAlpha = a0;
}

// Bottom band: a surprising fact first, the outside verdict afterwards.
function band(T, p, t, RD, c1, a0) {
  const c = T.c, EN = !TEXT.cjk, bx = V ? 60 : 726, by = V ? 1470 : 948, d1 = t - RD.fact, d2 = p.verdict ? t - RD.verdict : -1, e1 = out(d1 / 0.4) * (1 - out(d2 / 0.25));
  if (p.fact && e1 > 0) {
    c.globalAlpha = a0 * e1;
    T.fit(p.fact, EN ? 42 : V ? 39 : 33, 'Body', V ? 920 : 1120);
    const f = [...p.fact].slice(0, Math.floor(d1 / (EN ? 0.02 : 0.035))).join('');
    T.rect(bx, by + 18, 5, 58, c1);
    T.txt(f, bx + 26, by + 59, '#dfe8ee');
    if (f.length < p.fact.length) T.rect(bx + 26 + T.w(f) + 4, by + 30, 3, 36, c1);
  }
  if (d2 > 0) {
    const s = p.verdict, mw = W - bx - 54 - 90, k = lerp(2.2, 1, out(d2 / 0.22));
    c.globalAlpha = a0 * out(d2 / 0.4);
    T.rect(bx, by - 2, W - bx - 54, 2, al(c1, 0.5));
    c.save(); c.translate(bx + 28, by + 58); c.scale(k, k); T.rect(-28, -42, 56, 96, RED); T.font(120, 'Display').txt('“', 0, 72, '#fff4e2', 'center'); c.restore();
    let px = EN ? (V ? 44 : 39) : V ? 42 : 35, lines = [];
    if (EN) for (; px > 26; px--) { T.font(px, 'Quote'); lines = wrapW(T, s.text, mw); if (lines.length <= 2) break; }
    else {
      T.font(px, 'Quote');
      lines = wrapC(T, s.text, mw);
    }
    const n = Math.floor((d2 - 0.1) / (EN ? 0.016 : 0.028));
    let used = 0;
    lines.forEach((l, i) => { const cs = [...l], m = cl(n - used, 0, cs.length); used += cs.length; T.font(px, 'Quote').txt(cs.slice(0, m).join(''), bx + 82, by + (V ? 40 : 36) + i * (V ? 54 : 44), PAPER); });
    c.globalAlpha = a0 * out((d2 - 0.7) / 0.4);
    const from = [s.by, s.src].filter(Boolean).join(EN ? ', ' : ' ');
    T.fit(from, EN ? 29 : 26, 'Body', V ? 900 : 1100); T.txt(from, V ? W - 60 : 1864, by + (lines.length > 1 ? (V ? 146 : 122) : V ? 98 : 88) + (lines.length > 2 ? 54 : 0), GOLD, 'right');
  }
}

// The rank number, four different entrances; it then flies to its corner.
function rankSlam(X, p, t, style, c1, c2, glow) {
  if (t > 1.05) return;
  const P = glow ? X.G : X.T, c = P.c, s = String(p.rank).padStart(2, '0'), o = ss((t - 0.62) / 0.28), a = 1 - ss((t - 0.8) / 0.2);
  if (a <= 0) return;
  const x = lerp(W / 2, 150, o), y = lerp(H / 2, V ? 168 : 130, o), k = lerp(1, 0.22, o);
  c.save();
  c.globalAlpha = a;
  if (glow) c.globalCompositeOperation = 'lighter';
  const num = (dx, dy, sc, col) => P.at(x + dx, y + dy, k * sc, 0, () => { P.font(620, 'Display'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, 0, 30); });
  if (style === 0) { // out of the lens, with speed lines
    if (glow) for (let i = 0; i < 70; i++) {
      const an = rnd(i) * 6.283, r0 = 300 + 900 * rnd(i * 3) * out(t / 0.5), l = 120 + 520 * rnd(i * 7);
      P.line([[W / 2 + Math.cos(an) * r0, H / 2 + Math.sin(an) * r0], [W / 2 + Math.cos(an) * (r0 + l), H / 2 + Math.sin(an) * (r0 + l)]], al(i % 2 ? c1 : '#ffffff', 0.55 * (1 - t)), 1 + 4 * rnd(i * 9));
    }
    num(0, 0, lerp(5, 1, out(t / 0.24)), glow ? al(c1, 0.8) : PAPER);
  } else if (style === 1) { // a slanted band
    const e = out(t / 0.22), hh = 250 * (1 - ss((t - 0.55) / 0.3)), dx = (1 - out(t / 0.2)) * 900;
    c.save(); c.translate(W / 2, H / 2); c.rotate(-0.16);
    P.rect(-1400 + 2800 * (1 - e), -hh / 2 - 60, 2800, hh + 120, glow ? al(c1, 0.18) : '#05080dd8');
    P.rect(-1400 * e, -hh / 2 - 66, 2800 * e, 7, glow ? c1 : '#fff');
    P.rect(-1400 * e, hh / 2 + 60, 2800 * e, 7, glow ? c1 : '#fff');
    c.restore();
    if (glow) num(dx, 0, 1, al(c1, 0.7)); else { num(dx + 16, 14, 1, c1); num(dx, 0, 1, PAPER); }
  } else if (style === 2) { // rings
    const e = out(t / 0.35);
    if (glow) for (let i = 0; i < 5; i++) P.arc(W / 2, H / 2, e * (260 + i * 140), 0, 7, al(i % 2 ? c2 : c1, (1 - e) * 0.9 + 0.05), (26 - i * 4) * (1 - e) + 1);
    num(0, 0, 1 + 0.5 * (1 - out(t / 0.2)), glow ? al(c1, 0.7) : PAPER);
  } else for (let i = 0; i < 9; i++) { // sliced
    c.save(); c.beginPath(); c.rect(0, (i * H) / 9, W, H / 9 + 1); c.clip();
    num((1 - out((t - 0.02 * i) / 0.2)) * (i % 2 ? 1 : -1) * 1100, 0, 1, glow ? al(c1, 0.75) : PAPER);
    c.restore();
  }
  if (!glow && t < 0.62) { P.fit(p.name, 44, 'Label', W * 0.86 - 14 * [...p.name].length); c.globalAlpha = a * cl((t - 0.1) / 0.15); P.sp(TEXT.cjk ? p.name : p.name.toUpperCase(), W / 2, H / 2 + 400, PAPER, 14, 'center'); }
  c.restore();
}
