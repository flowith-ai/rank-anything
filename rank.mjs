#!/usr/bin/env node
// rank.mjs: one episode file in, one finished film out.
//
//   node rank.mjs new <folder> --topic "Greatest castles" --count 10   start an episode (--style countdown for the fast one)
//   node rank.mjs check  <episode>                                     data, lengths, order, sources, files
//   node rank.mjs stills <episode> [--at 3,10.5] [--card 1]            look at frames; without options, one per scene
//   node rank.mjs render <episode> [--draft] [--from s --to s]         picture + sound -> out/<id>.mp4 and .srt
//   node rank.mjs audio  <episode>                                     sound only -> out/<id>.wav
//   node rank.mjs fonts  zh                                            fetch the Chinese fonts (open licences)
//
// Options: --tall | --wide (1080x1920 or 1920x1080, over the episode's own size)
//          --fps 60  --scale 1  --jobs 2  --bitrate 14  --gpu auto|software  --out folder
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ROOT = import.meta.dirname, require = createRequire(import.meta.url);
const [cmd, target, ...rest] = process.argv.slice(2), opt = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1] === undefined || rest[i + 1].startsWith('--') ? true : rest[++i];
const die = (m) => { console.error(m); process.exit(1); };
const say = (...a) => console.log(...a);
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const ff = (args, o = {}) => { const r = spawnSync(FFMPEG, ['-nostdin', '-v', 'error', '-y', ...args], { maxBuffer: 1 << 28, encoding: 'utf8', ...o }); if (r.error) die('FFmpeg is missing. Install it, or point the FFMPEG variable at it.'); if (r.status) throw Error(`ffmpeg: ${r.stderr}`); return r; };

// ---------------------------------------------------------------------------------------------- the episode
const LIMIT = { name: 24, alias: 26, why: 28, tag: 16, quote: 90, verdict: 135, fact: 62 }, CAPS = [71.9, 81.9, 88.9, 93.9, 96.9, 99.9, 120];

