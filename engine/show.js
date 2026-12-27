// The running order: hook -> title and rules -> cards -> gates at 20 / 10 / 5 / 3 -> a short film for each of
// the last three -> full list -> sources -> question. Built from the episode file; nothing is timed by hand.
import * as card from './card.js';
import { TEXT, wrapW, wrapC, W, H, V, BT, cl, lerp, ss, out, rnd, pulse, al, mixHex, TIER, C1, tierOf, PAPER, GOLD, RED } from './util.js';
import { Film, subtitle, credit, slam, title } from './film.js';

const WORDS = {
  en: { ten: 'THE HEAVYWEIGHTS', five: 'FINAL FIVE', three: 'THE LAST THREE', end: 'WHO DID WE GET WRONG?', next: 'Tell us in the comments.', legal: '', sources: 'SOURCES', sourcesNote: '', hidden: '? ? ?', ring: 'RANK ANYTHING' },
  cjk: { ten: '强者登场', five: '最后五席', three: '封榜三席', end: '谁排错了？', next: '评论区见', legal: '', sources: '资料来源', sourcesNote: '', hidden: '？？？', ring: '万物皆可排行' },
};
const FX = () => ({ sh: [0, 0], zb: 0, ca: 0.0015, flash: 0, rot: 0, zoom: 1, bloom: 0.6, rays: 0, inv: 0, glit: 0, vig: 0.35, grain: 0.085, fcol: [1, 0.98, 0.94], zc: [0.5, 0.5], fadeb: 1, lb: 1 });
const bars = (sec, min = 0) => Math.max(min, Math.ceil(sec / BT / 4) * 4);

/** Default length of a card in beats, by rank. Any of these can be set in `episode.beats`. */
export const cardBeats = (ep, r) => {
  const b = { card: 16, top10: 24, top5: 28, top3: 36, first: 44, ...(ep.beats || {}) };
  return r === 1 ? b.first : r <= 3 ? b.top3 : r <= 5 ? b.top5 : r <= 10 ? b.top10 : b.card;
};

