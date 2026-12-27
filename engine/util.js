// Shared helpers. Every picture is laid out on a 1920 x 1080 grid, or 1080 x 1920 for a tall film;
// RES scales the real pixels (drafts, 4K).
export let W = 1920;
export let H = 1080;
export let V = false; // tall film
export const setTall = () => { W = 1080; H = 1920; V = true; };
export const BPM = 96;
export const BT = 60 / BPM; // one beat, in seconds

export const RES = { k: 1 };
export const TEXT = { cjk: false, weight: {} };

export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const ss = (x) => ((x = cl(x)), x * x * (3 - 2 * x));
export const out = (x) => 1 - (1 - cl(x)) ** 4;
export const inn = (x) => cl(x) ** 3;
export const pulse = (t, d = 0.4) => (t < 0 ? 0 : Math.exp((-5 * t) / d));
export const rnd = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ---- grades -------------------------------------------------------------------------------------
// Seven steps. A score climbs through every step below its own, so the letters change in front of you.
export const TIER = ['B', 'A', 'S', 'SS', 'SSS', 'EX', 'EX+'];
export const CAP = [71.9, 81.9, 88.9, 93.9, 96.9, 99.9, 120];
export const C1 = { B: '#3fc6ff', A: '#a884ff', S: '#ffc24a', SS: '#ff7a2e', SSS: '#ff3a2a', EX: '#ff2448', 'EX+': '#ffb13a' };
export const C2 = { B: '#2b6bff', A: '#ff6ad5', S: '#ff8a1f', SS: '#ff3a1a', SSS: '#ff9a3a', EX: '#ffb347', 'EX+': '#4fd8ff' };
export const tierOf = (v) => TIER[Math.max(0, CAP.findIndex((c) => v <= c))];

export const PAPER = '#f7ecd6';
export const DIM = '#9fb0bd';
export const GOLD = '#ffd89a';
export const RED = '#e0221f';

/** Replace the grade names, their colours or the interface colours for one episode. */
export function applyTheme(theme = {}) {
  if (theme.tiers) {
    if (theme.tiers.length !== 7) throw Error('theme.tiers needs exactly 7 names');
    const a = Object.values(C1), b = Object.values(C2);
    for (const k of TIER) { delete C1[k]; delete C2[k]; }
    theme.tiers.forEach((n, i) => { TIER[i] = n; C1[n] = a[i]; C2[n] = b[i]; });
  }
  (theme.colors || []).forEach(([a, b], i) => { C1[TIER[i]] = a; C2[TIER[i]] = b || a; });
}

export const mixHex = (a, b, p) => {
  const f = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = f(a), y = f(b);
  return '#' + x.map((v, i) => Math.round(lerp(v, y[i], cl(p))).toString(16).padStart(2, '0')).join('');
};
export const al = (h, a) => h.slice(0, 7) + Math.round(255 * cl(a)).toString(16).padStart(2, '0');

/** Greedy wrap by character, for Chinese and Japanese. Closing marks never start a line. */
export const wrapC = (T, s, mw) => {
  const lines = [];
  let c = '';
  for (const k of s) { if (c && T.w(c + k) > mw && !'，。；：、！？”」』）…'.includes(k)) { lines.push(c); c = ''; } c += k; }
  if (c) lines.push(c);
  return lines;
};
/** Greedy word wrap for the current font of a pen. */
export const wrapW = (T, s, mw) => {
  const lines = [];
  let c = '';
  for (const w of s.split(' ')) {
    const q = c ? c + ' ' + w : w;
    if (c && T.w(q) > mw) { lines.push(c); c = w; } else c = q;
  }
  if (c) lines.push(c);
  return lines;
};

// ---- a thin wrapper over a 2D context -------------------------------------------------------------
export class Pen {
  constructor() {
    this.cv = new OffscreenCanvas(Math.round(W * RES.k), Math.round(H * RES.k));
    this.c = this.cv.getContext('2d');
    this.clear();
  }
  clear() {
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.shadowBlur = 0;
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    c.setTransform(RES.k, 0, 0, RES.k, 0, 0);
  }
  font(px, f) { this.c.font = `${TEXT.weight[f] || ''}${px}px ${f}`; return this; }
  w(s) { return this.c.measureText(s).width; }
  fit(s, px, f, max) {
    this.font(px, f);
    const w = this.w(s);
    if (w > max) this.font((px * max) / w, f);
    return Math.min(w, max);
  }
  txt(s, x, y, col = PAPER, align = 'left', base = 'alphabetic') {
    const c = this.c;
    c.textAlign = align;
    c.textBaseline = base;
    c.fillStyle = col;
    c.fillText(s, x, y);
  }
  /** Letter-spaced text. */
  sp(s, x, y, col, gap, align = 'left') {
    const c = this.c;
    c.textAlign = 'left';
    c.fillStyle = col;
    const ws = [...s].map((k) => c.measureText(k).width + gap);
    const tot = ws.reduce((a, b) => a + b, 0) - gap;
    let q = align === 'center' ? x - tot / 2 : align === 'right' ? x - tot : x;
    [...s].forEach((k, i) => { c.fillText(k, q, y); q += ws[i]; });
    return tot;
  }
  path(p, close) {
    const c = this.c;
    c.beginPath();
    p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
    if (close) c.closePath();
  }
  line(p, col, w = 1, close) { this.path(p, close); this.c.strokeStyle = col; this.c.lineWidth = w; this.c.stroke(); }
  poly(p, col) { this.path(p, true); this.c.fillStyle = col; this.c.fill(); }
  arc(x, y, r, a, b, col, w) {
    const c = this.c;
    c.beginPath();
    c.arc(x, y, Math.max(0, r), a, b);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  rect(x, y, w, h, col) { this.c.fillStyle = col; this.c.fillRect(x, y, w, h); }
  at(x, y, s, r, fn, a = 1) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.rotate(r || 0);
    c.scale(s, s);
    c.globalAlpha *= cl(a);
    fn(c);
    c.restore();
  }
}

/** A soft light. Draw it on the glow layer. */
export const orb = (g, x, y, r, col, a = 1) => {
  if (r <= 0 || a <= 0) return;
  g.save();
  g.globalAlpha = cl(a);
  g.globalCompositeOperation = 'lighter';
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  q.addColorStop(0, '#ffffff');
  q.addColorStop(0.16, al(col, 1));
  q.addColorStop(0.4, al(col, 0.34));
  q.addColorStop(1, al(col, 0));
  g.fillStyle = q;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.restore();
};