/** Read, normalise and check an episode. Errors stop a render, warnings do not. */
function read(file) {
  if (!file) die('Which episode? For example: node rank.mjs render episodes/worlds');
  const at = path.resolve(fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'episode.json') : file);
  if (!fs.existsSync(at)) die(`No episode at ${at}`);
  const ep = JSON.parse(fs.readFileSync(at, 'utf8')), dir = path.dirname(at), errors = [], warnings = [], cjk = /^(zh|ja)/.test(ep.lang || 'en');
  if (opt.tall) ep.size = 'tall';
  if (opt.wide) ep.size = 'wide';
  const need = (c, m) => c || errors.push(m), hint = (c, m) => c || warnings.push(m), len = (s) => [...(s || '')].length, max = (k) => (cjk ? LIMIT[k] * 0.55 : LIMIT[k]);
  need(!ep.size || ['wide', 'tall'].includes(ep.size), 'size: "wide" or "tall"');
  need(/^[a-z0-9-]+$/.test(ep.id || ''), 'id: lowercase letters, digits and dashes');
  need(ep.title?.length === 2, 'title: two lines, for example ["SOLAR SYSTEM", "DANGER RANKING"]');
  need([undefined, 'power', 'countdown'].includes(ep.style), 'style: "power" (scores, a dial, grades) or "countdown" (up to 100 pictures, fast)');
  if (ep.style === 'countdown') return countdown(ep, dir, errors, warnings, { need, hint, len, cjk });
  need(ep.axes?.length === 6, 'axes: exactly six, each { name, rule }');
  need(ep.entries?.length >= 5 && ep.entries.length <= 50, 'entries: 5 to 50');
  if (errors.length) return { ep, dir, errors, warnings };
  ep.badge ||= `TOP ${ep.entries.length}`;
  ep.entries.sort((a, b) => b.rank - a.rank);
  ep.entries.forEach((p, i) => {
    const w = `#${p.rank} ${p.name}`;
    need(p.rank === ep.entries.length - i, `${w}: ranks must run 1 to ${ep.entries.length} without gaps`);
    need(p.scores?.length === 6 && p.scores.every((v) => v >= 0 && v <= 120), `${w}: six scores from 0 to 120`);
    need(p.why?.length === 6, `${w}: six reasons in "why", one per axis`);
    need(p.images?.length, `${w}: at least one picture in "images"`);
    if (p.scores?.length === 6) p.total = Math.round((p.scores.reduce((a, b) => a + b, 0) / 6) * 10) / 10;
    if (i) need(p.total >= ep.entries[i - 1].total, `${w}: total ${p.total} is below #${p.rank + 1} (${ep.entries[i - 1].total})`);
    hint(p.why_src?.filter(Boolean).length === 6, `${w}: a reason has no source in "why_src"`);
    for (const k of ['quote', 'verdict']) if (p[k]) { need(p[k].text && p[k].src, `${w}: ${k} needs text and src`); hint(p[k].url, `${w}: ${k} has no url to check it against`); }
    for (const [k, s] of [['name', p.name], ['alias', p.alias], ['fact', p.fact], ['quote', p.quote?.text], ['verdict', p.verdict?.text], ...(p.why || []).map((s) => ['why', s]), ...(p.tags || []).map((s) => ['tag', s])]) hint(len(s) <= max(k), `${w}: ${k} is ${len(s)} characters, best under ${Math.floor(max(k))}: "${s}"`);
    for (const m of p.images || []) { need(m.paint || m.file, `${w}: an image needs "file" or "paint"`); if (m.file) { need(fs.existsSync(path.join(dir, m.file)), `${w}: missing ${m.file}`); hint(m.face, `${w}: ${m.file} has no "face" [x, y, height], so the crop is a guess`); } }
  });
  hint(ep.sources?.length, 'no "sources": the film will end without a source list');
  const films = ep.shorts || {};
  for (const [r, s] of Object.entries(films)) {
    need(['1', '2', '3'].includes(r), `shorts: "${r}" is not one of the last three`);
    need(s.beats % 4 === 0, `short ${r}: beats must be a multiple of 4, so the music stays in step`);
    let t = 0;
    for (const x of [...s.shots].sort((a, b) => a.at - b.at)) { hint(x.at <= t + 0.02, `short ${r}: nothing on screen from ${t.toFixed(2)} to ${x.at}s`); t = Math.max(t, x.at + x.for); }
    hint(t >= (s.beats * 60) / 96 - 0.02, `short ${r}: the shots end at ${t.toFixed(2)}s, the film needs ${(s.beats * 60) / 96}s`);
  }
  const shots = [...['open', 'ten', 'three'].flatMap((k) => ep[k]?.shots || []), ...Object.values(films).flatMap((s) => s.shots)];
  for (const s of shots) { const f = s.clip || s.image; need(f || s.scene, 'a shot needs "clip", "image" or "scene"'); if (f) need(fs.existsSync(path.join(dir, f)), `missing ${f}`); }
  for (const m of ep.music || []) need(fs.existsSync(path.join(dir, m.file)), `missing ${m.file}`);
  return { ep, dir, errors, warnings, shots };
}