export async function plan(X, ep) {
  const { gpu, hex } = X, EN = !TEXT.cjk, tx = { ...WORDS[EN ? 'en' : 'cjk'], ...(ep.text || {}) }, VO = ep.voice || {};
  const people = ep.entries.map((p) => ({ alias: '', side: '', tags: [], ...p, axes: ep.axes.map((a) => a.name) })), N = people.length, by = (r) => people.find((p) => p.rank === r);
  const scenes = [], cues = [], marks = [], voice = [], wrap = EN ? wrapW : wrapC;
  if (V) card.layout();
  let b = 0;

  // ---- pictures into the GPU
  const load = async (u) => { if (gpu.img.has(u)) return; const q = await X.bmp(u); gpu.image(u, q); q.close(); };
  for (const p of people) {
    for (const m of p.images) {
      if (m.paint) { m.url = `paint:${m.paint}`; await X.scenes.portrait(X, m.paint, m.url, p); } else await load(m.url);
      const x = gpu.image(m.url), [fx, fy, fh] = m.face || [0.5, 0.36, 0.34];
      Object.assign(m, { w: x.w, h: x.h, fx, fy, fh, line: m.style === 'line', key: m.style === 'white' });
    }
  }
  const shotLists = [ep.open?.shots, ep.ten?.shots, ep.three?.shots, ...Object.values(ep.shorts || {}).map((s) => s.shots)].filter(Boolean);
  for (const s of shotLists.flat()) if (s.image) await load(s.image);

  const film = new Film(X, ep.frames || '');
  const add = (type, beats, draw, o = {}) => {
    const t0 = b * BT;
    scenes.push({ type, t0, t1: t0 + beats * BT, draw, prep: o.prep });
    marks.push({ t: t0, type, beats, ...o.mark });
    (o.cues || []).forEach(([t, name, gain = 1, k = 0]) => cues.push({ t: t0 + t, name, gain, k }));
    b += beats;
    return t0;
  };
  const begin = () => { X.T.clear(); X.G.clear(); };
  const finish = (t, fx, amb = 0, acol = [0.9, 0.8, 0.6], bursts = []) => {
    gpu.canvas(gpu.txG, X.G.cv);
    gpu.pass('tex', gpu.scene, { A: gpu.txG, k: 1.7, a: 1 }, 'add');
    if (amb || bursts.length) gpu.particles(t, bursts, amb, acol);
    gpu.canvas(gpu.txT, X.T.cv);
    gpu.post({ t, ...fx });
  };
  const bg = (t, c1, c2, e, seed) => {
    gpu.clear(gpu.scene);
    gpu.pass('bg', gpu.half, { col: hex(c1), col2: hex(c2), t: t + seed * 9, energy: e, seed });
    gpu.pass('quad', gpu.scene, { A: gpu.half.t, k: 1, a: 1 });
  };
  const backdrop = (shots, t, fx, ...o) => (shots ? film.draw(shots, t, fx) : bg(t, ...o));
  const strip = (p, x, w, skew, t, o = {}) => {
    const m = p.images[Math.min(p.cover ?? o.i ?? 1, p.images.length - 1)], y = o.y || 430;
    let fh = o.fh || 300;
    if (V) { const r0 = o.row?.[0] ?? 0, r1 = o.row?.[1] ?? H; fh = Math.max(fh, Math.min(fh * 1.55, m.fh * Math.max((y - r0) / m.fy, (r1 - y) / (1 - m.fy)))); }
    const s = (m.fh * m.h) / fh;
    gpu.pass('strip', gpu.scene, { A: gpu.image(m.url), r: [s / m.w, s / m.h, m.fx - (x * s) / m.w, m.fy - (y * s) / m.h], bx: [x, w, skew], row: o.row || [0, 0, 0], lum: o.lum ?? 1, col: hex(o.col || '#ffc24a'), key: m.key ? 1 : 0, line: m.line ? 1 : 0, cut: 1 }, 'over');
  };
  const big = (P, s, x, y, k, r, px, col, outline) => P.at(x, y, k, r, (c) => {
    P.font(px, 'Display');
    c.textAlign = 'center';
    if (outline) { c.lineJoin = 'round'; c.lineWidth = outline; c.strokeStyle = '#06080cdd'; c.strokeText(s, 0, px * 0.35); }
    P.txt(s, 0, px * 0.35, col, 'center');
  });
  /** Give every line a length: the recording if there is one, a reading time if not. Queues the voice. */
  const lines = (list, prefix, t0) => (list || []).map((v, i) => {
    const key = `${prefix}-${i + 1}`;
    if (VO[key]) voice.push({ key, t: t0 + v.at });
    return { ...v, for: VO[key] || v.for || 0.7 + [...(v.text || '')].length * (EN ? 0.045 : 0.16) };
  });
  const leave = (fx, t, beats, d = 0.4) => { const q = ss((t - (beats * BT - d)) / d); fx.zoom += 0.3 * q * q; fx.zb += 0.25 * q; fx.fadeb = 1 - 0.8 * q; };

  // ------------------------------------------------------------------------------------- opening
  {
    const B = 20, shots = ep.open?.shots, hook = lines(ep.open?.lines, 'open', 0), faces = people.filter((p) => p.rank !== 1).slice(0, 7), T0 = 1.1, T1 = 4.75, step = (T1 - T0) / 7;
    const cuts = Array.from({ length: 7 }, (_, i) => T0 + i * step);
    add('open', B, (t) => {
      const fx = FX();
      if (shots) film.draw(shots, t, fx);
      else if (t < T0 || t >= T1) bg(t, '#ff5a26', '#ffc24a', t < T0 ? 0.5 * t : 0.3, 0.7);
      else { const i = Math.min(6, Math.floor((t - T0) / step)), p = faces[i % faces.length]; gpu.clear(gpu.scene); strip(p, W / 2, W + 200, 0, t, { i: i % p.images.length, fh: (V ? 560 : 400) + 60 * (t - cuts[i]), y: V ? 820 : 470, lum: 0.75, col: C1[TIER[Math.min(5, i)]] }); }
      begin();
      const { T, G } = X, c = T.c;
      if (t < T1) for (const k of [0, ...cuts]) if (t >= k) { const e = Math.exp(-(t - k) * 13); fx.zb += 0.1 * e; fx.flash += 0.22 * e; fx.ca += 0.006 * e; fx.sh[0] += 0.008 * e * Math.sin(t * 90); }
      if (t < 8.7) subtitle(X, t, hook);
      if (t >= T0 && t < T1) { // the grades count up
        const i = Math.min(6, Math.floor((t - T0) / step)), L = TIER[Math.min(5, i)], d = t - cuts[i], k = lerp(1.7, 1, out(d / 0.12)), px = [...L].length > 3 ? 1100 / [...L].length : 420;
        big(T, L, W / 2, H / 2, k, 0, px, '#fff6e6');
        big(G, L, W / 2, H / 2, k, 0, px, al(C1[L], 0.8));
        fx.zb += 0.06 * Math.exp(-d * 14);
      }
      if (t >= T1) {
        const d = t - T1, o = ss((d - 3.9) / 0.5), s = lerp(2.4, 1, out(d / 0.22)) * (1 + 0.012 * d), px = EN ? 210 : 190;
        fx.lb = 1 - out(d / 0.6);
        fx.flash += 1.1 * Math.exp(-d * 11);
        fx.zb += 0.18 * Math.exp(-d * 7);
        fx.rays += 0.9 * Math.exp(-d * 1.1);
        const row = (P, i, col, y, shadow) => P.at(W / 2, H / 2 - 60, s, 0, (k) => { if (shadow) { k.shadowColor = '#000'; k.shadowBlur = 40; } P.fit(ep.title[i] || '', px, 'Name', V ? 960 : 1640); P.txt(ep.title[i] || '', 0, y, col, 'center'); });
        c.save();
        c.globalAlpha = 1 - o;
        row(T, 0, '#fff3dc', V ? 60 : 30, true);
        row(T, 1, '#ff3a2a', V ? 236 : 262, true);
        G.c.save(); G.c.globalAlpha = (1 - o) * (0.2 + 0.8 * Math.exp(-d * 2)); row(G, 1, '#ff2a1a', V ? 236 : 262); G.c.restore();
        const e = out((d - 0.5) / 0.4);
        c.globalAlpha = e * (1 - o);
        T.font(52, 'Display');
        const w = T.w(ep.badge) + 60;
        T.rect(W / 2 - w / 2, H / 2 + 250, w * e, 76, '#fff3dc');
        T.txt(ep.badge, W / 2, H / 2 + 308, '#0a0c10', 'center');
        c.restore();
        if (o > 0) { // the rules: what counts, six axes, seven grades
          const q = d - 4;
          c.save();
          c.globalAlpha = o;
          const [r0 = '', r1 = ''] = ep.rules || [];
          if (V) { T.font(62, 'Name'); wrap(T, r0, W - 160).forEach((l, i, a) => T.txt(l, 80, 300 + (i - a.length + 1) * 70, '#fff3dc')); T.font(40, 'Body'); wrap(T, r1, W - 160).forEach((l, i) => T.txt(l, 80, 372 + i * 54, GOLD)); }
          else { T.fit(r0, 62, 'Name', 1680); T.txt(r0, 120, 170, '#fff3dc'); T.fit(r1, 40, 'Body', 1680); T.txt(r1, 122, 232, GOLD); }
          ep.axes.forEach((m, i) => {
            const x = V ? 82 : 122 + (i % 2) * 860, y = V ? 520 + i * 152 : 330 + Math.floor(i / 2) * 150;
            c.globalAlpha = o * out((q - 0.25 - i * 0.12) / 0.35);
            T.rect(x, y, 5, 96, C1[TIER[Math.min(6, i + 1)]]);
            T.font(V ? 58 : 52, 'Name').txt(m.name, x + 30, y + 46, '#fff6e6');
            T.fit(m.rule, EN ? 39 : V ? 43 : 33, 'Body', V ? 900 : 790); T.txt(m.rule, x + 32, y + (V ? 103 : 94), '#c9d5dd');
          });
          TIER.forEach((k, i) => {
            const e2 = out((q - 1.1 - i * 0.13) / 0.3), x = V ? 112 + i * 143 : 190 + i * 256, ty = V ? 1530 : 890, z = V ? 0.68 : 1;
            if (e2 <= 0) return;
            c.globalAlpha = o * e2;
            T.at(x, ty, z * lerp(2, 1, e2), 0, () => { T.fit(k, 98, 'Display', 170); T.txt(k, 0, 34, C1[k], 'center'); });
            G.at(x, ty, z, 0, () => { G.c.globalAlpha = e2 * (0.2 + 0.8 * pulse(q - 1.1 - i * 0.13, 0.5)); G.fit(k, 98, 'Display', 170); G.txt(k, 0, 34, C1[k], 'center'); });
            if (i < 6 && !V) { c.globalAlpha = o * e2 * 0.5; T.line([[x + 96, 890], [x + 160, 890]], '#fff', 2); }
          });
          c.restore();
        }
        fx.fadeb = 1 - ss((t - (B * BT - 0.35)) / 0.35);
      }
      finish(t, fx, t > T1 ? 500 : 120, [1, 0.75, 0.45], t > T1 ? [{ x: W / 2, y: H / 2, t: T1, p: 2, c: [1, 0.45, 0.2], r: 200 }] : []);
    }, {
      prep: shots && ((t) => film.prep(shots, t)),
      cues: [[0, 'thunder', 1], ...cuts.map((k, i) => [k, i < 4 ? 'hit2' : 'hit3', 0.7 + 0.04 * i, i]), [T1 - 2.1, 'riser', 0.9], [T1, 'plusboom', 1], [T1, 'thunder', 0.7], [8.75, 'open', 0.8], ...ep.axes.map((_, i) => [9 + i * 0.12, 'lock', 0.7, i]), ...TIER.map((_, i) => [9.85 + i * 0.13, 'tick', 0.9, i * 2])],
    });
  }

  // ------------------------------------------------------------------------------------- cards
  const doCard = (r) => {
    const p = by(r), style = r % 4, say = VO['c' + r], at = r <= 3 ? 2.2 : r <= 10 ? 1.5 : 1.05;
    p.beats = Math.max(p.beats || cardBeats(ep, r), say ? bars(at + say + 0.5) : 0);
    if (say) voice.push({ key: 'c' + r, t: b * BT + at });
    add('card', p.beats, (t) => card.drawCard(X, p, t, style, tx.ring), { mark: { rank: r, name: p.name, grade: tierOf(p.total), hits: card.ladder(p).hits }, cues: card.cues(p, style) });
  };
  // "TOP 20", "TOP 30": ten faces fan out behind the number
  const gate = (r) => add('gate', 4, (t) => {
    const c1 = C1[TIER[2]], fx = FX(), e = out(t / 0.25), q = ss((t - 1.9) / 0.6);
    bg(t, '#ff7a2e', '#ffc24a', 0.35, 0.7);
    begin();
    Object.assign(fx, { lb: 0, zb: 0.2 * Math.exp(-t * 8) + 0.25 * q, flash: 0.4 * Math.exp(-t * 12), zoom: 1 + 0.25 * q * q, fadeb: 1 - q * 0.7, vig: 0.7 });
    people.filter((p) => p.rank <= r && p.rank > r - 10).forEach((p, i) => (V
      ? strip(p, 108 + (i % 5) * 216, 206 * out((t - 0.08 * i) / 0.3), -0.06, t, { fh: 270, y: i < 5 ? 420 : 1420, row: i < 5 ? [0, 954, 480] : [966, H, 1440], lum: 0.62, col: c1 })
      : strip(p, 96 + i * 192, 182 * out((t - 0.08 * i) / 0.3), -0.12, t, { fh: 250, y: 540, lum: 0.62, col: c1 })));
    big(X.T, 'TOP ' + r, W / 2, H / 2, lerp(2.6, 1, e), 0, 330, '#fff5e2', 26);
    big(X.G, 'TOP ' + r, W / 2, H / 2, lerp(2.6, 1, e), 0, 330, al(c1, 0.6));
    finish(t, fx, 400, [1, 0.7, 0.35], [{ x: W / 2, y: H / 2, t: 0, p: 1.6, c: [1, 0.5, 0.15], r: 200 }]);
  }, { cues: [[0, 'slam0', 1], [0.1, 'glass', 0.6], [1.9, 'whip', 0.8]] });

  for (let r = N; r > 10; r--) { doCard(r); if (r > 11 && (r - 1) % 10 === 0) gate(r - 1); }

  // top ten: lightning lights the faces one by one, then the drop
  if (N > 10) {
    const B = 14, shots = ep.ten?.shots, drop = 10 * BT;
    add('ten', B, (t) => {
      const fx = FX(), { T, G } = X, c = T.c, w = W / 10;
      backdrop(shots, t, fx, '#5a86c8', '#a8c8ff', t > drop ? 0.5 : 0.08, 0.41);
      begin();
      for (let i = 0; i < 10; i++) {
        const d = t - (1 + i * 0.8) * BT;
        if (d < 0) continue;
        const fl = pulse(d, 0.35), fly = t > B * BT - 0.55 ? ((t - (B * BT - 0.55)) / 0.55) ** 2 : 0;
        const low = i >= 5, sy = (low ? 1 : -1) * fly * 900, at = V
          ? [108 + (i % 5) * 216, 206 * out(d / 0.12), -0.06, t, { fh: 270, y: (low ? 1400 : 440) + sy, row: [(low ? 966 : 0) + sy, (low ? H : 954) + sy, (low ? 1440 : 480) + sy] }]
          : [w * (i + 0.5) + (i - 4.5) * fly * 260, (w - 10) * out(d / 0.12), -0.16, t, { fh: 260, y: lerp(500, 470, cl(d / 6)) }];
        strip(by(10 - i), ...at.slice(0, 4), { ...at[4], lum: 0.12 + 1.1 * fl + 0.4 * cl(d * 2) + (t > drop ? 0.55 + 0.5 * Math.exp(-(t - drop) * 3) : 0), col: t > drop ? '#ffcf8a' : '#a8c8ff' });
        fx.flash += 0.05 * fl;
        fx.sh[0] += 0.004 * fl * Math.sin(t * 80);
        if (d < 0.12) fx.zb += 0.04;
      }
      if (t > drop - 1.2 && t < drop) { fx.vig = 0.35 + (t - drop + 1.2) * 0.9; fx.ca += 0.004; }
      if (t > drop) {
        const d = t - drop, s = lerp(4, 1, out(d / 0.2)) * (1 + 0.02 * d);
        fx.flash += 1.2 * Math.exp(-d * 12); fx.zb += 0.25 * Math.exp(-d * 6); fx.rays += 1.2 * Math.exp(-d); fx.sh[0] += 0.012 * Math.exp(-d * 6) * Math.sin(d * 90); fx.glit = 0.6 * Math.exp(-d * 7);
        if (V) {
          c.save(); c.translate(W / 2, H / 2); c.rotate(-0.06); T.rect(-1100, -265, 2200, 530 * out(d / 0.18), '#07090ee6'); T.rect(-1100, -265, 2200, 5, '#fff3dc'); T.rect(-1100, 261, 2200, 5, '#fff3dc'); c.restore();
          T.at(W / 2, H / 2, s, -0.06, () => { T.font(290, 'Display').txt('TOP 10', 0, 30, '#fff6e6', 'center'); T.fit(tx.ten, 170, 'Name', 920); T.txt(tx.ten, 0, 205, '#ff4a2c', 'center'); });
          G.at(W / 2, H / 2, s, -0.06, () => G.font(290, 'Display').txt('TOP 10', 0, 30, '#ff5a26aa', 'center'));
        } else {
        c.save(); c.translate(W / 2, H * 0.76); c.rotate(-0.06); T.rect(-1100, -150, 2200, 300 * out(d / 0.18), '#07090ee6'); T.rect(-1100, -150, 2200, 5, '#fff3dc'); T.rect(-1100, 146, 2200, 5, '#fff3dc'); c.restore();
        T.at(W / 2 - 380, H * 0.76 + 22, s, -0.06, () => { T.font(270, 'Display'); T.txt('TOP 10', 0, 100, '#fff6e6', 'center'); });
        T.at(W / 2 + 500, H * 0.76 - 36, s, -0.06, () => { T.fit(tx.ten, 140, 'Name', 700); T.txt(tx.ten, 0, 58, '#ff4a2c', 'center'); });
        G.at(W / 2 - 380, H * 0.76 + 22, s, -0.06, () => { G.font(270, 'Display'); G.txt('TOP 10', 0, 100, '#ff5a26aa', 'center'); });
        }
      }
      leave(fx, t, B);
      fx.lb = t > drop ? 0 : 1;
      finish(t, fx, 300, [0.7, 0.8, 1], t > drop ? [{ x: W / 2, y: H / 2, t: drop, p: 2.4, c: [1, 0.4, 0.15], r: 260 }] : []);
    }, {
      prep: shots && ((t) => film.prep(shots, t)),
      cues: [[0, 'boomlow', 1], [0, 'wind', 0.6], ...Array.from({ length: 10 }, (_, i) => [(1 + i * 0.8) * BT, 'thunder', 0.5 + 0.04 * i, i]), ...Array.from({ length: 10 }, (_, i) => [(1 + i * 0.8) * BT, 'drumhit', 0.7]), [drop - 2.1, 'riser', 1], [drop, 'plusboom', 1], [drop, 'glass', 0.9], [B * BT - 0.42, 'whip', 0.8]],
    });
  }
  for (let r = Math.min(N, 10); r > 5; r--) doCard(r);

  // top five: one cut of the blade; two faces are shown, three stay hidden
  if (N > 5) {
    const B = 10, cut = 2 * BT, st = 1.45 * BT;
    add('five', B, (t) => {
      const fx = FX(), { T, G } = X, c = T.c, d = t - cut;
      gpu.clear(gpu.scene, [0.002, 0.003, 0.006, 1]);
      begin();
      fx.lb = 0;
      if (d < 0) { const e = cl(t / (cut - 0.1)) ** 3; G.line([[-100, H * (V ? 0.61 : 0.78)], [lerp(-100, W + 100, e), lerp(H * (V ? 0.61 : 0.78), H * (V ? 0.35 : 0.22), e)]], '#fff', 3); }
      else {
        const o = out(d / 0.25), ix = Math.min(4, Math.floor(d / st)), dd = d - ix * st, r = 5 - ix, p = by(r), hid = ix > 1;
        fx.flash += 1.1 * Math.exp(-d * 15); fx.zb += 0.12 * Math.exp(-d * 8); fx.sh[0] += 0.012 * Math.exp(-d * 7) * Math.sin(d * 85);
        gpu.pass('slash', gpu.scene, { t, open: o, col: [0.62, 0.012, 0.012] });
        strip(p, W * (V ? 0.5 : 0.7) + (ix ? 900 * (1 - out(dd / 0.16)) : 0), (V ? 900 : 760) * o, V ? -0.2 : -0.55, t, { row: V ? [0, 1240, 620] : undefined, fh: V ? (hid ? 520 : 560) : hid ? 430 : 470, y: V ? 600 : 470, lum: (hid ? 0.1 + 0.55 * pulse(dd, 0.4) : 1.05) * cl(d * 4), col: hid ? '#ff2a14' : '#ff3a1e', i: p.images.length - 1 });
        if (ix) { fx.zb += 0.14 * Math.exp(-dd * 10); fx.flash += 0.25 * Math.exp(-dd * 16); fx.sh[0] += 0.008 * Math.exp(-dd * 9) * Math.sin(dd * 85); }
        T.at(V ? W / 2 : W * 0.7 + 40, V ? 1180 : H - 92, lerp(1.6, 1, out(dd / 0.16)), 0, () => {
          const nm = hid ? tx.hidden : EN ? p.name.toUpperCase() : p.name, rk = 'NO.' + r;
          T.font(64, 'Display'); const w1 = T.w(rk);
          T.font(60, 'Name'); const tw = w1 + T.w(nm) + 90;
          T.rect(-tw / 2, -62, tw, 96, '#080a0eee');
          T.rect(-tw / 2, -62, 7, 96, '#ff4a2c');
          T.font(64, 'Display').txt(rk, -tw / 2 + 32, 12, '#ff6a48');
          T.font(60, 'Name').txt(nm, -tw / 2 + 56 + w1, 10, '#fff6e6');
        });
        const s = lerp(3, 1, out((d - 0.05) / 0.2));
        big(T, 'TOP 5', V ? W / 2 : 560, V ? 1420 : H / 2 - 30, s * (V ? 1.15 : 1), -0.1, 300, '#fff6e6', 22);
        T.at(V ? W / 2 + 20 : 600, V ? 1690 : H / 2 + 190, s * (V ? 1.15 : 1), -0.1, () => { T.fit(tx.five, 66, 'Name', 500); const w = T.w(tx.five) + 70; T.rect(-w / 2, -62, w, 96, '#080a0e'); T.txt(tx.five, 0, 10, '#fff1dc', 'center'); });
        for (let i = 0; i < 26; i++) { const y = rnd(i) * H, x = ((rnd(i * 3) + d * (1.5 + rnd(i * 5) * 3)) % 1.4) * W - 200, l = 160 + 300 * rnd(i); G.line([[x, y], [x + l, y - l * 0.31]], '#ffffff40', 1 + 2 * rnd(i * 7)); }
        fx.zoom = 1 + 0.03 * d;
      }
      leave(fx, t, B);
      fx.vig = 0.4;
      finish(t, fx, 160, [1, 0.6, 0.5], d > 0 ? [{ x: W / 2, y: H / 2, t: cut, p: 2.2, c: [1, 0.3, 0.15], r: 80 }] : []);
    }, { cues: [[0, 'suck', 0.8], [cut - 0.12, 'sword', 1], [cut, 'exboom', 1], [cut + 0.05, 'glass', 0.8], ...[1, 2, 3, 4].flatMap((i) => [[cut + i * st, 'swap', 1, i % 4], [cut + i * st, i > 1 ? 'drumbig' : 'slam1', 0.9]]), [B * BT - 0.42, 'whip', 0.8]] });
  }
  for (let r = Math.min(N, 5); r > 3; r--) doCard(r);

  // top three: three silhouettes
  if (N > 3) {
    const B = 12, shots = ep.three?.shots, drop = 8 * BT;
    add('three', B, (t) => {
      const fx = FX();
      backdrop(shots, t, fx, '#3a6ab0', '#ffc24a', 0.06, 0.13);
      begin();
      [3, 1, 2].forEach((r, i) => {
        const d = t - [1, 5, 3][i] * BT;
        if (d < 0) return;
        const p = by(r);
        strip(p, W * (V ? [0.17, 0.5, 0.83] : [0.2, 0.5, 0.8])[i], (V ? (i === 1 ? 400 : 330) : i === 1 ? 620 : 520) * out(d / 0.4), i === 1 ? 0 : (i ? 0.14 : -0.14) * (V ? 0.3 : 1), t, { fh: V ? (i === 1 ? 330 : 280) : i === 1 ? 300 : 250, y: V ? (i === 1 ? 760 : 820) : i === 1 ? 430 : 470, lum: 0.03 + 0.75 * pulse(d, 0.7) + (t > drop ? 0.95 * Math.exp(-(t - drop) * 0.9) + 0.18 : 0.17 * Math.min(1, d)), col: ['#7cc7ff', '#ffc24a', '#ff7a2e'][i], i: p.images.length - 1 });
        fx.sh[0] += 0.006 * pulse(d, 0.3) * Math.sin(t * 80);
        fx.flash += 0.06 * pulse(d, 0.3);
      });
      if (t > drop) {
        const d = t - drop, h = slam(X, t, { at: drop, for: B * BT - drop, text: tx.three, size: EN ? 168 : 260, from: 2.8, glow: '#ff4a20', fadeOut: 0.35 });
        fx.flash += h * 1.1; fx.zb += h * 0.2; fx.rays += 1.1 * Math.exp(-d); fx.sh[0] += 0.014 * h * Math.sin(d * 90);
      }
      fx.fadeb = 1 - ss((t - (B * BT - 0.6)) / 0.6);
      finish(t, fx, 220, [0.7, 0.8, 1], t > drop ? [{ x: W / 2, y: H / 2, t: drop, p: 2.4, c: [1, 0.5, 0.2], r: 200 }] : []);
    }, { prep: shots && ((t) => film.prep(shots, t)), cues: [[0, 'boomlow', 1], [BT, 'drumbig', 1], [3 * BT, 'drumbig', 1], [5 * BT, 'drumbig', 1], [drop - 2.1, 'riser', 0.9], [drop, 'plusboom', 1], [drop, 'choirhit', 0.9]] });
  }

  // a short film before each of the last three cards
  for (let r = Math.min(3, N); r > 0; r--) {
    const s = ep.shorts?.[r];
    if (s) {
      const t0 = b * BT, spoken = lines(s.lines, 's' + r, t0), L = s.beats * BT, hits = s.slams || [];
      add('short', s.beats, (t) => {
        const fx = FX();
        begin(); // scenes may draw text and glow of their own
        film.draw(s.shots, t, fx);
        for (const w of hits) { const h = slam(X, t, w); fx.flash += h * 0.8; fx.zb += h * 0.16; fx.sh[0] += 0.012 * h * Math.sin(t * 90); }
        if (s.title) { title(X, t, s.title); const d = t - s.title.at; if (d > 0) { fx.flash += 0.4 * Math.exp(-d * 9); fx.rays += 0.5 * Math.exp(-d * 0.6); } }
        subtitle(X, t, spoken);
        credit(X, t, s.credits || []);
        const q = ss((t - (L - 0.45)) / 0.45);
        fx.zb += 0.3 * q * q; fx.zoom += 0.35 * q * q; fx.flash += q * q * 0.6;
        finish(t, fx, s.dust ?? 140, [0.8, 0.8, 0.85]);
      }, { prep: (t) => film.prep(s.shots, t), mark: { rank: r, score: s.score }, cues: [...(s.cues || []), ...hits.map((w) => [w.at, 'exboom', 0.7]), ...(s.title ? [[s.title.at, 'bell', 0.9], [s.title.at, 'boomlow', 0.7]] : [])] });
    }
    doCard(r);
  }

  // ------------------------------------------------------------------------------------- full list
  {
    const B = 20, cols = V ? (N <= 12 ? 2 : 3) : N <= 12 ? 4 : N <= 30 ? 6 : 8, rows = Math.ceil(N / cols), LH = V ? 1530 : 880, cw = (W - (V ? 80 : 108)) / cols, rh = Math.min(210, LH / rows), top = (V ? 225 : 150) + (LH - rows * rh) / 2;
    add('list', B, (t) => {
      const fx = FX(), { T } = X, c = T.c;
      bg(t, '#ffb13a', '#4fd8ff', 0.22, 0.31);
      begin();
      Object.assign(fx, { lb: 0, vig: 0.6, grain: 0.045, flash: 0.5 * Math.exp(-t * 9), fadeb: 1 - ss((t - (B * BT - 0.4)) / 0.4) });
      c.globalAlpha = out(t / 0.4);
      T.fit(ep.title.join(' '), 74, 'Name', V ? 960 : 1500); T.txt(ep.title.join(' '), W / 2, V ? 165 : 104, '#fff3dc', 'center');
      people.forEach((p) => {
        const i = p.rank - 1, x = (V ? 42 : 54) + (i % cols) * cw, y = top + Math.floor(i / cols) * rh, e = out((t - 0.35 - (N - p.rank) * 0.05) / 0.3), h = rh - 14, w = cw - 14, k = C1[tierOf(p.total)], nm = p.short || p.name;
        if (e <= 0) return;
        c.globalAlpha = e;
        T.rect(x, y + (1 - e) * 30, w, h, '#080d14c8');
        T.rect(x, y, 5, h, k);
        T.font(50, 'Display').txt(p.rank, x + 22, y + 64, mixHex(k, '#ffffff', 0.3));
        T.fit(EN ? nm.toUpperCase() : nm, 40, 'Name', w - 100); T.txt(EN ? nm.toUpperCase() : nm, x + 88, y + 58, '#fff6e6');
        T.font(48, 'Display').txt(tierOf(p.total), x + 22, y + h - 22, k);
        T.font(36, 'Display').txt(p.total.toFixed(1), x + w - 14, y + h - 24, '#dfe8ee', 'right');
      });
      c.globalAlpha = 1;
      finish(t, fx, 420, [1, 0.75, 0.4]);
    }, { cues: [[0, 'slam0', 0.8], ...people.map((_, i) => [0.35 + i * 0.05, 'tick', 0.35, i % 7])] });
  }

  // ------------------------------------------------------------------------------------- sources
  if (ep.sources?.length) {
    const src = ep.sources, B = bars(8 + src.length * 0.36, 16), D = B * BT, rh = V ? 92 : 66, rows = V ? src.length : Math.ceil(src.length / 2), over = Math.max(0, rows * rh - (V ? 1360 : 766));
    add('sources', B, (t) => {
      const fx = FX(), { T } = X, c = T.c;
      bg(t, '#8a6a3a', '#33506a', 0.08, 0.83);
      begin();
      Object.assign(fx, { lb: 0, vig: 0.7, grain: 0.05, ca: 0.0006, fadeb: 1 - ss((t - (D - 0.5)) / 0.5) });
      c.globalAlpha = out(t / 0.6);
      if (V) { T.font(92, 'Name').txt(tx.sources, 60, 196, '#fff3dc'); T.font(35, 'Body'); wrap(T, tx.sourcesNote, W - 120).forEach((l, i) => T.txt(l, 62, 256 + i * 44, '#c9b88f')); T.rect(60, 366, W - 120, 2, '#c9b88f80'); }
      else { T.font(92, 'Name').txt(tx.sources, 96, 146, '#fff3dc'); T.fit(tx.sourcesNote, 35, 'Body', 1720); T.txt(tx.sourcesNote, 98, 206, '#c9b88f'); T.rect(96, 232, W - 192, 2, '#c9b88f80'); }
      const sc = over * ss((t - 3.2) / (D - 6));
      c.save();
      const y0 = V ? 372 : 240;
      c.beginPath(); c.rect(0, y0, W, H - y0); c.clip();
      src.forEach((s, i) => {
        if (V) {
          const y = 430 + i * rh - sc;
          if (y < 330 || y > H + 60) return;
          c.globalAlpha = out((t - 0.4 - i * 0.06) / 0.4) * ss((y - 372) / 40) * ss((H + 10 - y) / 60);
          T.fit(s.title, 38, 'Strong', W - 120); T.txt(s.title, 60, y, '#f6ecd8');
          const more = [s.who, s.where].filter(Boolean).join(' / ');
          T.fit(more, 29, 'Body', W - 120); T.txt(more, 60, y + 36, '#a9b6bf');
          return;
        }
        const ry = Math.floor(i / 2), x = 98 + (i % 2) * 880, y = 296 + ry * rh - sc;
        if (y < 200 || y > H + 60) return;
        c.globalAlpha = out((t - 0.4 - ry * 0.06) / 0.4) * ss((y - 240) / 40) * ss((H + 10 - y) / 50);
        const a = T.fit(s.title, EN ? 38 : 33, 'Strong', 620);
        T.txt(s.title, x, y, '#f6ecd8');
        const more = [s.who, s.where].filter(Boolean).join(' / ');
        T.fit(more, EN ? 31 : 26, 'Body', 816 - a);
        T.txt(more, x + a + 22, y, '#a9b6bf');
      });
      c.restore();
      c.globalAlpha = 1;
      finish(t, fx, 160, [1, 0.8, 0.5]);
    }, { cues: [[0, 'page', 1], [0.1, 'bell', 0.5]] });
  }

  // ------------------------------------------------------------------------------------- the question
  {
    const B = 12;
    if (VO.end) voice.push({ key: 'end', t: b * BT + 0.4 });
    add('end', B, (t) => {
      const fx = FX(), { T } = X, c = T.c;
      bg(t, '#ff7a2e', '#4fd8ff', 0.3, 0.52);
      begin();
      Object.assign(fx, { lb: 0, vig: 0.7, flash: 0.4 * Math.exp(-t * 9), fadeb: 1 - ss((t - (B * BT - 1.4)) / 1.3) });
      fx.zb += 0.12 * slam(X, t, { at: 0.1, for: 9, text: tx.end, size: EN ? 118 : 150, y: H / 2 - 60, from: 1.5, glow: '#ff5a26', fadeOut: 0.4 });
      c.globalAlpha = ss((t - 1.3) / 0.5);
      T.font(44, 'Strong'); T.sp(tx.next, W / 2, H / 2 + 150, GOLD, 3, 'center');
      T.font(32, 'Body'); wrap(T, tx.legal, V ? 900 : 1700).forEach((l, i) => T.txt(l, W / 2, H / 2 + 226 + i * 44, '#9fb0bd', 'center'));
      c.globalAlpha = 1;
      finish(t, fx, 500, [1, 0.75, 0.4]);
    }, { cues: [[0.1, 'plusboom', 0.7], [0.1, 'bell', 0.8]] });
  }

  cues.sort((a, z) => a.t - z.t);
  const find = (t) => scenes.find((s) => t < s.t1 - 1e-6) || scenes[scenes.length - 1];
  return {
    dur: b * BT, cues, marks, voice,
    prep: async (t) => { const s = find(t); if (s.prep) await s.prep(t - s.t0); },
    draw: (t) => { const s = find(t); s.draw(t - s.t0); },
  };
}
