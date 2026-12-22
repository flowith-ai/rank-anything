// Small DSP kit: buffers, noise, filters, envelopes, convolution. No samples, no dependencies.
export const SR = 48000;
export const TAU = Math.PI * 2;

/** Seeded noise, so a render always sounds the same. */
export const rng = (seed = 1) => {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) >>> 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296);
};
export const buf = (sec) => new Float32Array(Math.max(1, Math.round(sec * SR)));
export const make = (sec, fn) => { const b = buf(sec); for (let i = 0; i < b.length; i++) b[i] = fn(i / SR, i); return b; };
export const noise = (sec, seed = 1) => { const r = rng(seed); return make(sec, () => r() * 2 - 1); };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const db = (d) => 10 ** (d / 20);

/** State-variable filter with a moving cutoff. type: lp, bp or hp. */
export function svf(x, cut, q = 0.7, type = 'lp') {
  const y = new Float32Array(x.length), k = 1 / q, fn = typeof cut === 'function' ? cut : () => cut;
  let a = 0, b = 0, g = 0, c1 = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % 32 === 0) { g = Math.tan((Math.PI * clamp(fn(i / SR), 15, 20000)) / SR); c1 = 1 / (1 + g * (g + k)); }
    const h = (x[i] - (k + g) * a - b) * c1, v = g * h + a, w = g * v + b;
    a = g * h + v;
    b = g * v + w;
    y[i] = type === 'lp' ? w : type === 'bp' ? v * k : h;
  }
  return y;
}
export const gain = (x, fn) => { for (let i = 0; i < x.length; i++) x[i] *= fn(i / SR); return x; };
export const mixIn = (a, b, at = 0, g = 1) => { const o = Math.round(at * SR), n = Math.min(b.length, a.length - o); for (let i = Math.max(0, -o); i < n; i++) a[o + i] += b[i] * g; return a; };
export const drive = (x, k) => { const n = Math.tanh(k); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / n; return x; };
export const norm = (x, p = 1) => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= p / m; return x; };
/** Short fades, so nothing clicks. */
export const edge = (x, a = 0.002, r = 0.02) => { const n = x.length, i1 = Math.min(n, a * SR), r1 = Math.min(n, r * SR); for (let i = 0; i < i1; i++) x[i] *= i / i1; for (let i = 0; i < r1; i++) x[n - 1 - i] *= i / r1; return x; };
/** A sine that glides from f0 to f1. */
export const glide = (sec, f0, f1, k = 4) => { let p = 0; return make(sec, (t) => { p += (TAU * (f1 + (f0 - f1) * Math.exp(-k * t))) / SR; return Math.sin(p); }); };

function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, a = ((inv ? 1 : -1) * TAU) / len, cs = new Float64Array(h), sn = new Float64Array(h);
    for (let k = 0; k < h; k++) { cs[k] = Math.cos(a * k); sn[k] = Math.sin(a * k); }
    for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) {
      const p = i + k, q = p + h, xr = re[q] * cs[k] - im[q] * sn[k], xi = re[q] * sn[k] + im[q] * cs[k];
      re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

/** Add a stereo hall to `out` from the mono send `x`: decaying noise, convolved in blocks. */
export function hall(x, out, { seconds = 2.6, level = 1, dark = 5200, pre = 0.02 } = {}) {
  const n = 1 << 18, irLen = Math.round(seconds * SR), hop = n - irLen, off = Math.round(pre * SR);
  // left and right responses travel together as the real and imaginary part
  const ir = [1, 2].map((s) => { const y = svf(svf(noise(seconds, 77 + s), dark), 160, 0.7, 'hp'); gain(y, (t) => Math.exp((-6.9 * t) / seconds)); let e = 0; for (const v of y) e += v * v; const k = 1 / Math.sqrt(e); return y.map((v) => v * k); });
  const Hr = new Float64Array(n), Hi = new Float64Array(n);
  Hr.set(ir[0]); Hi.set(ir[1]);
  fft(Hr, Hi);
  for (let at = 0; at < x.length; at += hop) {
    const re = new Float64Array(n), im = new Float64Array(n), m = Math.min(hop, x.length - at);
    let any = 0;
    for (let i = 0; i < m; i++) any = Math.max(any, Math.abs((re[i] = x[at + i])));
    if (any < 1e-6) continue;
    fft(re, im);
    for (let i = 0; i < n; i++) { const a = re[i], b = im[i]; re[i] = a * Hr[i] - b * Hi[i]; im[i] = a * Hi[i] + b * Hr[i]; }
    fft(re, im, true);
    for (let i = 0, o = at + off; i < n && o < out[0].length; i++, o++) { out[0][o] += re[i] * level; out[1][o] += im[i] * level; }
  }
}
