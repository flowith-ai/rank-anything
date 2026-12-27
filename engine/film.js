// A small shot language for the top-three shorts, the opening and the big transitions.
// A shot shows a clip (your footage), an image, or a scene drawn by code. Text and light go on top.
import { W, H, V, TEXT, cl, lerp, ss, out, rnd, al, GOLD, RED } from './util.js';

// Colour grades. Pick one per shot with `grade`, adjust single values with `look`.
export const GRADES = {
  cold: { sat: 0.42, tint: [0.62, 0.88, 1.18], con: 1.22, gain: [1, 1.03, 1.1], lift: [0, 0.002, 0.006], gam: [1, 1, 1.03] },
  night: { sat: 0.55, tint: [0.45, 0.75, 1.35], con: 1.3, gain: [0.85, 0.95, 1.2], lift: [0, 0.001, 0.006], gam: [1, 1, 1.05] },
  ember: { sat: 0.9, tint: [1.35, 0.8, 0.45], con: 1.18, gain: [1.12, 1, 0.84], lift: [0.003, 0, 0], gam: [1.03, 1, 0.97] },
  gold: { sat: 0.72, tint: [1.25, 0.95, 0.6], con: 1.2, gain: [1.12, 1.02, 0.82], lift: [0.002, 0.001, 0], gam: [1.02, 1, 0.97] },
  mono: { sat: 0.08, tint: [0.9, 0.97, 1.1], con: 1.35, gain: [1, 1, 1.04], lift: [0, 0, 0.002], gam: [1, 1, 1] },
  blood: { sat: 0.25, tint: [1.5, 0.35, 0.25], con: 1.35, gain: [1.25, 0.7, 0.6], lift: [0.004, 0, 0], gam: [1.03, 1, 1] },
};
const between = (v, d, p) => (Array.isArray(v) ? lerp(v[0], v[1], p) : (v ?? d));

export class Film {
  /** `base` is the folder that holds one sub-folder of frames per clip. */
  constructor(X, base) { this.X = X; this.base = base; this.cache = new Map(); }
  frameUrl(s, i) { return `${this.base}/${s.key}/${String(i + 1).padStart(4, '0')}.jpg`; }
  load(u) {
    if (!this.cache.has(u)) {
      this.cache.set(u, this.X.bmp(u).catch(() => null));
      if (this.cache.size > 40) {
        const k = this.cache.keys().next().value, p = this.cache.get(k);
        this.cache.delete(k);
        p.then((b) => b && b.close());
      }
    }
    return this.cache.get(u);
  }
  index(s, t) { return cl(Math.floor((t - s.at) * 30 * (s.speed || 1)), 0, s.frames - 1); }
  active(shots, t) { return shots.filter((s) => t >= s.at && t < s.at + s.for); }
  async prep(shots, t) {
    await Promise.all(this.active(shots, t).filter((s) => s.clip).map(async (s) => {
      const i = this.index(s, t);
      s.bmp = await this.load(this.frameUrl(s, i));
      for (let k = 1; k < 4; k++) if (i + k < s.frames) this.load(this.frameUrl(s, i + k));
    }));
  }
  draw(shots, t, fx) {
    const { gpu } = this.X;
    gpu.clear(gpu.scene);
    this.active(shots, t).forEach((s, k) => {
      const d = t - s.at, p = d / s.for, z = between(s.zoom, 1 + 0.05 * p, p), x = between(s.panX, 0, p), y = between(s.panY, 0, p);
      let fade = 1;
      if (s.fadeIn) fade *= ss(d / s.fadeIn);
      if (s.fadeOut) fade *= 1 - ss((d - (s.for - s.fadeOut)) / s.fadeOut);
      if (s.scene) {
        const fn = this.X.scenes[s.scene];
        if (!fn) throw Error(`scene "${s.scene}" is not exported by scenes.js`);
        fn(this.X, d, { ...s, p, fade, zoom: z, x, y }, fx);
        return;
      }
      let tex, cr;
      if (s.image) {
        tex = gpu.image(s.image);
        const ar = tex.w / tex.h / (W / H);
        cr = ar > 1 ? [1 / ar / z, 1 / z] : [1 / z, ar / z];
      } else {
        if (!s.bmp) return;
        tex = gpu.stream('f' + (k % 3), s.bmp);
        cr = [1 / z, 1 / z];
      }
      const g = { ...GRADES[s.grade || 'cold'], ...(s.look || {}) };
      const flick = s.flicker ? 0.75 + 0.5 * rnd(Math.floor(t * 18)) : 1;
      gpu.pass('film', gpu.scene, {
        A: tex, cr: [...cr, x, y], ...g, exposure: between(s.exposure, 1, ss(p)) * flick, t, fade,
        vig: s.vignette ?? 0.5, mir: s.mirror ? 1 : 0, fog: s.fog || [0, 0, 0, 0],
      }, s.add ? 'add' : fade < 1 ? 'over' : null);
    });
  }
}

