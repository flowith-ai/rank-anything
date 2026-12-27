// Solid lettering: every glyph is a piece of cast metal hanging in space, lit by one lamp, thrown at the screen.
// Also a flat board (a framed picture) that can turn in the same space.
import { W, H, TEXT, cl, ss, rnd } from './util.js';

export const GOLD_METAL = { b: [0.98, 0.64, 0.17], r: 0.24, w: 0.8, e: 0.055 }; // base colour, roughness, warmth, own glow
const PX = 360, PAD = 70, F0 = 1700; // raster size of a glyph, margin around it, distance of the eye

const PASS = {
  glyph: `uniform sampler2D A;uniform vec3 C,rx,ry,rz,base,L,Lc;uniform vec2 sz,cw;uniform float s,th,rough,warm,emi,a,blur,t,seed,shd,F0;
vec2 hit(vec3 d,vec3 c){float l=dot(c,rz)/dot(d,rz);vec3 q=d*l-c;return vec2(dot(q,rx),dot(q,ry))/s;}
vec4 G(vec2 q,float lod){vec2 u=(q+cw)/sz;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0);return textureLod(A,u,lod);}
float env(vec3 r){return exp(-pow((r.y+.35)/.16,2.))+exp(-pow((r.y-.55)/.10,2.))*.35+smoothstep(.2,1.,-r.y)*.35;}
void main(){vec2 p=vec2(uv.x*1920.,(1.-uv.y)*1080.)-vec2(960.,540.);vec3 d=vec3(p,F0);vec2 q=hit(d,C);
 float sh=G(q-vec2(8.,20.),5.2).r*shd;float lod=blur;vec4 g=G(q,lod);float al=g.r;vec3 c=vec3(0);
 if(al<.98&&th>.5){for(int i=1;i<=12;i++){float k=float(i)/12.;vec4 b=G(hit(d,C+rz*th*k*s),lod);float v=b.r*(1.-al);if(v>.01){float sl=clamp(dot(normalize(L-C),normalize(rx*sign(-rz.x)+vec3(0,-.6,0))),0.,1.);c+=base*(.035+.16*sl*warm)*mix(vec3(1),vec3(1.2,.85,.55),warm)*v*(1.-.6*k);al+=v;}}}
 if(g.r>.003){vec2 e=vec2(1.6,0);float l2=max(lod,.6);float hx=G(q+e.xy,l2).g-G(q-e.xy,l2).g,hy=G(q+e.yx,l2).g-G(q-e.yx,l2).g;
  float n1=fbm(q/30.+seed*7.),n2=vn(q/5.+seed*3.);float top=smoothstep(.55,1.,g.g);
  vec3 nl=normalize(vec3(-hx*5.2+(n2-.5)*.16+(n1-.5)*.22,-hy*5.2+(vn(q/6.+9.)-.5)*.16,-1.));vec3 n=normalize(rx*nl.x+ry*nl.y+rz*nl.z);
  vec3 P=C+rx*q.x*s+ry*q.y*s;vec3 l=normalize(L-P);vec3 v=normalize(-P);float df=max(dot(n,l),0.);float at=clamp(pow(1250./length(L-P),2.1),.26,1.4);float gl=pow(max(dot(n,normalize(l+v)),0.),mix(90.,9.,rough))*mix(3.2,.75,rough);
  float en=env(reflect(-v,n))*(1.-rough*.75);float fr=pow(1.-max(dot(n,v),0.),3.);vec3 b=base*mix(.72,1.12,n2)*mix(1.,.45,smoothstep(.30,.62,n1+.12*n2)*.75);
  vec3 fc=b*(.05+.95*df*at)*Lc+b*gl*Lc*1.05*at+b*en*(.35+.65*at)*mix(vec3(.55,.75,.95),vec3(1.25,.85,.45),warm)*.62+fr*mix(vec3(.10,.15,.20),vec3(.35,.18,.06),warm)*.5;
  float gy=clamp((q.y+cw.y-70.)/(sz.y-140.),0.,1.);float gr=vn(vec2(q.x/70.+seed*9.,q.y/1.6))*.6+vn(vec2(q.x/16.,q.y/1.1+seed))*.4;
  float face=mix(mix(1.05,.36,smoothstep(0.,.50,gy)),mix(.07,.60,smoothstep(.50,1.,gy)),smoothstep(.485,.525,gy));face*=.80+.42*gr;face+=.55*exp(-pow((gy-.47)/.035,2.))+.9*exp(-pow((q.x/sz.x*1.4+gy*.5-fract(t*.42+seed*.03)*3.4+1.1)/.07,2.));
  vec3 cut=b*face*mix(vec3(1.),Lc,.55)*(.55+.55*at)+fr*vec3(.6,.12,.04);fc=mix(fc*1.05+b*vec3(1.,.35,.16)*.55*max(dot(n,normalize(vec3(.55,.75,-.25))),0.),cut,smoothstep(.93,1.,g.g)*.94);
  fc+=b*(1.-top)*smoothstep(.0,.25,g.g)*df*Lc*.55*at+base*emi*2.;c+=fc*g.r;}
 al*=a;c*=a;float S=sh*a*(1.-al);o=vec4(c,al+S*.82);}`,
  board: `uniform sampler2D A;uniform vec3 C,rx,ry,rz;uniform vec2 hs;uniform float F0,lum;
void main(){vec2 p=vec2(uv.x*1920.,(1.-uv.y)*1080.)-vec2(960.,540.);vec3 d=vec3(p,F0);float l=dot(C,rz)/dot(d,rz);vec3 w=d*l-C;vec2 u=vec2(dot(w,rx),dot(w,ry))/hs*.5+.5;if(l<0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.){o=vec4(0);return;}
 float lv=max(0.,log2(float(textureSize(A,0).x)/(2.*hs.x)*max(C.z,60.)/F0)-.35);vec4 c=textureLod(A,u,lv);vec2 eg=min(u,1.-u)*hs*2.;c.a*=smoothstep(.5,3.,min(eg.x,eg.y));vec3 x=pow(c.rgb,vec3(1.5))*1.3*lum*mix(1.15,.7,u.x*.6+u.y*.4);o=vec4(x*c.a,c.a);}`,
};
export const setup = (gpu) => { for (const k in PASS) gpu.define(k, PASS[k]); };

