// The countdown style: up to a hundred pictures in a few minutes. Most of them pass in about a second each, the last
// ones are told one by one: rank, picture, one or two sentences, silence, punch line, stamp.
// Everything comes from the episode file. The clock runs at 150 BPM and every told entry starts on a beat.
import { TEXT, W, H, V, cl, lerp, ss, out, rnd, al, mixHex, orb } from './util.js';
import * as move from './move.js';
import * as metal from './metal.js';

export const BT = 0.4;
const YE = '#ffe04a', OR = '#ff9a1f', INK = '#0b0805', CREAM = '#fffdf6';
const WORDS = {
  en: { end: 'WHO SHOULD BE NUMBER ONE?', next: 'Tell us in the comments.', credits: 'PICTURES', legal: '' },
  cjk: { end: '第一名该是谁？', next: '评论区见', credits: '图片出处', legal: '' },
};
const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
export const COLORS = {
  blue: ['#1c35ff', '#0f1fb0', '#ffffff'], red: ['#ff3a1f', '#b3140a', '#ffe04a'], violet: ['#6b1cff', '#3a0aa0', '#ff5ad0'], green: ['#00a66c', '#006a4c', '#d8ff5a'],
  pink: ['#ff2e8c', '#a80f58', '#ffe04a'], black: ['#17120c', '#070504', '#ffcf3a'], teal: ['#00a9c4', '#035e86', '#ffffff'], wine: ['#350a0a', '#210505', '#4a120c'],
};
const PLAIN = ['blue', 'red', 'violet', 'green', 'pink', 'teal'];