const MOVES = ['breathe', 'bounce', 'swing', 'shake', 'float', 'jelly', 'run', 'stretch', 'spin', 'loom', 'nod', 'whirl', 'swell', 'shrink', 'chew', 'blink', 'look', 'stare', 'dizzy', 'melt', 'flow', 'cloth', 'heat', 'wave', 'slice'], ON_EYES = ['blink', 'look', 'stare', 'dizzy'];
/** The same for the fast style: one picture, one name and one move per entry; the last ones get lines. */
function countdown(ep, dir, errors, warnings, { need, hint, len, cjk }) {
  const n = ep.entries?.length || 0, told = Math.min(n, ep.told ?? 10), max = (k) => (cjk ? k * 0.45 : k);
  need(n >= 5 && n <= 100, 'entries: 5 to 100');
  need(ep.gauges?.length === 2 && ep.gauges.every((q) => q.name), 'gauges: exactly two, each { name, from, to, unit }');
  need(told >= 1, 'told: at least one entry is told');
  if (errors.length) return { ep, dir, errors, warnings };
  ep.badge ||= `TOP ${n}`;
  ep.entries.sort((a, b) => b.rank - a.rank);
  ep.entries.forEach((p, i) => {
    const w = `#${p.rank} ${p.name}`, im = p.image;
    need(p.rank === n - i, `${w}: ranks must run 1 to ${n} without gaps`);
    need(im?.file, `${w}: needs "image": { "file" }`);
    if (im?.file) need(fs.existsSync(path.join(dir, im.file)), `${w}: missing ${im.file}`);
    if (im?.depth) need(fs.existsSync(path.join(dir, im.depth)), `${w}: missing ${im.depth}`);
    for (const k of ['focus', 'start']) if (im?.[k]) need(im[k].length === 3, `${w}: ${k} is [x, y, radius], each 0 to 1 of the picture`);
    for (const m of [].concat(p.move || [])) { need(MOVES.includes(m), `${w}: no move "${m}". There are: ${MOVES.join(', ')}`); if (ON_EYES.includes(m)) hint(im?.eyes?.length, `${w}: "${m}" needs "eyes": [[x, y, width, height], ...]; without them it nods`); }
    hint(len(p.name) <= max(20), `${w}: the name is ${len(p.name)} characters, best under ${Math.floor(max(20))}`);
    hint(p.credit, `${w}: no "credit": who made the picture, and the licence`);
    if (p.rank <= told) {
      hint(im?.focus || im?.cut, `${w}: no "focus", so the camera does not know where to look`);
      hint(p.say, `${w}: a told entry wants "say"`);
      hint(p.punch, `${w}: a told entry wants "punch", the line everything goes quiet for`);
      hint(!p.punch || len(p.punch) <= max(34), `${w}: punch is ${len(p.punch)} characters, best under ${Math.floor(max(34))}`);
      hint(!p.stamp || len(p.stamp) <= max(18), `${w}: stamp is ${len(p.stamp)} characters, best under ${Math.floor(max(18))}`);
    } else hint(!p.say || len(p.say) <= max(60), `${w}: ${len(p.say)} characters is long for the fast part, best under ${Math.floor(max(60))}`);
  });
  for (const l of ep.open?.lines || []) if (l.rank) need(l.rank <= n && l.rank >= 1, `open: no entry #${l.rank}`);
  for (const m of ep.music || []) need(fs.existsSync(path.join(dir, m.file)), `missing ${m.file}`);
  return { ep, dir, errors, warnings, shots: [] };
}

const report = ({ ep, errors, warnings }) => {
  warnings.forEach((m) => say('  note  ' + m));
  errors.forEach((m) => say('  ERROR ' + m));
  if (!errors.length) for (const p of ep.entries) say(`  ${String(p.rank).padStart(3)}  ${p.total ? p.total.toFixed(1).padStart(5) + '  ' : ''}${p.name}`);
  say(`${ep.entries?.length || 0} entries, ${errors.length} errors, ${warnings.length} notes`);
};

const frame = (ep, k = 1) => (ep.size === 'tall' ? [1080, 1920] : [1920, 1080]).map((v) => Math.round(v * k));

