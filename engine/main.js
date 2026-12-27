// Runs inside the browser page that rank.mjs opens. window.init, still and encode are its whole interface.
import { W, H, RES, TEXT, Pen, applyTheme, setTall } from './util.js';
import { GPU, hex } from './gl.js';

const FONTS = {
  latin: { Display: 'Anton.ttf', Loud: 'Anton.ttf', Name: 'Anton.ttf', Strong: 'BarlowCondensed-SemiBold.ttf', Label: 'BarlowCondensed-Bold.ttf', Body: 'BarlowCondensed-Medium.ttf', Quote: 'EBGaramond-Italic.ttf', Brush: 'Cinzel.ttf' },
  cjk: { Display: 'Anton.ttf', Loud: 'cjk/Sans.ttf', Name: 'cjk/Serif.ttf', Strong: 'cjk/Serif.ttf', Label: 'cjk/Sans.ttf', Body: 'cjk/Sans.ttf', Quote: 'cjk/Quote.ttf', Brush: 'cjk/Brush.ttf' },
};
const WEIGHT = { latin: { Brush: '800 ', Quote: '500 ' }, cjk: { Loud: '900 ', Name: '900 ', Strong: '700 ', Label: '700 ', Body: '500 ' } };

const X = (window.rank = { hex, scenes: {} }); // open in the console while you work on a scene
let PLAN;
const bmp = async (u) => {
  const r = await fetch(u);
  if (!r.ok) throw Error(`cannot load ${u}`);
  return createImageBitmap(await r.blob());
};

window.init = async (url, scale = 1) => {
  const ep = await (await fetch(url)).json();
  RES.k = scale;
  if (ep.size === 'tall') setTall();
  TEXT.cjk = /^(zh|ja)/.test(ep.lang || 'en');
  const set = TEXT.cjk ? 'cjk' : 'latin';
  TEXT.weight = WEIGHT[set];
  applyTheme(ep.theme);
  await Promise.all(Object.entries({ ...FONTS[set], ...(ep.theme?.fonts || {}) }).map(async ([n, f]) => {
    const ff = new FontFace(n, `url(${f.startsWith('/') ? f : '/fonts/' + f})`, TEXT.weight[n] ? { weight: '100 900' } : {});
    await ff.load();
    document.fonts.add(ff);
  }));
  X.cv = new OffscreenCanvas(Math.round(W * scale), Math.round(H * scale));
  X.gpu = new GPU(X.cv);
  X.T = new Pen(); // text and flat shapes, on top of everything
  X.G = new Pen(); // glow: added to the scene as light
  X.tmp = new Pen(); // scratch layer
  X.bmp = bmp;
  if (ep.scenes) X.scenes = await import(ep.scenes);
  await X.scenes.setup?.(X, ep);
  PLAN = await (await import(ep.style === 'countdown' ? './countdown.js' : './show.js')).plan(X, ep);
  return { dur: PLAN.dur, cues: PLAN.cues, marks: PLAN.marks, voice: PLAN.voice };
};

window.frame = async (t) => { await PLAN.prep(t); PLAN.draw(t); };

window.still = async (t, type = 'image/jpeg') => {
  await window.frame(t);
  const b = await X.cv.convertToBlob({ type, quality: 0.93 });
  return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); });
};

/** Can this browser encode H.264 itself? Open Chromium builds cannot; rank.mjs then feeds raw frames to FFmpeg. */
window.canEncode = async () => {
  if (typeof VideoEncoder === 'undefined') return false;
  const c = { codec: 'avc1.640034', width: X.cv.width, height: X.cv.height, bitrate: 14e6, framerate: 60, avc: { format: 'annexb' } };
  return (await VideoEncoder.isConfigSupported(c).catch(() => ({}))).supported === true;
};

/** Draw [a, b) seconds and post the result to `url`: an H.264 stream, or raw RGBA frames. */
window.encode = async ({ a, b, fps, url, bitrate, raw }) => {
  const n0 = Math.round(a * fps), n1 = Math.round(b * fps), t0 = performance.now();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let err = null, pending = 0, chain = Promise.resolve();
  const post = (u) => { pending += u.length; chain = chain.then(() => fetch(url, { method: 'POST', body: u })).then((r) => { if (!r.ok) throw Error('writer stopped'); pending -= u.length; }).catch((e) => { err = e; }); };
  let enc = null, held = [], size = 0;
  const flush = () => { if (size) post(new Uint8Array(held.length === 1 ? held[0] : held.reduce((o, u) => (o.a.set(u, o.i), (o.i += u.length), o), { a: new Uint8Array(size), i: 0 }).a)); held = []; size = 0; };
  if (!raw) {
    enc = new VideoEncoder({ output: (c) => { const u = new Uint8Array(c.byteLength); c.copyTo(u); held.push(u); size += u.length; if (size > 1 << 20) flush(); }, error: (e) => (err = e) });
    enc.configure({ codec: 'avc1.640034', width: X.cv.width, height: X.cv.height, bitrate, framerate: fps, avc: { format: 'annexb' }, latencyMode: 'quality' });
  }
  const g = X.gpu.g, w = X.cv.width, h = X.cv.height;
  for (let n = n0; n < n1; n++) {
    if (err) throw err;
    await window.frame(n / fps);
    if (raw) {
      const px = new Uint8Array(w * h * 4); // bottom row first; FFmpeg flips it
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px);
      post(px);
    } else {
      const f = new VideoFrame(X.cv, { timestamp: Math.round(((n - n0) * 1e6) / fps) });
      enc.encode(f, { keyFrame: (n - n0) % (fps * 2) === 0 });
      f.close();
      while (enc.encodeQueueSize > 6 && !err) await wait(1);
    }
    while (pending > 3e7 && !err) await wait(1);
    if ((n - n0) % 120 === 119) console.log(`P ${n + 1 - n0} ${((n + 1 - n0) / ((performance.now() - t0) / 1000)).toFixed(1)}`);
  }
  if (enc) { await enc.flush(); flush(); }
  await chain;
  if (err) throw err;
  return { frames: n1 - n0, fps: (n1 - n0) / ((performance.now() - t0) / 1000) };
};