/** Spoken or silent subtitle lines. */
export function subtitle(X, t, lines) {
  const T = X.T, c = T.c;
  for (const s of lines) {
    if (!s.text || t < s.at - 0.1 || t > s.at + s.for + 0.35) continue;
    c.save();
    c.globalAlpha = ss((t - s.at + 0.1) / 0.22) * (1 - ss((t - s.at - s.for) / 0.35));
    if (V) T.fit(s.text, TEXT.cjk ? 60 : 56, 'Strong', 980 - (TEXT.cjk ? 3 : 1.5) * [...s.text].length);
    else T.font(TEXT.cjk ? 43 : 50, 'Strong');
    c.shadowColor = '#000';
    c.shadowBlur = 14;
    T.sp(s.text, W / 2, V ? 1488 : 1028, s.color || '#f4ecdc', TEXT.cjk ? 3 : 1.5, 'center');
    c.restore();
  }
}

/** Where a scene comes from, top left. */
export function credit(X, t, list) {
  const T = X.T, c = T.c;
  for (const s of list) {
    if (t < s.at || t > s.at + s.for) continue;
    c.save();
    c.globalAlpha = 0.92 * ss((t - s.at) / 0.5) * (1 - ss((t - (s.at + s.for - 0.5)) / 0.5));
    T.font(TEXT.cjk ? 27 : 32, 'Body');
    T.txt(s.text, V ? 80 : 92, V ? 174 : 88, '#d9c9a4');
    T.rect(V ? 60 : 72, V ? 150 : 64, 3, 27, RED);
    c.restore();
  }
}

/** One word slams into the picture. Returns the strength of the hit, for the camera. */
export function slam(X, t, w) {
  const d = t - w.at;
  if (d < 0 || d > w.for) return 0;
  const { T, G } = X, fo = w.fadeOut || 0.18, px = w.size || 300, f = w.font || 'Brush';
  const k = lerp(w.from || 1.9, 1, out(d / 0.16)) * (1 + (0.035 * d) / w.for);
  const a = cl(d / 0.05) * (1 - ss((d - (w.for - fo)) / fo));
  const draw = (P, col, shadow) => {
    const c = P.c;
    c.save();
    c.globalAlpha = a;
    c.translate(w.x ?? W / 2, w.y ?? H / 2);
    c.scale(k, k);
    if (shadow) { c.shadowColor = shadow; c.shadowBlur = 34; }
    P.fit(w.text, px, f, W * 0.9 - px * 0.02 * [...w.text].length); // a long line shrinks to fit the frame
    P.sp(w.text, 0, px * 0.34, col, px * 0.02, 'center');
    c.restore();
  };
  draw(T, w.color || '#fff7e8', '#000');
  draw(G, al(w.glow || '#ff6a2a', 0.55 * Math.exp(-d * 3) + 0.12));
  return Math.exp(-d * 9);
}

/** End title of a short. */
export function title(X, t, o) {
  const d = t - o.at;
  if (d < 0) return;
  const { T, G } = X, c = T.c, g = G.c, a = ss(d / 0.5), px = o.size || 230;
  const s = lerp(1.12, 1, out(d / 2.2)) * (1 + 0.004 * d);
  T.rect(0, 0, W, H, al('#000000', 0.42 * a)); // hold the picture back so the title reads on anything
  c.save();
  c.globalAlpha = a;
  c.translate(W / 2, H / 2 - 20);
  c.scale(s, s);
  T.fit(o.text, px, 'Brush', W * 0.85 - px * 0.05 * [...o.text].length);
  c.shadowColor = '#000';
  c.shadowBlur = 50;
  T.sp(o.text, 0, px * 0.34, '#fff6e2', px * 0.05, 'center');
  c.restore();
  g.save();
  g.globalAlpha = (0.25 + 0.75 * Math.exp(-d * 1.6)) * a;
  g.translate(W / 2, H / 2 - 20);
  g.scale(s, s);
  G.fit(o.text, px, 'Brush', W * 0.85 - px * 0.05 * [...o.text].length);
  G.sp(o.text, 0, px * 0.34, o.color || GOLD, px * 0.05, 'center');
  g.restore();
  if (!o.sub) return;
  c.save();
  c.globalAlpha = ss((d - 0.7) / 0.6);
  T.fit(o.sub, 34, 'Strong', W * 0.86 - 12 * [...o.sub].length);
  T.sp(o.sub, W / 2, H / 2 + 190, '#e9d7ae', 12, 'center');
  const wl = 260 * out((d - 0.6) / 1.2);
  T.rect(W / 2 - wl, H / 2 + 128, wl * 2, 1.5, '#e9d7ae90');
  c.restore();
}

/** Floating embers. Light on the glow layer. */
export function embers(X, t, n = 60, col = '#ff9a4a', a = 1) {
  const g = X.G.c;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const sp = 0.3 + rnd(i * 3), y = H * (1.05 - ((rnd(i) + t * 0.05 * sp) % 1.1)), x = W * rnd(i * 7) + 60 * Math.sin(t * sp + i);
    g.globalAlpha = cl(a * (0.4 + 0.6 * Math.sin(t * 3 * sp + i)));
    g.fillStyle = col;
    const z = 1.5 + 4 * rnd(i * 11) ** 3;
    g.beginPath();
    g.arc(x, y, z, 0, 7);
    g.fill();
  }
  g.restore();
}