/** Distance to the edge inside a filled glyph, in texels (two sweeps over a small grid). */
function inside(al, w, h) {
  const dx = new Int16Array(w * h), dy = new Int16Array(w * h), D = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) dx[i] = dy[i] = al[i] < 128 ? 0 : 999;
  const go = (i, j, ox, oy) => { const k = i + ox + (j + oy) * w, x = dx[k] + Math.abs(ox), y = dy[k] + Math.abs(oy), m = i + j * w; if (x * x + y * y < dx[m] * dx[m] + dy[m] * dy[m]) { dx[m] = x; dy[m] = y; } };
  for (let j = 1; j < h - 1; j++) { for (let i = 1; i < w - 1; i++) { go(i, j, -1, 0); go(i, j, 0, -1); go(i, j, -1, -1); go(i, j, 1, -1); } for (let i = w - 2; i > 0; i--) go(i, j, 1, 0); }
  for (let j = h - 2; j > 0; j--) { for (let i = w - 2; i > 0; i--) { go(i, j, 1, 0); go(i, j, 0, 1); go(i, j, -1, 1); go(i, j, 1, 1); } for (let i = 1; i < w - 1; i++) go(i, j, -1, 0); }
  for (let i = 0; i < w * h; i++) D[i] = Math.hypot(dx[i], dy[i]);
  return D;
}
const cache = new Map();
function glyph(X, ch, font) {
  const key = `metal:${font}:${ch}`;
  if (cache.has(key)) return cache.get(key);
  const face = `${TEXT.weight[font] || ''}${PX}px ${font}`, probe = X.tmp.c;
  probe.save(); probe.font = face; const q = probe.measureText(ch); probe.restore();
  const ox = PAD + q.actualBoundingBoxLeft, oy = PAD + q.actualBoundingBoxAscent, w = Math.ceil(ox + q.actualBoundingBoxRight + PAD), h = Math.ceil(oy + q.actualBoundingBoxDescent + PAD);
  const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  c.font = face; c.fillStyle = '#fff'; c.fillText(ch, ox, oy);
  const im = c.getImageData(0, 0, w, h), p = im.data, al = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) al[i] = p[i * 4 + 3];
  const D = inside(al, w, h);
  for (let i = 0; i < w * h; i++) { const v = cl(D[i] / 13); p[i * 4] = al[i]; p[i * 4 + 1] = al[i] ? Math.round(255 * v * (1.35 - 0.35 * v)) : 0; p[i * 4 + 2] = 0; p[i * 4 + 3] = 255; }
  const g = { tex: X.gpu.image(key, new ImageData(p, w, h)), w, h, ox, oy, adv: q.width };
  cache.set(key, g);
  return g;
}
const turn = (yaw, pitch, roll) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll); return [[cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr], [-cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr], [sy * cp, -sp, cy * cp]]; };
/** Draw only the part of the frame the object covers. */
function scissored(X, name, u, corners) {
  const g = X.gpu.g, k = X.gpu.scene.w / W;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of corners) { const f = F0 / Math.max(80, p[2]), x = W / 2 + p[0] * f, y = H / 2 + p[1] * f; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 = Math.max(0, Math.floor(x0) - 4); x1 = Math.min(W, Math.ceil(x1) + 4); y0 = Math.max(0, Math.floor(y0) - 4); y1 = Math.min(H, Math.ceil(y1) + 4);
  if (x1 <= x0 || y1 <= y0) return;
  X.gpu.run(name, X.gpu.scene, u, 'over');
  g.enable(g.SCISSOR_TEST);
  g.scissor(Math.floor(x0 * k), Math.floor((H - y1) * k), Math.ceil((x1 - x0) * k) + 1, Math.ceil((y1 - y0) * k) + 1);
  g.drawArrays(g.TRIANGLES, 0, 3);
  g.disable(g.SCISSOR_TEST);
}
function put(X, g, o) {
  const s = o.px / PX, [rx, ry, rz] = turn(o.yaw, o.pitch, o.roll), cz = F0 + o.z, th = 40;
  if (cz < 220 || o.a <= 0.003) return;
  const C = [o.x - W / 2, o.y - H / 2, cz], cw = [g.ox + g.adv / 2, g.oy - PX * 0.35], pts = [];
  for (const u of [-cw[0], g.w - cw[0]]) for (const v of [-cw[1], g.h - cw[1]]) for (const k of [0, th]) pts.push([0, 1, 2].map((i) => C[i] + (rx[i] * u + ry[i] * v + rz[i] * k) * s));
  const m = o.metal;
  scissored(X, 'glyph', { A: g.tex, C, rx, ry, rz, base: m.b, L: [-520, -620, F0 - 900], Lc: [1.55, 1.18, 0.8], sz: [g.w, g.h], cw, s, th, rough: m.r, warm: m.w, emi: m.e + o.heat, a: cl(o.a), blur: o.blur, t: o.t, seed: o.seed, shd: 0.75, F0 }, pts);
}
/** A line of metal letters crashes in at `at` and stays, trembling a little. o: x, y, px, max, font, t, at, metal, k */
export function crash(X, text, o) {
  const d0 = o.t - o.at;
  if (d0 < 0) return;
  let x = 0;
  const L = [];
  for (const ch of text) { if (ch === ' ') { x += PX * 0.24; continue; } const g = glyph(X, ch, o.font); L.push({ g, x: x + g.adv / 2, i: L.length }); x += g.adv + PX * 0.02; }
  let S = (o.px / PX) * (o.k || 1);
  if (o.max && x * S > o.max) S = o.max / x;
  const px = S * PX, seed = text.length, x0 = o.x - (x * S) / 2, Q = L.map((l) => {
    const d = d0 - 0.03 * l.i * Math.min(1, 12 / L.length), v = cl(d / 0.17), k = 1 - v ** 2.3, q = Math.max(0, d - 0.17), on = q > 0 ? 1 : 0, z = -1395 * k + 46 * Math.exp(-q * 7) * Math.sin(q * 34), f = (F0 + Math.min(0, z)) / F0, i = l.i;
    const a1 = rnd(i * 3.7 + 0.3) * 6.28, p = 5.2 + 3.6 * rnd(i * 5.3), idle = 0.12 * ss(q / 0.6);
    return {
      g: l.g, seed: i + seed, z: z + Math.sin((o.t / p) * 5) * px * 0.35 * idle, x: W / 2 + (x0 + l.x * S - W / 2) * f, y: H / 2 + (o.y - H / 2) * f + Math.sin((o.t / p) * 6.28 + a1) * px * 0.085 * idle,
      yaw: (rnd(i * 3 + seed) - 0.5) * (1.6 * k + 0.75 * Math.exp(-q * 4.2) * Math.sin(q * 19) * on) + 0.26 * idle * Math.sin((o.t / p) * 5.4 + a1), pitch: -0.5 * k + 0.3 * Math.exp(-q * 4.6) * Math.sin(q * 23) * on, roll: (rnd(i * 7 + seed) - 0.5) * (0.9 * k + 0.22 * Math.exp(-q * 4) * Math.sin(q * 17) * on),
      a: d <= 0 ? 0 : ss(v / 0.35), blur: cl(Math.abs(z) / 420) * 3.6, heat: (on ? 1.8 * Math.exp(-q * 1.7) : 0.5 * v) + 0.08,
    };
  });
  Q.sort((a, b) => b.z - a.z).forEach((q) => put(X, q.g, { ...q, px, t: o.t, metal: o.metal || GOLD_METAL }));
}
/** A picture as a board in space. x, y: centre on the screen plane; w, h: pixels. */
export function board(X, tex, o) {
  const [rx, ry, rz] = turn(o.yaw || 0, o.pitch || 0, o.roll || 0), cz = F0 + (o.z || 0);
  if (cz < 180) return;
  const C = [o.x - W / 2, o.y - H / 2, cz], hs = [o.w / 2, o.h / 2], pts = [];
  for (const u of [-hs[0], hs[0]]) for (const v of [-hs[1], hs[1]]) pts.push([0, 1, 2].map((i) => C[i] + rx[i] * u + ry[i] * v));
  scissored(X, 'board', { A: tex, C, rx, ry, rz, hs, F0, lum: o.lum ?? 1 }, pts);
}