/** Turn the episode into what the page needs: urls, voice lengths, clips cut to frames. */
function prepare(e, work) {
  const { ep, dir, shots } = e, url = (f) => '/episode/' + f.split(path.sep).map(encodeURIComponent).join('/');
  if (/^(zh|ja)/.test(ep.lang || 'en') && !fs.existsSync(path.join(ROOT, 'fonts/cjk/Serif.ttf'))) die('Chinese fonts are missing. Run: node rank.mjs fonts zh');
  if (fs.existsSync(path.join(dir, 'scenes.js'))) ep.scenes = url('scenes.js');
  for (const p of ep.entries) for (const m of p.images || [p.image]) { if (m.file) m.url = url(m.file); if (m.depth) m.depthUrl = url(m.depth); }
  ep.voice = {};
  ep.voiceFiles = {};
  const vf = ep.voices || 'voice', vd = path.join(dir, vf); // one episode folder can hold several languages
  if (fs.existsSync(vd)) for (const f of fs.readdirSync(vd)) if (/\.(mp3|wav|m4a|flac|ogg)$/i.test(f)) {
    const k = f.replace(/\.\w+$/, ''), r = spawnSync(FFMPEG, ['-nostdin', '-i', path.join(vd, f), '-f', 'null', '-'], { encoding: 'utf8' }), m = [...r.stderr.matchAll(/time=(\d+):(\d+):([\d.]+)/g)].pop();
    if (m) { ep.voice[k] = +m[1] * 3600 + +m[2] * 60 + +m[3]; ep.voiceFiles[k] = vf + '/' + f; }
  }
  ep.frames = '/work/clips';
  shots.forEach((s, i) => {
    if (s.image) s.image = url(s.image);
    if (!s.clip) return;
    s.key = `${ep.size === 'tall' ? 'tall-' : ''}${path.basename(s.clip).replace(/\W+/g, '_')}-${s.in || 0}-${s.for}-${s.speed || 1}`;
    s.frames = Math.round(s.for * 30 * (s.speed || 1)) + 2;
    const o = path.join(work, 'clips', s.key);
    if (!fs.existsSync(path.join(o, 'done'))) {
      fs.mkdirSync(o, { recursive: true });
      ff(['-ss', String(s.in || 0), '-i', path.join(dir, s.clip), '-an', '-vf', `fps=30,scale=${frame(ep).join(':')}:force_original_aspect_ratio=increase:flags=lanczos,crop=${frame(ep).join(':')}`, '-frames:v', String(s.frames), '-q:v', '3', path.join(o, '%04d.jpg')]);
      s.frames = Math.min(s.frames, fs.readdirSync(o).length);
      fs.writeFileSync(path.join(o, 'done'), String(s.frames));
    } else s.frames = +fs.readFileSync(path.join(o, 'done'), 'utf8');
  });
  fs.writeFileSync(path.join(work, 'episode.json'), JSON.stringify(ep));
}