/** "One. Two, three" -> phrases short enough to read at a glance. */
export const phrases = (s, cjk) => {
  const cut = (s || '').match(cjk ? /[^，。！？；：、]+[，。！？；：、”」]*/g : /[^,.!?;:]+[,.!?;:"”]*\s*/g) || [], P = [];
  for (const c of cut.map((x) => x.trim()).filter(Boolean)) { const last = P[P.length - 1]; if (last && [...last].length + [...c].length < (cjk ? 7 : 20)) P[P.length - 1] = last + (cjk ? '' : ' ') + c; else P.push(c); }
  return P;
};
const size = (s) => [...s].length + 5;
const reading = (s, cjk) => 0.35 + [...(s || '')].length * (cjk ? 0.17 : 0.052);

export async function plan(X, ep) {
  const { gpu, T, G } = X, g = gpu.g, EN = !TEXT.cjk, tx = { ...WORDS[EN ? 'en' : 'cjk'], ...(ep.text || {}) }, VO = ep.voice || {}, N = ep.entries.length, told = Math.min(N, ep.told ?? 10), by = (r) => ep.entries.find((p) => p.rank === r);
  move.setup(gpu);
  metal.setup(gpu);
  // where things stand: a tall frame, and a wide one
  const L = V ? { x: 540, y: 860, tall: 0.57, cap: 1392, px: 78, big: 1372, bpx: 176, gx: 48, gy: 1508, gw: 984, sx: 742, sy: 1128, head: 0 } : { x: 960, y: 520, tall: 0.62, cap: 806, px: 66, big: 786, bpx: 146, gx: 48, gy: 876, gw: 1824, sx: 1560, sy: 560, head: -26 };
  const FULL = W / H, STRONG = 'Loud', LOUD = 'Loud', BODY = 'Label', accent = ep.theme?.accent || YE, paint = rgb(ep.theme?.pour || '#fff6dc');
  const say = (key, text) => VO[key] || reading(text, !EN);

  // ---- pictures are loaded shortly before they are needed and dropped afterwards
  const PX = new Map(), order = [], ready = new Map();
  const load = (r) => {
    if (PX.has(r)) { order.splice(order.indexOf(r), 1); order.push(r); return PX.get(r); }
    const im = by(r).image, p = (async () => {
      const b = await X.bmp(im.url), o = { tex: gpu.image('px' + r, b), w: b.width, h: b.height };
      b.close();
      if (im.depthUrl) { const d = await X.bmp(im.depthUrl); o.depth = gpu.image('pd' + r, d); d.close(); }
      return o;
    })();
    p.catch(() => {});
    PX.set(r, p);
    order.push(r);
    return p;
  };
  const trim = () => { while (order.length > 26) { const r = order.shift(), p = PX.get(r); PX.delete(r); p.then(() => { for (const k of ['px' + r, 'pd' + r]) { const t = gpu.img.get(k); if (t) { g.deleteTexture(t); gpu.img.delete(k); } } }); } };
  const I = (r) => ready.get(r);

  // one small copy of everything, for the wall at the end
  const cols = Math.max(3, Math.round(Math.sqrt((N * (V ? 0.62 : 2)) / 1))), rows = Math.ceil(N / cols), cell = Math.floor(Math.min(4096 / cols, 4096 / rows, 420)), wall = new OffscreenCanvas(cols * cell, rows * cell), wc = wall.getContext('2d');
  wc.fillStyle = '#120d08';
  wc.fillRect(0, 0, wall.width, wall.height);
  for (const p of ep.entries) {
    const b = await X.bmp(p.image.url), i = p.rank - 1, x = (i % cols) * cell, y = Math.floor(i / cols) * cell, [fx, fy] = p.image.focus || [0.5, 0.45], m = cell * 0.02, s = cell - 2 * m, k = p.image.cut ? Math.min(s / b.width, s / b.height) * 0.94 : Math.max(s / b.width, s / b.height);
    wc.save();
    wc.beginPath(); wc.roundRect(x + m, y + m, s, s, cell * 0.06); wc.clip();
    if (p.image.cut) { wc.fillStyle = COLORS[PLAIN[p.rank % 6]][0]; wc.fillRect(x, y, cell, cell); }
    const w = b.width * k, h = b.height * k, at = (f, z) => (z < s ? (s - z) / 2 : Math.min(0, Math.max(s - z, s / 2 - f * z)));
    wc.drawImage(b, x + m + at(fx, w), y + m + at(fy, h), w, h);
    wc.restore();
    b.close();
  }
  gpu.image('wall', wall);

  // ---- the clock
  const blocks = [], cues = [], marks = [], voice = [], pours = [];
  let now = 0, tc = 0;
  const cue = (t, name, gain = 1, k = 0) => cues.push({ t, name, gain, k });
  const add = (type, D, draw, o = {}) => { blocks.push({ t0: now, D, draw, need: o.need || (() => []) }); marks.push({ t: now, type, beats: D / 0.625, ...o.mark }); now += D; };
  const speak = (key, text, t) => { if (VO[key]) voice.push({ key, t }); return say(key, text); };
  const FX = () => ({ sh: [0, 0], zb: 0, ca: 0.0012, flash: 0, rot: 0, zoom: 1, bloom: 0.03, rays: 0, inv: 0, glit: 0, vig: 0.3, grain: 0.03, fcol: [1, 0.97, 0.88], zc: [0.5, 0.55], lb: 0, fadeb: 1, rip: [0, 0, 0, 0], rip2: [0, 0, 0, 0] });
  const begin = () => { T.clear(); G.clear(); gpu.clear(gpu.scene); };
  const flush = (fx) => { gpu.canvas(gpu.txG, G.cv); gpu.pass('tex', gpu.scene, { A: gpu.txG, k: 1.35, a: 1 }, 'add'); gpu.canvas(gpu.txT, T.cv); gpu.post({ t: tc, ...fx }); };

  // ---- hits
  const hit = (fx, d, s, x = L.x, y = L.y, col = '#ffcf4a', flash = 0.6) => {
    if (d < 0 || d > 2.5) return;
    fx.sh[0] += 0.017 * s * Math.exp(-d * 5.5) * Math.sin(d * 61 + 1); fx.sh[1] += 0.021 * s * Math.exp(-d * 5.5) * Math.cos(d * 53);
    fx.zb += 0.17 * s * Math.exp(-d * 9); fx.ca += 0.0085 * s * Math.exp(-d * 6); fx.zoom += 0.055 * s * Math.exp(-d * 6); fx.rays += 0.3 * s * Math.exp(-d * 2); fx.flash += flash * s * Math.exp(-d * 24);
    fx.zc = [x / W, 1 - y / H];
    fx.rip = [x / W, 1 - y / H, 0.05 + d * 1.55, 0.05 * s * Math.exp(-d * 2.6)];
    orb(G.c, x, y, 620 * s * (1 + 0.5 * d), col, 0.18 * Math.exp(-d * 2.4));
    const u = d / 0.9;
    if (u < 1) for (const [w, q] of [[110, 0.05], [52, 0.08], [20, 0.13], [5, 0.34]]) G.arc(x, y, 70 + out(u) * 900 * s, 0, 7, al(mixHex(col, '#fff4dc', 0.5), (1 - u) ** 2 * q), w * (0.35 + u) + 1);
  };

  // ---- lettering
  const word = (s, y, px, col, k, a, o = {}) => {
    if (!s || a <= 0) return;
    for (const P of [G, T]) {
      if (P === G && !o.glow) continue;
      const c = P.c, f = o.font || STRONG;
      c.save();
      c.globalAlpha = cl(a);
      P.at(o.x ?? L.x, y, k, o.r || 0, () => {
        P.fit(s, px, f, o.max || W * 0.92);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        if (P === T) { c.lineWidth = o.lw || px * 0.16; c.strokeStyle = INK; c.shadowColor = '#000000b0'; c.shadowBlur = 18; c.shadowOffsetY = 6; c.strokeText(s, 0, 0); c.shadowColor = 'transparent'; c.fillStyle = col; } else c.fillStyle = al(o.glow, 0.5);
        c.fillText(s, 0, 0);
      });
      c.restore();
    }
  };
  const lines2 = (s, max, f, px) => { T.font(px, f); if (T.w(s) <= max * 1.3) return [s]; if (!s.includes(' ')) { const c = [...s], m = c.length / 2, i = c.map((k, j) => ['，。：；、？！'.includes(k) && j < c.length - 1 ? Math.abs(j + 1 - m) : 99, j + 1]).sort((a, b) => a[0] - b[0])[0], at = i[0] < m * 0.6 ? i[1] : Math.round(m); return [c.slice(0, at).join(''), c.slice(at).join('')]; } const w = s.split(' '); let best = [s], d = 1e9; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), q = Math.max(T.w(a), T.w(b)); if (q < d) { d = q; best = [a, b]; } } return best; };
  const captions = (d, len, text, stay = 0.45) => { // the phrase being spoken
    if (d < 0 || d > len + stay || !text) return;
    const P = phrases(text, !EN), all = P.reduce((a, s) => a + size(s), 0);
    let t = 0;
    for (const [i, s] of P.entries()) {
      const L0 = (len * size(s)) / all, end = i === P.length - 1 ? len + stay : t + L0;
      if (d >= t && d < end) { const a = cl((d - t) / 0.05) * cl((end - d) / 0.05), R = lines2(s, W * 0.9, BODY, L.px); R.forEach((r, j) => word(r, L.cap + (j - (R.length - 1)) * L.px * 1.12, L.px, CREAM, lerp(1.2, 1, out((d - t) / 0.09)), a, { font: BODY })); return; }
      t += L0;
    }
  };
  const punch = (d, s, hold) => { if (d < 0 || d > hold) return; const R = lines2(s, W * 0.88, LOUD, L.bpx * 0.8), k = lerp(2.1, 1, out(d / 0.13)) * (1 + 0.008 * d), a = cl(d / 0.04) * cl((hold - d) / 0.06); R.forEach((r, j) => word(r, L.big + (j - (R.length - 1)) * L.bpx * 0.86, R.length > 1 ? L.bpx * 0.8 : L.bpx, accent, k, a, { font: LOUD, glow: OR, r: -0.035, lw: 26, max: W * 0.88 })); };
  const chip = (s, x, y, d, o = {}) => { if (d < 0 || !s) return; T.font(36, BODY); const w = Math.min(T.w(s), o.max || 1e9) + 44; T.at(x + w / 2, y, lerp(1.5, 1, out(d / 0.12)), 0, (c) => { c.fillStyle = '#fff6dc'; c.beginPath(); c.roundRect(-w / 2, -28, w, 56, 28); c.fill(); T.fit(s, 36, BODY, w - 44); T.txt(s, 0, 13, '#1a0d02', 'center'); }, cl(d / 0.06)); };
  const gold = (s, x, d, max, y, px) => { // the name, in gold leaf
    if (d < -0.12) return;
    const c = T.c, u = cl((d + 0.12) / 0.12), k = lerp(2.7, 1, u * u) * (1 + 0.05 * Math.exp(-Math.max(0, d) * 9) * Math.cos(d * 46) * (d > 0 ? 1 : 0)), t = tc;
    T.font(px, STRONG);
    let w = T.w(s);
    if (w > max) { px = (px * max) / w; T.font(px, STRONG); w = max; }
    c.save();
    c.globalAlpha = cl(u * 2);
    c.translate(x + w / 2, y); c.scale(k, k); c.rotate(-0.05 * (1 - u));
    c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#000000c0'; c.shadowBlur = 20; c.shadowOffsetY = 6; c.strokeStyle = '#1a0d02'; c.lineWidth = 20;
    c.strokeText(s, 0, 4);
    c.shadowColor = 'transparent';
    const q = c.createLinearGradient(0, -px / 2, 0, px / 2);
    [[0, '#fff6c8'], [0.3, '#ffd84a'], [0.5, '#ffb01e'], [0.54, '#c9730a'], [0.8, '#ffc437'], [1, '#ffe98f']].forEach(([p, v]) => q.addColorStop(p, v));
    c.fillStyle = q; c.fillText(s, 0, 4);
    const z = ((t * 0.42) % 1) * 2 - 0.5, h = c.createLinearGradient(-w / 2 + w * z - 90, -60, -w / 2 + w * z + 90, 60);
    h.addColorStop(0, '#ffffff00'); h.addColorStop(0.5, '#ffffffd0'); h.addColorStop(1, '#ffffff00');
    c.fillStyle = h; c.fillText(s, 0, 4);
    const e = d < 0 ? 0.9 : 0.95 * Math.exp(-d * 7);
    if (e > 0.02) { c.globalAlpha = e; c.fillStyle = '#fffdf0'; c.fillText(s, 0, 4); }
    c.restore();
  };
  const header = (p, d, tn, fast) => {
    const c = T.c, s = String(p.rank), y = L.head, up = EN ? p.name.toUpperCase() : p.name;
    T.font(176, 'Display');
    const w = T.w(s), k = fast ? lerp(1.7, 1, out(d / 0.1)) : 1;
    if (d < 0) return;
    T.at(56 + w / 2, 166 + y, k, 0, () => { T.font(176, 'Display'); c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#1a0d02'; c.lineWidth = 18; c.strokeText(s, 0, 70); c.fillStyle = d < 0.05 ? '#fff' : '#ffdf6a'; c.fillText(s, 0, 70); }, fast ? 1 : cl(d / 0.15));
    const x = 56 + w + 32;
    gold(up, x, d - tn, W - x - 50, (p.tag ? 158 : 178) + y, V ? 124 : 118);
    if (p.tag) chip(p.tag, x, 250 + y, d - tn - 0.12, { max: W - x - 60 });
  };
  const slam = (rank, t) => { // the number arrives in the middle and flies to its corner
    if (t > 0.6 || t < 0) return;
    const o = ss((t - 0.34) / 0.22), s = String(rank), k = lerp(3.6, 1, out(t / 0.14)) * lerp(1, 0.28, o), x = lerp(L.x, 140, o), y = lerp(L.y, 170 + L.head, o), px = V ? 760 : 620;
    for (const P of [T, G]) { const c = P.c; c.save(); c.globalAlpha = (1 - o) * (P === G ? 0.7 : 1); P.at(x, y, k, -0.04 * (1 - o), () => { P.font(px, 'Display'); c.textAlign = 'center'; c.textBaseline = 'middle'; if (P === T) { c.lineWidth = 44; c.lineJoin = 'round'; c.strokeStyle = INK; c.strokeText(s, 0, 30); c.fillStyle = t < 0.1 ? '#fff' : '#ffdc3c'; } else c.fillStyle = al(OR, 0.7); c.fillText(s, 0, 30); }); c.restore(); }
  };
  const stamp = (s, d, line) => { // sits above the punch line, higher when that takes two rows
    if (d < 0 || !s) return;
    const up2 = line && lines2(line, W * 0.88, LOUD, L.bpx * 0.8).length > 1 ? (V ? 165 : 130) : 0;
    const k = lerp(3.2, 1, out(d / 0.11)) * (1 + 0.012 * Math.sin(d * 30) * Math.exp(-d * 6)), c = T.c, up = EN ? s.toUpperCase() : s;
    T.at(L.sx, L.sy - up2, k, -0.1, () => {
      const w = T.fit(up, EN ? 92 : 108, LOUD, 560), skew = (x, y, col) => T.poly([[x + 24, y], [x + w + 58 + 24, y], [x + w + 58, y + 148], [x, y + 148]], col);
      skew(-w / 2 - 34, -74, INK); skew(-w / 2 - 44, -84, accent);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#160d02'; c.fillText(up, -6, -4);
    }, cl(d / 0.03));
  };

  // ---- the two readings: one climbs, one runs out
  const A = ep.gauges[0], B = ep.gauges[1];
  const reading_ = (q, p, i) => {
    if (p?.values?.[i] !== undefined) return p.values[i];
    const u = N > 1 ? (N - p.rank) / (N - 1) : 1, a = q.from ?? (i ? 100 : 1), b = q.to ?? (i ? 0 : 9999), geo = q.curve === 'grow' || (!q.curve && a > 0 && b / a > 20);
    return geo ? a * (b / a) ** u : lerp(a, b, u);
  };
  const fmt = (v, q) => (typeof v === 'string' ? v : (Math.abs(v) >= 10 || Number.isInteger(v) ? Math.round(v).toLocaleString('en-US') : v.toFixed(1)) + (q.unit || ''));
  const level = (v, q, i) => { const a = q.from ?? (i ? 100 : 1), b = q.to ?? (i ? 0 : 9999); if (typeof v === 'string') return 1; return cl(a > 0 && b / a > 20 ? Math.log(v / a) / Math.log(b / a) : (v - Math.min(a, b)) / Math.abs(b - a || 1)); };
  const gauges = (p, prev, u, a, hot) => {
    if (a <= 0) return;
    const c = T.c, y = L.gy + (1 - out(a)) * 90, mix = (q, i) => { const x = reading_(q, p, i), z = prev ? reading_(q, prev, i) : x; return u < 1 && typeof x === 'number' && typeof z === 'number' ? lerp(z, x, out(u)) : x; };
    c.save();
    c.globalAlpha = cl(a * 1.4);
    c.fillStyle = '#0a0704d0'; c.beginPath(); c.roundRect(L.gx, y - 10, L.gw, 190, 26); c.fill();
    c.strokeStyle = '#ffe04a40'; c.lineWidth = 2; c.stroke();
    const v = mix(A, 0), lv = level(v, A, 0), s = fmt(v, A), split = L.gx + L.gw * (V ? 0.65 : 0.72), bw = split - L.gx - 70, col = mixHex(accent, '#ff5a2a', cl(lv * 1.1 - 0.1));
    T.font(EN ? 38 : 34, BODY).txt(A.name, L.gx + 32, y + 36, '#ffe9a8');
    c.save();
    c.translate(L.gx + 30, y + 132); c.scale(1 + 0.1 * hot, 1 + 0.1 * hot);
    c.shadowColor = col; c.shadowBlur = 26 * hot;
    T.fit(s, 90, 'Display', bw - 20); T.txt(s, 0, 0, hot > 0.5 ? '#fff' : col);
    c.restore();
    const n = 24;
    for (let i = 0; i < n; i++) T.rect(L.gx + 32 + (i * bw) / n, y + 150, bw / n - 5, 12, i / n < lv ? mixHex(accent, '#ff3a1f', i / n) : '#ffffff24');
    const w = mix(B, 1), l2 = level(w, B, 1), z = fmt(w, B), rx = L.gx + L.gw - 84, ry = y + 86;
    T.rect(split - 24, y + 14, 2, 142, '#ffffff26');
    T.fit(B.name, EN ? 38 : 34, BODY, rx - split - 40); T.txt(B.name, split + 4, y + 36, '#d8ffc9');
    T.fit(z, 84, 'Display', rx - 66 - split); T.txt(z, split + 4, y + 132, mixHex('#ff5a3a', '#9dff7a', cl(l2 / 0.6)));
    c.save(); // a jar that empties
    c.beginPath(); c.arc(rx, ry, 56, 0, 7); c.fillStyle = '#ffffff14'; c.fill(); c.clip();
    c.beginPath(); c.moveTo(rx - 56, ry + 56);
    for (let i = 0; i <= 20; i++) c.lineTo(rx - 56 + i * 5.6, ry + 56 - 112 * l2 + 5 * Math.sin(i * 0.7 + tc * 5) * (l2 < 0.99 ? 1 : 0.4));
    c.lineTo(rx + 56, ry + 56); c.closePath(); c.fillStyle = mixHex('#ff5a3a', '#8fe85a', cl(l2 / 0.5)); c.fill();
    c.restore();
    T.arc(rx, ry, 56, 0, 7, '#f3ffe9', 5);
    c.restore();
  };

  // ---- one picture, seen by the camera
  const stage = (p, t, u, q, fast) => {
    const im = p.image, P = I(p.rank);
    if (!P) return;
    const names = [].concat(p.move || 'breathe'), f = im.focus || [0.5, 0.42, 0.25], m = move.act(names, { t, q, u, f, eyes: im.eyes || [], b: Math.exp(-((t / BT) % 1) * 5) }), ar = P.w / P.h, still = q > 0 ? 0.25 : 1;
    if (im.cut) {
      const cs = (COLORS[p.color] || COLORS[PLAIN[p.rank % 6]]).map(rgb), h = Math.min(V ? 1040 : 640, ((V ? 940 : 1300) / ar)) * (im.scale || 1), e = move.back(t / 0.2), sq = 1 + 0.2 * Math.exp(-t * 9) * Math.cos(t * 30);
      move.ground(X, tc, p.ground || move.GROUND[(p.rank * 5) % 5], cs);
      const z = q > 0 ? 1 + 0.12 * move.back(q / 0.25) : 1;
      move.cutout(X, P, tc, L.x, L.y + (V ? 40 : -10) + (1 - out(t / 0.16)) * 260, h * lerp(0.55, 1, e) * z, { ...m, sq: m.sq * sq });
      return;
    }
    const cover = Math.max(1, FULL / ar), fit = Math.min((0.94 * FULL) / ar, L.tall), full = im.full ?? (ar / FULL > 0.8 && ar / FULL < 1.5), far = full ? cover * 1.02 : fit;
    const f0 = q > 0 || fast ? f : im.start || f; // a told picture may begin somewhere else and end on its focus
    const near = cl(0.2 / f0[2], far * (full ? 1.25 : 1.5), far * (full ? 2.4 : 3.4)), cam = im.camera || p.camera || (fast ? (p.rank % 2 ? 'out' : 'in') : 'out');
    // 0 = close on the part that matters, 1 = the whole picture
    let e = cam === 'in' ? 1 - ss(u * 1.1) : cam === 'hold' ? 1 : fast ? out(cl(u * 1.25)) : ss((t - 0.5) / 1.5);
    if (!fast && q > 0) e = lerp(e, cam === 'in' ? 0 : 0.12, move.back(q / 0.3));
    const lz = Math.exp(lerp(Math.log(near), Math.log(far), e)) * m.sc * (1 + 0.012 * Math.sin(t * 0.9) * still) * (1 + (fast ? 0.1 : 0.16) * Math.exp(-t * 11));
    const z = full ? Math.max(cover, lz) : lz, hx = Math.min(0.5, (FULL / ar) * 0.5 / z), hy = Math.min(0.5, 0.5 / z);
    let cx = lerp(f0[0], 0.5, e), cy = lerp(f0[1], 0.5, e);
    if (full) { cx = cl(cx, hx, 1 - hx); cy = cl(cy, hy, 1 - hy); }
    cx -= (m.dx || 0) / (H * z * ar); cy -= (m.dy || 0) / (H * z);
    const oy = full ? 0 : (L.y / H - 0.5) / z; // the picture sits a little above the middle in a tall frame
    if (full) { move.picture(X, P, tc, [cx, cy, z], m, { edge: 0, dk: 0.95 }); return; }
    move.picture(X, P, tc, [0.5, 0.5, cover * 1.12], {}, { lod: 5.5, gain: [0.34, 0.33, 0.32], sat: 1.3 });
    move.picture(X, P, tc, [cx, cy - oy, z], m, { edge: 1, dk: V ? 0.55 : 0.75, dt: 0.5 });
    const h = H * z, w = h * ar, c = T.c;
    c.save();
    c.translate(W / 2, H / 2); c.rotate(-(m.rot || 0));
    c.strokeStyle = '#fff6dc'; c.lineWidth = 7; c.strokeRect((0.5 - cx) * w - w / 2, (0.5 - cy + oy) * h - h / 2, w, h);
    c.restore();
  };
  const credit = (p, a) => { if (!p.credit || a <= 0) return; T.c.save(); T.c.globalAlpha = a * 0.85; T.c.shadowColor = '#000'; T.c.shadowBlur = 10; T.fit(p.credit, 26, 'Body', W * 0.7); T.txt(p.credit, L.gx + L.gw - 8, L.gy - 26, '#ffffffc0', 'right'); T.c.restore(); };

  // ------------------------------------------------------------------------------------------------ opening
  {
    const O = ep.open || {}, ls = (O.lines || []).map((l, i) => ({ ...l, key: `open-${i + 1}` })), show = (O.show || ep.entries.filter((p) => p.rank > 1).map((p) => p.rank)).slice(0, 14);
    let t = 0.2;
    for (const l of ls) { l.at = t; l.len = speak(l.key, l.text, t); t += l.len + 0.12; }
    const D = Math.max(3.2, Math.ceil((t + 0.35) / 0.8) * 0.8), S = 0.2, h2 = 0.55;
    const solo = ls.filter((l) => l.rank);
    cue(0, 'slam1', 1.1); cue(0, 'exboom', 0.8); cue(h2, 'exboom', 0.8);
    for (const l of solo) { cue(l.at - 0.05, 'pop', 1, l.rank); cue(l.at - 0.05, 'hit2', 0.6, 2); }
    add('open', D, (t) => {
      const fx = FX(), l = [...solo].reverse().find((q) => t >= q.at - 0.05), first = solo[0]?.at - 0.05 || 1e9;
      begin();
      if (l) {
        const d = t - l.at + 0.05;
        stage(by(l.rank), d + 0.02, cl(d / (l.len + 0.2)), -1, true);
        hit(fx, d, 0.6);
        move.rush(X, t, 0.5 * Math.exp(-d * 5));
      } else {
        const i = Math.floor(t / S), d = t - i * S;
        stage(by(show[i % show.length]), d + 0.05, d / S, -1, true);
        fx.zb += 0.1 * (1 - d / S); fx.flash += 0.1 * (1 - d / S);
        gpu.pass('pool', gpu.scene, { c: [L.x, L.y + 20, 900, V ? 470 : 380], k: 0.62 }, 'over');
      }
      if (t < first) {
        metal.crash(X, ep.title[0], { x: L.x, y: L.y - (V ? 120 : 110), px: 250, font: STRONG, max: W * 0.93, t, at: 0 });
        metal.crash(X, ep.title[1], { x: L.x, y: L.y + (V ? 130 : 120), px: 250, font: STRONG, max: W * 0.93, t, at: h2 - 0.17 });
        hit(fx, t, 1.3); hit(fx, t - h2, 1.3, L.x, L.y + 100, '#ffb02e');
        if (t > h2 + 0.25) word(ep.badge, L.y + (V ? 370 : 330), V ? 150 : 120, '#fff', lerp(2, 1, out((t - h2 - 0.25) / 0.12)), cl((t - h2 - 0.25) / 0.04), { font: 'Display', glow: OR });
      }
      for (const q of ls) if (q.rank && t >= q.at && t < q.at + q.len + 0.12) punch(t - q.at, q.big || q.text, q.len + 0.12); else if (!q.rank) captions(t - q.at, q.len, q.text, 0.06);
      flush(fx);
    }, { need: (t) => { const l = [...solo].reverse().find((q) => t >= q.at - 0.05), i = Math.floor(t / S); return l ? [l.rank] : [show[i % show.length], show[(i + 1) % show.length], ...solo.slice(0, 1).map((q) => q.rank)]; } });
  }

  // ------------------------------------------------------------------------------------------------ the fast part
  const quick = ep.entries.filter((p) => p.rank > told).sort((a, b) => b.rank - a.rank);
  if (quick.length) {
    pours.push([now, -1, 3]);
    const least = ep.pace ?? 0.8, S = [];
    let t = 0;
    for (const p of quick) {
      const key = 'c' + p.rank, len = p.say ? say(key, p.say) : 0, D = Math.max(least, Math.ceil(((len ? len + 0.16 : 0) - 0.02) / 0.2) * 0.2), first = S.length === 0 || p.rank % 10 === 0;
      if (p.say && VO[key]) voice.push({ key, t: now + t + 0.06 });
      S.push({ p, t0: t, t1: t + D, len, first, prev: by(p.rank + 1) });
      cue(now + t, first ? 'slam1' : 'pop', first ? 0.8 : 1, p.rank);
      if (p.sound) cue(now + t + 0.12, p.sound, 0.8, p.rank);
      marks.push({ t: now + t, type: 'card', rank: p.rank, name: p.name, beats: D / 0.625, hits: [] });
      t += D;
    }
    const D = Math.ceil(t / 0.8 - 1e-6) * 0.8;
    S[S.length - 1].t1 = D;
    const cur = (t) => S.find((s) => t < s.t1 - 1e-6) || S[S.length - 1];
    add('fast', D, (t) => {
      const s = cur(t), d = t - s.t0, u = cl(d / (s.t1 - s.t0)), fx = FX(), e = Math.exp(-d * 13);
      begin();
      stage(s.p, d, u, -1, true);
      fx.zb += 0.14 * e; fx.flash += 0.14 * Math.exp(-d * 16); fx.sh[0] += 0.007 * Math.exp(-d * 9) * Math.sin(d * 70 + s.p.rank); fx.sh[1] += 0.007 * Math.exp(-d * 9) * Math.cos(d * 60);
      if (s.first) hit(fx, d, 0.6);
      move.rush(X, tc, 0.35 * Math.exp(-d * 5));
      header(s.p, d, 0.03, true);
      if (s.p.say) captions(d - 0.06, s.len, s.p.say);
      credit(s.p, 1);
      gauges(s.p, s.prev, d / 0.3, 1, Math.exp(-d * 9));
      flush(fx);
    }, { need: (t) => { const i = S.indexOf(cur(t)); return [S[i].p.rank]; } });
    // ---- the door to the told part
    if (told) {
      const text = ep.gate?.text || `TOP ${told}`, line = ep.gate?.say, len = line ? say('gate', line) : 0, D2 = Math.max(2.4, Math.ceil((len + 0.7) / 0.8) * 0.8), list = ep.entries.filter((p) => p.rank <= told && p.rank > 1).map((p) => p.rank).slice(0, 8), each = (D2 - 0.5) / list.length || 1;
      pours.push([now, 1, 99]);
      cue(now, 'slam1', 1); cue(now + 0.02, 'exboom', 1);
      if (line) speak('gate', line, now + 0.25);
      list.forEach((_, i) => i && cue(now + i * each, 'whip', 0.35));
      add('gate', D2, (t) => {
        const fx = FX(), i = Math.min(list.length - 1, Math.floor(t / each)), d = t - i * each;
        begin();
        if (list.length) stage(by(list[i]), d + 0.05, d / each, -1, true);
        fx.zb += 0.12 * Math.exp(-d * 10);
        gpu.pass('pool', gpu.scene, { c: [L.x, L.y, 900, 440], k: 0.6 }, 'over');
        hit(fx, t, 1.4);
        move.rush(X, tc, 0.5);
        metal.crash(X, text, { x: L.x, y: L.y - 30, px: V ? 330 : 300, font: STRONG, max: W * 0.92, t, at: 0 });
        if (line) captions(t - 0.25, len, line);
        const o = ss((t - D2 + 0.35) / 0.35);
        fx.zoom += 0.9 * o * o;
        fx.fadeb = 1 - o;
        flush(fx);
      }, { need: (t) => { const i = Math.min(list.length - 1, Math.floor(t / each)); return list.length ? [list[i], list[Math.min(i + 1, list.length - 1)]] : []; } });
    }
  }

  // ------------------------------------------------------------------------------------------------ told one by one
  for (let r = told; r > 0; r--) {
    const p = by(r), v0 = 0.3, len = p.say ? speak('c' + r, p.say, now + v0) : 0.6, tp = v0 + len + 0.2, last = p.punch ? say('p' + r, p.punch) : 0.3, tv = tp + last + 0.3, D = Math.ceil((tv + (r === 1 ? 2 : 0.85)) / 0.8) * 0.8, tn = 0.42, prev = by(r + 1), big = r <= 3 ? 1.1 : 0.75;
    if (p.punch && VO['p' + r]) voice.push({ key: 'p' + r, t: now + tp + 0.1 });
    pours.push([now, r % 2 ? 1 : -1, r]);
    cue(now, r <= 3 ? 'slam0' : 'slam1', 0.9); cue(now + tn, 'lock', 1, 3); cue(now + 0.7, 'open', 0.5);
    marks.push({ t: now + tp - 0.06, type: 'quiet', len: tv - tp + 0.06 }); // the music holds its breath
    cue(now + tp, p.sound || (p.punch ? 'boing' : 'pop'), 1, r);
    cue(now + tv - 0.5, 'drumroll', 0.5); cue(now + tv, 'stamp', 1, r); cue(now + tv, r <= 3 ? 'hit3' : 'hit2', 0.7, 6);
    add('card', D, (t) => {
      const fx = FX(), q = t - tp;
      begin();
      stage(p, t, cl(t / tp), q, false);
      hit(fx, t, big);
      move.rush(X, tc, 0.8 * Math.exp(-t * 3.2));
      if (q > 0) fx.zoom += 0.035 * Math.exp(-q * 10);
      hit(fx, t - tv, 0.45, L.sx, L.sy, '#ffd23a');
      slam(r, t);
      header(p, t - 0.36, tn - 0.36, false);
      captions(t - v0, Math.min(len, tp - v0 - 0.05), p.say);
      if (p.punch) punch(q, p.punch, D - tp);
      stamp(p.stamp, t - tv, p.punch);
      credit(p, cl((t - 0.8) / 0.3));
      gauges(p, prev, (t - 0.6) / 0.9, cl((t - 0.35) / 0.3), Math.exp(-Math.max(0, t - 1.5) * 5) * (t > 0.6 ? 1 : 0));
      if (r === 1) fx.fadeb = 1 - ss((t - D + 0.3) / 0.3) * 0.4;
      flush(fx);
    }, { need: () => [r], mark: { rank: r, name: p.name, hits: [tp, tv] } });
  }

  // ------------------------------------------------------------------------------------------------ the wall, and the question
  {
    const len = ep.say?.end ? speak('end', ep.say.end, now + 0.5) : 0, D = Math.max(5.6, Math.ceil((len + 2.4) / 0.8) * 0.8), I0 = { tex: gpu.image('wall'), w: wall.width, h: wall.height }, ar = I0.w / I0.h, end = tx.end;
    pours.push([now, 1, 42]);
    cue(now, 'whip', 0.8); cue(now + 0.9, 'plusboom', 0.8); cue(now + 0.9, 'bell', 0.5);
    add('end', D, (t) => {
      const fx = FX(), e = out(t / 1.5), all = Math.min((0.96 * FULL) / ar, V ? 0.86 : 0.98), z = Math.exp(lerp(Math.log(all * Math.min(cols, rows) * 0.75), Math.log(all), e)) * (1 + 0.004 * t), d = t - 0.9;
      begin();
      gpu.clear(gpu.scene, [0.006, 0.004, 0.003, 1]);
      move.picture(X, I0, tc, [lerp(0.5 / cols, 0.5, e), lerp(0.5 / rows, 0.5, e), z], {}, { edge: 1, dk: 0, dt: 0, gain: [1, 1, 1].map((v) => v * lerp(0.95, 0.4, ss(d / 0.5))) });
      hit(fx, d, 0.9);
      const R = lines2(end, W * 0.86, STRONG, V ? 130 : 150);
      R.forEach((s, i) => word(s, H / 2 - 40 + (i - (R.length - 1) / 2) * (V ? 170 : 180), V ? 150 : 160, accent, lerp(2.2, 1, out((d - i * 0.12) / 0.14)) * (1 + 0.01 * d), cl((d - i * 0.12) / 0.04), { glow: OR, max: W * 0.9 }));
      word(tx.next, H / 2 + 60 + R.length * 85, 56, CREAM, 1, cl((d - 0.7) / 0.2), { font: BODY });
      T.c.globalAlpha = cl((d - 0.9) / 0.3); T.font(30, 'Body'); T.fit(tx.legal, 30, 'Body', W * 0.9); T.txt(tx.legal, W / 2, H - (V ? 210 : 60), '#d9c9a4', 'center'); T.c.globalAlpha = 1;
      fx.fadeb = 1 - (ep.credits === false ? ss((t - D + 0.6) / 0.6) : 0);
      flush(fx);
    });
  }

  // ------------------------------------------------------------------------------------------------ where every picture is from
  const from = ep.entries.filter((p) => p.credit).sort((a, b) => a.rank - b.rank);
  if (from.length && ep.credits !== false) {
    const rh = V ? 74 : 62, cn = V ? 1 : 2, R = Math.ceil(from.length / cn), room = H - (V ? 420 : 240), over = Math.max(0, R * rh - room), D = Math.max(4, Math.ceil((3 + over / 260) / 0.8) * 0.8);
    pours.push([now, -1, 77]);
    cue(now, 'page', 0.8);
    add('sources', D, (t) => {
      const fx = FX(), c = T.c, top = V ? 330 : 200, sc = over * ss((t - 1) / (D - 2));
      begin();
      move.ground(X, tc * 0.3, 'ink', ['#17120c', '#0b0906', '#2e2312'].map(rgb));
      T.font(96, STRONG).txt(tx.credits, 60, V ? 236 : 136, '#fff3dc');
      c.save();
      c.beginPath(); c.rect(0, top - 40, W, H - top - (V ? 160 : 20)); c.clip();
      from.forEach((p, i) => {
        const x = 60 + (i % cn) * (W / 2 - 20), y = top + 20 + Math.floor(i / cn) * rh - sc, w = W / cn - 120;
        if (y < top - 80 || y > H + 60) return;
        T.font(34, 'Display').txt(String(p.rank), x, y, accent);
        T.fit(p.name, 34, BODY, w * 0.42); const a = T.w(p.name);
        T.txt(p.name, x + 74, y, '#f6ecd8');
        T.fit(p.credit, 27, 'Body', w - 96 - a); T.txt(p.credit, x + 96 + a, y, '#a9b6bf');
      });
      c.restore();
      fx.fadeb = 1 - ss((t - D + 0.5) / 0.5);
      flush(fx);
    });
  }

  // paint runs over the last quarter second of one block and off the first half second of the next
  const last = gpu.post.bind(gpu), near = () => pours.filter(([m]) => m > 0.5 && tc > m - 0.24 && tc < m + 0.4);
  gpu.post = (u) => { for (const [m, side, seed] of near()) if (tc >= m) move.pour(X, 0.4 + ((tc - m) / 0.4) * 0.6, tc, seed * 1.7, side, 0, paint); last(u); for (const [m, side, seed] of near()) if (tc < m) move.pour(X, ((tc - m + 0.24) / 0.24) * 0.4, tc, seed * 1.7, side, 1, paint); };
  for (const [m] of pours) if (m > 0.5) cue(m - 0.2, 'splash', 0.7);
  cues.sort((a, z) => a.t - z.t);
  const find = (t) => blocks.find((b) => t < b.t0 + b.D - 1e-6) || blocks[blocks.length - 1];
  return {
    dur: now, cues, marks, voice, bpm: 150,
    async prep(t) {
      tc = t;
      const b = find(t), q = t - b.t0;
      ready.clear();
      for (const r of new Set(b.need(q))) ready.set(r, await load(r));
      for (const dt of [0.35, 0.8]) { const n = find(Math.min(t + dt, now - 0.01)); for (const r of n.need(t + dt - n.t0)) load(r); }
      trim();
    },
    draw(t) { tc = t; const b = find(t); b.draw(t - b.t0); },
  };
}