// ---------------------------------------------------------------------------------------------- the page
const TYPE = { '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.otf': 'font/otf' };
function serve(dir, work) {
  const sinks = new Map(), roots = { engine: path.join(ROOT, 'engine'), fonts: path.join(ROOT, 'fonts'), episode: dir, work };
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><meta charset=utf-8><script type=module src=/engine/main.js></script>');
    const [, top, ...more] = u.split('/');
    if (q.method === 'POST' && top === 'sink') { const s = sinks.get(more[0]); if (!s) return r.writeHead(404).end(); q.pipe(s, { end: false }); q.on('end', () => r.writeHead(200).end()); return; }
    const base = roots[top], f = base && path.join(base, ...more);
    if (!f || !f.startsWith(base + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return r.writeHead(404).end();
    r.writeHead(200, { 'content-type': TYPE[path.extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(r);
  });
  return new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok({ port: srv.address().port, sinks, close: () => srv.close() })));
}

const CHROME = () => process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((f) => fs.existsSync(f));
const SOFT = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const GPU = { darwin: [['--use-angle=metal']], win32: [['--use-angle=d3d11']], linux: [['--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface'], ['--use-angle=gl-egl']] };
let picked;

/** Open the page. Tries the graphics card first and says so when it has to fall back to the processor. */
async function open(srv, scale) {
  const pw = require('playwright-core'), sets = picked ? [picked] : opt.gpu === 'software' ? [SOFT] : [...(GPU[os.platform()] || []), SOFT];
  let last;
  for (const args of sets) {
    let b;
    try {
      b = await pw.chromium.launch({ executablePath: CHROME(), headless: true, args: [...args, '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--force-color-profile=srgb'] });
      const p = await b.newPage();
      p.on('pageerror', (e) => console.error('page:', String(e).slice(0, 900)));
      p.on('console', (m) => m.type() === 'error' && !/404/.test(m.text()) && console.error('page:', m.text().slice(0, 600)));
      await p.goto(`http://127.0.0.1:${srv.port}/`);
      await p.waitForFunction('window.init', null, { timeout: 20000 });
      const card = await p.evaluate(() => { const g = new OffscreenCanvas(8, 8).getContext('webgl2'); if (!g || !g.getExtension('EXT_color_buffer_float')) return ''; const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
      if (!card) throw Error('no WebGL2 with float targets');
      if (!picked) say(`graphics: ${card}${/swiftshader|llvmpipe/i.test(card) ? '  (no graphics card: slow, use --draft first)' : ''}`);
      picked = args;
      const info = await p.evaluate(([u, s]) => window.init(u, s), ['/work/episode.json', scale]);
      return { b, p, info };
    } catch (e) { last = e; await b?.close(); if (picked) break; }
  }
  throw last;
}

// ---------------------------------------------------------------------------------------------- output
/** Subtitles for every spoken or shown line. */
function subtitles(ep, info, file) {
  const text = { end: ep.say?.end, gate: ep.gate?.say }, L = [], at = (t) => new Date(Math.round(t * 1000)).toISOString().slice(11, 23).replace('.', ',');
  for (const p of ep.entries) { text['c' + p.rank] = p.say; text['p' + p.rank] = p.punch; }
  (ep.open?.lines || []).forEach((v, i) => (text[`open-${i + 1}`] = v.say || v.text));
  for (const [r, s] of Object.entries(ep.shorts || {})) (s.lines || []).forEach((v, i) => (text[`s${r}-${i + 1}`] = v.say || v.text));
  for (const v of info.voice) {
    if (!text[v.key]) continue;
    const parts = text[v.key].match(/[^.!?。！？]+[.!?。！？]*[”"]?\s*/g).map((s) => s.trim()).filter(Boolean), total = parts.reduce((a, s) => a + s.length + 6, 0);
    let t = v.t;
    for (const s of parts) { const d = (ep.voice[v.key] * (s.length + 6)) / total; L.push([t, t + d, s]); t += d; }
  }
  if (L.length) fs.writeFileSync(file, L.sort((a, b) => a[0] - b[0]).map(([a, b, s], i) => `${i + 1}\n${at(a)} --> ${at(b)}\n${s}\n`).join('\n'));
  return L.length;
}

async function audio(e, info, out, work) {
  const { mix } = await import('./audio/mix.mjs'), raw = path.join(work, 'mix.wav');
  await mix({ plan: info, ep: e.ep, files: (f) => path.join(e.dir, f), ffmpeg: FFMPEG, out: raw, log: (m) => say('  sound: ' + m) });
  // measure, then one linear gain: -14 LUFS, true peak under -1.2 dB, no pumping
  const r = spawnSync(FFMPEG, ['-nostdin', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.2:LRA=20:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }), j = JSON.parse(r.stderr.slice(r.stderr.lastIndexOf('{'), r.stderr.lastIndexOf('}') + 1));
  const g = Math.min(-14 - j.input_i, 12);
  ff(['-i', raw, '-af', `volume=${g.toFixed(2)}dB,alimiter=limit=0.82:level=false:attack=3:release=60`, '-ar', '48000', out]);
  fs.rmSync(raw);
  say(`  sound: ${j.input_i} -> -14 LUFS`);
}

async function stills(e, dir, work) {
  const srv = await serve(e.dir, work), { b, p, info } = await open(srv, +(opt.scale || 1)), to = path.join(dir, `${e.ep.id}-stills`);
  let at = opt.at ? String(opt.at).split(',').map(Number) : [];
  if (opt.card) { const m = info.marks.find((x) => x.type === 'card' && x.rank === +opt.card); if (!m) die('no such card'); at = [0.2, 1.6, ...m.hits.map((h) => h + 0.15), m.beats * 0.625 - 1].map((t) => m.t + t); }
  if (!at.length) at = info.marks.filter((m) => !['quiet', 'fast'].includes(m.type)).map((m) => m.t + m.beats * 0.625 * (m.type === 'card' ? (m.beats > 3 ? 0.86 : 0.55) : 0.6));
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  for (const [i, t] of at.entries()) fs.writeFileSync(path.join(to, `${String(i + 1).padStart(3, '0')}-${t.toFixed(2)}s.jpg`), Buffer.from(await p.evaluate((x) => window.still(x), t), 'base64'));
  await b.close();
  srv.close();
  const cols = Math.min((e.ep.size === 'tall' ? 6 : 4) + (at.length > 30 ? 3 : 0), at.length), list = path.join(work, 'sheet.txt');
  fs.writeFileSync(list, fs.readdirSync(to).map((f) => `file '${path.join(to, f)}'`).join('\n'));
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-vf', `scale=${(e.ep.size === 'tall' ? 360 : 640) >> (at.length > 60 ? 1 : 0)}:-2,tile=${cols}x${Math.ceil(at.length / cols)}`, '-frames:v', '1', '-q:v', '3', path.join(dir, `${e.ep.id}-sheet.jpg`)]);
  say(`${at.length} frames in ${to}, contact sheet ${path.join(dir, `${e.ep.id}-sheet.jpg`)}, film length ${info.dur.toFixed(1)}s`);
}

async function render(e, dir, work) {
  const draft = !!opt.draft, fps = +(opt.fps || (draft ? 30 : 60)), scale = +(opt.scale || (draft ? 0.5 : 1)), jobs = Math.max(1, +(opt.jobs || 2)), srv = await serve(e.dir, work);
  const first = await open(srv, scale), info = first.info, raw = !(await first.p.evaluate(() => window.canEncode()));
  await first.b.close();
  const a = +(opt.from || 0), z = Math.min(+(opt.to || info.dur), info.dur), size = Math.max(20, Math.min(120, (z - a) / jobs)), n = Math.ceil((z - a) / size - 1e-6), segs = Array.from({ length: n }, (_, i) => [a + i * size, Math.min(z, a + (i + 1) * size)].map((t) => Math.round(t * fps) / fps));
  say(`${info.dur.toFixed(1)}s film, ${Math.round((z - a) * fps)} frames at ${fps} fps, ${frame(e.ep, scale).join('x')}${raw ? ', encoding with FFmpeg' : ''}`);
  const wav = path.join(work, 'sound.wav');
  await audio(e, info, wav, work); // before the picture, so the two never compete for memory
  const file = (i) => path.join(work, `part-${i}.h264`), done = new Array(n).fill(0), total = Math.round((z - a) * fps), t0 = Date.now();
  const bitrate = +(opt.bitrate || 14) * 1e6 * scale * scale * (fps / 60) ** 0.6;
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < n; i = next++) {
      const { b, p } = await open(srv, scale); // a fresh browser per part keeps memory flat
      p.on('console', (m) => { const t = m.text(); if (t.startsWith('P ')) { done[i] = +t.split(' ')[1]; const d = done.reduce((x, y) => x + y, 0); process.stdout.write(`\r  picture: ${((100 * d) / total).toFixed(0)}%  ${(d / ((Date.now() - t0) / 1000)).toFixed(0)} fps   `); } });
      let sink, end;
      if (raw) {
        const c = spawn(FFMPEG, ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', frame(e.ep, scale).join('x'), '-r', String(fps), '-i', '-', '-vf', 'vflip', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-maxrate', '24M', '-bufsize', '48M', '-bf', '0', '-g', String(fps * 2), '-pix_fmt', 'yuv420p', '-f', 'h264', file(i)], { stdio: ['pipe', 'inherit', 'inherit'] });
        sink = c.stdin;
        end = new Promise((ok, no) => c.on('close', (q) => (q ? no(Error('FFmpeg stopped')) : ok())));
      } else { sink = fs.createWriteStream(file(i)); end = new Promise((ok, no) => sink.on('close', ok).on('error', no)); }
      srv.sinks.set(String(i), sink);
      const r = await p.evaluate((o) => window.encode(o), { a: segs[i][0], b: segs[i][1], fps, bitrate, raw, url: `/sink/${i}` });
      done[i] = r.frames;
      sink.end();
      await end;
      await b.close();
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, n) }, worker));
  srv.close();
  say('');
  const whole = path.join(work, 'all.h264'), fd = fs.openSync(whole, 'w');
  for (let i = 0; i < n; i++) { const x = fs.openSync(file(i), 'r'), buf = Buffer.alloc(1 << 22); for (let k; (k = fs.readSync(x, buf)); ) fs.writeSync(fd, buf, 0, k); fs.closeSync(x); fs.rmSync(file(i)); }
  fs.closeSync(fd);
  const out = path.join(dir, `${e.ep.id}${draft ? '-draft' : ''}${opt.from || opt.to ? `-${a}-${z}` : ''}.mp4`);
  ff(['-r', String(fps), '-f', 'h264', '-i', whole, '-ss', String(a), '-t', String(z - a), '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out]);
  fs.rmSync(whole);
  fs.rmSync(wav);
  const lines = opt.from || opt.to ? 0 : subtitles(e.ep, info, out.replace(/\.mp4$/, '.srt'));
  say(`${out}  ${(fs.statSync(out).size / 1e6).toFixed(0)} MB${lines ? `, ${lines} subtitle lines` : ''}, ${((Date.now() - t0) / 60000).toFixed(1)} min for the picture`);
}

// ---------------------------------------------------------------------------------------------- commands
async function fonts() {
  const G = 'https://raw.githubusercontent.com/google/fonts/main/ofl/', to = path.join(ROOT, 'fonts/cjk');
  fs.mkdirSync(to, { recursive: true });
  for (const [f, u] of Object.entries({ 'Serif.ttf': 'notoserifsc/NotoSerifSC%5Bwght%5D.ttf', 'Sans.ttf': 'notosanssc/NotoSansSC%5Bwght%5D.ttf', 'Quote.ttf': 'lxgwwenkaitc/LXGWWenKaiTC-Regular.ttf', 'Brush.ttf': 'zhimangxing/ZhiMangXing-Regular.ttf' })) {
    if (fs.existsSync(path.join(to, f))) continue;
    const r = await fetch(G + u);
    if (!r.ok) die(`${f}: ${r.status}`);
    fs.writeFileSync(path.join(to, f), Buffer.from(await r.arrayBuffer()));
    say('  ' + f);
  }
  say('Chinese fonts ready (SIL Open Font License 1.1)');
}

function create() {
  const m = Math.min(100, Math.max(5, +(opt.count || 30))), n = Math.min(50, Math.max(5, +(opt.count || 10))), topic = typeof opt.topic === 'string' ? opt.topic : 'My ranking', id = path.basename(path.resolve(target || die('Which folder?'))).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const f = path.join(target, 'episode.json');
  if (fs.existsSync(f)) die(`${f} already exists`);
  for (const d of ['images', 'voice', 'clips']) fs.mkdirSync(path.join(target, d), { recursive: true });
  // totals that climb the way a good list does: slowly at first, then into the top grades
  const totals = Array.from({ length: n }, (_, i) => { const q = i / (n - 1); return i === n - 1 ? 104 : Math.round((68 + 31 * q ** 0.85) * 10) / 10; });
  if (opt.style === 'countdown') {
    const told = Math.min(10, Math.ceil(m / 3)), q = {
      id, style: 'countdown', size: 'tall', lang: 'en', title: [topic.toUpperCase(), 'RANKED'], badge: `TOP ${m}`, told,
      gauges: [{ name: 'ABSURDITY', from: 1, to: 9999 }, { name: 'EXCUSE LEFT', from: 100, to: 0, unit: '%' }],
      open: { lines: [{ text: 'One sentence that makes people stay.' }, { rank: 2, text: 'This one.' }, { rank: 1, text: 'And this one.' }] },
      gate: { text: `TOP ${told}`, say: 'Now it gets serious.' },
      entries: Array.from({ length: m }, (_, i) => { const r = m - i; return { rank: r, name: `Name ${r}`, tag: 'What it is', image: { file: `images/${String(r).padStart(3, '0')}.jpg`, focus: [0.5, 0.4, 0.2] }, move: 'nod', say: r > told ? 'Five words, one joke.' : 'What it is. What it pretends to be.', ...(r > told ? {} : { punch: 'The line that lands in silence.', stamp: 'VERDICT' }), credit: 'Who made it, year, licence' }; }),
      say: { end: '' }, text: { end: 'WHO SHOULD BE NUMBER ONE?', next: 'Tell us in the comments.' },
    };
    fs.writeFileSync(f, JSON.stringify(q, null, 2) + '\n');
    say(`${f}\nFill it in (docs/FORMAT.md, "The countdown style"), then: node rank.mjs check ${target}`);
    return;
  }
  const ep = {
    id, lang: 'en', title: [topic.toUpperCase(), 'RANKING'], badge: `TOP ${n}`, rules: ['WHAT COUNTS, IN ONE LINE.', 'What does not count, and why.'],
    axes: ['AXIS 1', 'AXIS 2', 'AXIS 3', 'AXIS 4', 'AXIS 5', 'AXIS 6'].map((name) => ({ name, rule: 'What earns a high score here' })),
    open: { lines: [{ at: 0.25, text: 'The famous one' }, { at: 1.9, text: 'does not make the top half.' }] },
    entries: totals.map((t, i) => ({ rank: n - i, name: `Name ${n - i}`, alias: 'Nickname', side: 'Group', trait: 'Known for', scores: Array(6).fill(Math.round(t)), why: Array(6).fill('One hard fact'), why_src: Array(6).fill(''), tags: ['Tag', 'Tag', 'Tag'], quote: { text: 'Exact words from the source.', src: 'Source, year', url: '' }, verdict: { text: 'What somebody who knows said about them.', by: 'Who', src: 'Where, year', url: '' }, fact: 'One thing nobody expects.', images: [{ file: `images/${String(n - i).padStart(2, '0')}-a.jpg`, label: 'WHAT THIS PICTURE IS', face: [0.5, 0.3, 0.3] }], say: '' })),
    shorts: {}, sources: [], text: { next: 'Tell us in the comments.', legal: '' },
  };
  fs.writeFileSync(f, JSON.stringify(ep, null, 2) + '\n');
  say(`${f}\nFill it in (docs/FORMAT.md), then: node rank.mjs check ${target}`);
}

if (cmd === 'fonts') await fonts();
else if (cmd === 'new') create();
else if (['check', 'stills', 'render', 'audio'].includes(cmd)) {
  const e = read(target);
  if (cmd === 'check' || e.errors.length) report(e);
  if (e.errors.length) process.exit(1);
  if (cmd !== 'check') {
    const dir = path.resolve(typeof opt.out === 'string' ? opt.out : 'out'), work = path.join(dir, '.work', e.ep.id);
    fs.mkdirSync(work, { recursive: true });
    prepare(e, work);
    if (cmd === 'stills') await stills(e, dir, work);
    if (cmd === 'render') await render(e, dir, work);
    if (cmd === 'audio') { const srv = await serve(e.dir, work), { b, info } = await open(srv, 0.25); await b.close(); srv.close(); await audio(e, info, path.join(dir, `${e.ep.id}.wav`), work); say(path.join(dir, `${e.ep.id}.wav`)); }
  }
  process.exit();
} else say(fs.readFileSync(import.meta.filename, 'utf8').split('\n').slice(1, 14).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
