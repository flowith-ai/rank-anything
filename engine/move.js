// Still pictures that move. One shader pass bends a flat picture (heads turn, eyes blink, cloth waves, paint melts),
// one does the same for a cut-out on a loud ground. Every value is a pure function of time.
import { W, H, cl, lerp, rnd } from './util.js';

const TAU = Math.PI * 2, back = (x) => { x = cl(x); return 1 + 2.9 * (x - 1) ** 3 + 1.9 * (x - 1) ** 2; }, ease = (x) => ((x = cl(x)), x * x * (3 - 2 * x));

// ---------------------------------------------------------------------------------------------- shaders
const INV = `vec3 inv(vec3 y){y=clamp(y,0.,.985);vec3 b=.03-.59*y,a=2.51-2.43*y;return (-b+sqrt(max(b*b+.56*a*y,0.)))/(2.*a)/1.02;}
`; // undoes the film curve of the last pass, so a scan keeps its own colours
// q is in picture units: 0..1, y down. ar = width / height.
const WARP = INV + `uniform float ar,t;uniform vec4 E[10],K[10],V[8],F0[8];uniform float Q[10];uniform int nE,nR,nV,nF;uniform vec4 wav,slc;uniform float melt,cloth,gust;
vec2 warp(vec2 q){
 if(cloth>0.){float k=smoothstep(.02,.5,q.y);float w=sin(q.x*9.+q.y*3.-t*2.3)+.6*sin(q.x*17.-q.y*5.-t*3.7);q.x+=cloth*(.010*w+gust*.030*sin(q.y*5.-t*3.1))*k;q.y+=cloth*.007*sin(q.x*12.-t*2.7)*k*(1.+gust);}
 if(slc.x!=0.){float b=floor(q.y*slc.y+slc.w);float s=mod(b,2.)*2.-1.;q.x+=s*slc.x*(.6+.8*h2(vec2(b,3.)));}
 if(wav.x>0.){float d=abs(q.x-wav.z);float k=smoothstep(wav.w,wav.w+.22,d);q.y+=wav.x*k*sin(q.y*wav.y+t*7.+sign(q.x-wav.z)*1.5);q.x+=wav.x*.35*k*cos(q.y*wav.y*.7+t*5.);}
 if(melt>0.){float n=vn(vec2(q.x*13.,1.))*.65+vn(vec2(q.x*37.,4.))*.35;float k=smoothstep(.30,1.,q.y+n*.12);q.y-=melt*(.25*k+.75*k*n)*(.8+.2*sin(t*1.3+q.x*20.));q.x+=melt*.06*k*sin(q.y*18.+t);}
 for(int i=0;i<nR;i++){vec2 d=(q-E[i].xy)*vec2(ar,1.);float r=length(d/E[i].zw);if(r<1.){float g=1.-smoothstep(.55,1.,r);float a=Q[i]*g,c=cos(a),s=sin(a);d=mat2(c,-s,s,c)*d/(1.+K[i].w*g);q=E[i].xy+d/vec2(ar,1.)-K[i].xy*g;}}
 for(int i=0;i<nF;i++){vec2 d=(q-F0[i].xy)/F0[i].zw;float r=length(d);if(r<1.){float g=1.-smoothstep(.5,1.,r);vec4 k=K[9-i];float d0=q.y-F0[i].y,lm=max(abs(d0),F0[i].w*.93);q.y=F0[i].y+clamp(d0/max(.04,1.-k.z*g),-lm,lm);q-=k.xy*(1.-smoothstep(.25,.95,r));}}
 return q;}
vec2 vel(vec2 q){vec2 v=vec2(0);for(int i=0;i<nV;i++){vec2 d=(q-V[i].xy)*vec2(ar,1.);float r=length(d)/V[i].z;v+=vec2(-d.y,d.x)/max(length(d),1e-4)*V[i].w*r*exp(1.-r*r*1.4)/vec2(ar,1.);}return v;}
`;
const PASS = {
  // a whole picture seen by a camera that can move inside it. z = height of the picture against the frame
  picture: WARP + `uniform sampler2D A,D;uniform vec3 cam;uniform vec2 par,flw;uniform float rot,sat,con,dk,dt,flo,edge,heat,lod;uniform vec3 gain;
vec4 S(vec2 q){vec4 x=texture(A,clamp(q,.001,.999),lod);float e=max(max(-q.x,q.x-1.),max(-q.y,q.y-1.));if(edge>.5&&e>0.)x=vec4(0.);return x;}
void main(){vec2 p=(uv-.5)*vec2(1.778,1.);p.y=-p.y;float c=cos(rot),s=sin(rot);p=mat2(c,s,-s,c)*p;vec2 q=p/cam.z/vec2(ar,1.)+cam.xy;
 if(heat>0.)q+=heat*.004*vec2(vn(q*vec2(26.,14.)+vec2(0.,t*3.))-.5,vn(q*vec2(20.,18.)+vec2(9.,t*3.4))-.5)*2.;
 if(abs(par.x)+abs(par.y)>0.){vec2 st=par/vec2(ar,1.);vec2 z=q;for(int i=0;i<6;i++){float d=texture(D,clamp(z,0.,1.)).r-.45;z=q-st*d;}q=z;}
 q=warp(q);vec4 x;
 if(flo>0.){vec2 v=vel(q)+flw;float f0=fract(t*.32),f1=fract(t*.32+.5);x=mix(S(q-v*(f0-.5)),S(q-v*(f1-.5)),abs(f0-.5)*2.);}else x=S(q);
 float l=dot(x.rgb,vec3(.3,.59,.11));vec3 y=clamp((mix(vec3(l),x.rgb,sat)-.5)*con+.5,0.,1.)*gain;
 float yy=1.-uv.y;y*=mix(1.,1.-smoothstep(.62,.92,yy)*.90,dk);y*=mix(1.,1.-smoothstep(.19,.0,yy)*.82,dt);
 float al=edge>.5?x.a:1.;o=vec4(inv(y)*al,al);}`,
  // a cut-out: soft body, a shadow on the floor, a rim of light
  cutout: WARP + `uniform sampler2D A;uniform vec4 pl;uniform vec3 rim;uniform float rot,bend,sq,shd,sat,rk,lum;
vec4 S(vec2 q){vec4 x=texture(A,clamp(q,0.,1.));vec2 e=smoothstep(vec2(0.),vec2(.004),q)*smoothstep(vec2(0.),vec2(.004),1.-q);return x*vec4(1.,1.,1.,e.x*(q.y>.5?step(q.y,1.):e.y));}
void main(){vec2 p=vec2(uv.x*1920.,(1.-uv.y)*1080.);vec2 d=p-pl.xy;float c=cos(rot),s=sin(rot);d=mat2(c,s,-s,c)*d;d/=pl.w;d.y/=sq;d.x*=sqrt(sq);float hh=.5-d.y;d.x-=bend*hh*hh;
 float S0=0.;if(shd>0.){vec2 z=(p-vec2(pl.x,pl.y+pl.w*.5*sq+4.))/vec2(pl.w*ar*.46,pl.w*.055);S0=shd*exp(-dot(z,z)*1.6);}
 vec2 q=warp(d/vec2(ar,1.)+.5);vec4 f=S(q);float al=f.a,l=dot(f.rgb,vec3(.3,.59,.11));
 float r0=max(0.,al-S(q+vec2(-.0045,.0055)).a)+.6*max(0.,al-S(q+vec2(.0045,.003)).a);
 vec3 y=inv(clamp(mix(vec3(l),f.rgb,sat),0.,.985))*lum+rim*r0*rk;o=vec4(y*al,al+S0*(1.-al));}`,
  // flat, loud grounds: 0 rays, 1 dots, 2 rings, 3 stripes, 4 floor, 5 ink
  ground: INV + `uniform float t,mode;uniform vec3 a,b,c;uniform vec2 ctr;
void main(){vec2 p=(uv-.5)*vec2(1.778,1.)-ctr;float r=length(p),an=atan(p.y,p.x);vec3 y=a;
 if(mode<.5){float s=sin(an*12.+t*1.1);y=mix(a,b,smoothstep(-.06,.06,s));y=mix(y,a*1.15,exp(-r*r*14.)*.6);}
 else if(mode<1.5){vec2 g=mat2(.7,.7,-.7,.7)*p*26.+vec2(t*1.4,0.);vec2 f=fract(g)-.5;float rr=.46*smoothstep(-.55,.62,p.y+.18*sin(p.x*7.+t*2.));y=mix(a,b,smoothstep(rr+.05,rr-.05,length(f)));}
 else if(mode<2.5){float s=sin(r*46.-t*9.);y=mix(a,b,smoothstep(-.12,.12,s));y=mix(y,c,smoothstep(.02,.0,abs(r-.12-.5*fract(t*1.25)))*.8);}
 else if(mode<3.5){float s=sin((p.x+p.y*.6)*52.+t*8.);y=mix(a,b,smoothstep(-.1,.1,s));}
 else if(mode<4.5){float h=.10;if(p.y<-h){float z=.16/(-p.y-h+.02);vec2 w=vec2(p.x*z*5.,z*4.+t*2.4);float ch=step(0.,sin(w.x*3.14)*sin(w.y*3.14));y=mix(a,b,ch*exp(-z*.05));y=mix(y,a,smoothstep(2.5,9.,z));}else y=mix(a,c,smoothstep(-h,.5,p.y)*.7);}
 else{float n=fbm(p*3.+vec2(t*.5,0.)),m=fbm(p*5.+n*2.-t*.4);y=mix(a,b,smoothstep(.35,.65,m));y=mix(y,c,smoothstep(.62,.80,m+n*.2));}
 y*=1.-.42*smoothstep(.25,.95,r);float yy=1.-uv.y;y*=1.-smoothstep(.66,.95,yy)*.75;y*=1.-smoothstep(.17,.0,yy)*.7;o=vec4(inv(clamp(y,0.,.95)),1.);}`,
  // thick paint poured over the frame, for the change from one entry to the next
  pour: INV + `uniform float p,t,seed,side,raw;uniform vec3 pc;
float f(vec2 q){float y=q.y*side,n=fbm(q*2.1+seed)*1.15+fbm(q*5.5+seed*2.-vec2(0.,t*1.1*side))*.40-.80;float a=clamp(p/.4,0.,1.),b=clamp((p-.4)/.6,0.,1.);
 float L=mix(-1.5,1.55,a*a*(3.-2.*a)),E=mix(-1.6,1.5,b);float d=min((L-y)*1.05+n,(y-E)*1.05+n);
 float k=0.;for(int i=0;i<10;i++){float j=float(i);vec2 z=vec2(h2(vec2(j,seed))*1.2-.6,p<.4?L+.10+.50*h2(vec2(seed,j)):E-.10-.55*h2(vec2(seed,j)));float r=.03+.06*h2(vec2(j*3.,seed+1.));vec2 v=(vec2(q.x,y)-z)*vec2(1.,.74)/r;k=max(k,1.-dot(v,v));}
 return max(d,k*.35);}
void main(){vec2 q=(uv-.5)*vec2(1.778,1.)*1.7778;float h=f(q);if(h<=0.){float sh=f(q+vec2(.012,.02));o=vec4(0.,0.,0.,sh>0.?.38:0.);return;}
 vec2 e=vec2(.007,0.);vec2 g=vec2(f(q+e)-f(q-e),f(q+e.yx)-f(q-e.yx))/.014;float m=smoothstep(0.,.34,h);vec2 b=q*vec2(1.5,2.1)+seed+vec2(vn(q*1.7+seed),vn(q*1.4-seed))*1.3+vec2(0.,-t*2.2*side);vec2 w=vec2(vn(b+vec2(.05,0.))-vn(b-vec2(.05,0.)),vn(b+vec2(0.,.05))-vn(b-vec2(0.,.05)))/.10;
 vec3 n=normalize(vec3(-g*.95*(1.-m)-w*.50*m,1.));vec3 L=normalize(vec3(-.55,.8,.55));float d=max(dot(n,L),0.),s=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),46.);
 vec3 c=mix(pc*vec3(.78,.66,.46),pc,smoothstep(.10,.72,d));c+=s*.35;c=clamp(c,0.,.985);o=vec4(raw>.5?c:inv(min(c,.96)),1.);}`,
  // speed lines around a point
  rush: `uniform float t,k;uniform vec2 c;uniform vec3 col;void main(){vec2 q=(uv-c)*vec2(1.778,1.)*1.6;float an=atan(q.y,q.x),r=length(q);float j=floor(t*24.);float n=vn(vec2(an*34.,j*7.3))*vn(vec2(an*90.,j*3.1+9.));float s=smoothstep(.36,.62,n)*smoothstep(.34,.95,r+.25*vn(vec2(an*20.,j)));o=vec4(col*s*k,0.);}`,
  // a dark pool behind lettering
  pool: `uniform vec4 c;uniform float k;void main(){vec2 p=(vec2(uv.x*1920.,(1.-uv.y)*1080.)-c.xy)/c.zw;float a=exp(-pow(dot(p,p),1.5)*.9)*k;o=vec4(vec3(.008,.011,.014)*a,a);}`,
};
export const setup = (gpu) => { for (const k in PASS) gpu.define(k, PASS[k]); };

const f4 = (n) => new Float32Array(4 * n);
function bends(m) {
  const E = f4(10), K = f4(10), Q = new Float32Array(10), V = f4(8), F0 = f4(8), turn = (m.turn || []).slice(0, 10), eyes = (m.eyes || []).slice(0, Math.min(8, 10 - turn.length)), vort = (m.vort || []).slice(0, 8);
  turn.forEach((e, i) => { E.set([e.x, e.y, e.r, e.r], i * 4); K.set([e.dx || 0, e.dy || 0, 0, e.s || 0], i * 4); Q[i] = e.a || 0; });
  eyes.forEach((e, i) => { F0.set([e.x, e.y, e.rx, e.ry], i * 4); K.set([e.lx || 0, e.ly || 0, e.b || 0, 0], (9 - i) * 4); });
  vort.forEach((v, i) => V.set(v, i * 4));
  return { E, K, Q, V, F0, nR: turn.length, nF: eyes.length, nV: vort.length, wav: m.wav || [0, 0, 0, 0], slc: m.slc || [0, 1, 0, 0], melt: m.melt || 0, cloth: m.cloth || 0, gust: m.gust || 0 };
}
/** cam: cx, cy in picture units, z = picture height against the frame. `edge` leaves the area around the picture alone. */
export const picture = (X, I, t, cam, m = {}, o = {}) => X.gpu.pass('picture', X.gpu.scene, {
  A: I.tex, D: I.depth || I.tex, ar: I.w / I.h, t, cam, par: I.depth ? [0.03 * Math.sin(t * 1.05), 0.018 * Math.cos(t * 0.9)] : [0, 0], flw: m.flw || [0, 0], flo: m.vort || m.flw ? 1 : 0,
  rot: m.rot || 0, sat: o.sat ?? 1.08, con: o.con ?? 1.05, dk: o.dk ?? 0.9, dt: o.dt ?? 1, edge: o.edge || 0, lod: o.lod || 0, heat: m.heat || 0, gain: o.gain || [0.95, 0.95, 0.95], ...bends(m),
}, o.edge ? 'over' : undefined);
/** x, y = centre on screen, h = height in pixels. */
export const cutout = (X, I, t, x, y, h, m = {}, o = {}) => X.gpu.pass('cutout', X.gpu.scene, {
  A: I.tex, ar: I.w / I.h, t, pl: [x + (m.dx || 0), y + (m.dy || 0), 0, h * (m.sc || 1)], rot: m.rot || 0, bend: m.bend || 0, sq: m.sq || 1, shd: o.shadow ?? 0.55, lum: o.lum ?? 1, sat: 1.06, rim: [1, 0.95, 0.85], rk: 0.8, ...bends(m),
}, 'over');
export const GROUND = ['rays', 'dots', 'rings', 'stripes', 'floor', 'ink'];
export const ground = (X, t, mode, [a, b, c]) => X.gpu.pass('ground', X.gpu.scene, { t, mode: Math.max(0, GROUND.indexOf(mode)), a, b, c, ctr: [0, 0.04] });
export const rush = (X, t, k, c = [0.5, 0.55], col = [1.6, 1.35, 0.8]) => { if (k > 0.01) X.gpu.pass('rush', X.gpu.scene, { t, k, c, col }, 'add'); };
export const pour = (X, p, t, seed, side, raw, pc) => { if (p > 0 && p < 1) X.gpu.pass('pour', raw ? null : X.gpu.scene, { p, t, seed, side, raw, pc }, 'over'); };

// ---------------------------------------------------------------------------------------------- the moves
// t: seconds on the card. q: seconds since the punch line, negative before it. f: [x, y, r] the part that matters.
// eyes: [[x, y, rx, ry], ...]. b: 1 on every beat, falling. A move returns bends plus dx, dy, rot, sc, sq, bend.
const wink = (d) => (d > 0 && d < 0.2 ? Math.sin((d / 0.2) * Math.PI) : 0);
const look = (eyes, fn) => ({ eyes: eyes.map(([x, y, rx, ry = rx], i) => ({ x, y, rx, ry, ...fn(i, rx) })) });
const part = (f, o) => ({ turn: [{ x: f[0], y: f[1], r: f[2] * 1.35, ...o }] });
export const MOVES = {
  // the whole picture
  breathe: ({ t }) => ({ dy: 9 * Math.sin(t * 2.1), sc: 1 + 0.01 * Math.sin(t * 2.6) }),
  bounce: ({ t, b, q }) => ({ dy: q > 0 ? 0 : -70 * Math.abs(Math.sin(t * 7.85)), sq: 1 + 0.12 * b, sc: 1 }),
  swing: ({ t, q }) => ({ rot: (q > 0 ? 0.03 : 0.1) * Math.sin(t * 7.85) }),
  shake: ({ t, q }) => ({ dx: 14 * Math.sin(t * 61) * (q > 0 ? Math.exp(-q * 3) : 0.6), rot: 0.02 * Math.sin(t * 47) }),
  float: ({ t }) => ({ dy: 46 * Math.sin(t * 2.4), rot: 0.05 * Math.sin(t * 1.7) }),
  jelly: ({ t, q }) => ({ sq: 1 + 0.07 * Math.sin(t * 15.7) + (q > 0 ? 0.25 * Math.exp(-q * 4) * Math.sin(q * 30) : 0), bend: 0.12 * Math.sin(t * 7.85), sc: 1 + 0.02 * Math.sin(t * 15.7) }),
  run: ({ t, q, u }) => ({ dx: q > 0 ? 0 : lerp(-W * 0.55, 0, back(t / 0.5)) + 20 * Math.sin(t * 9) + 60 * u, dy: -34 * Math.abs(Math.sin(t * 15.7)), rot: 0.07 * Math.sin(t * 15.7) }),
  stretch: ({ t, q }) => ({ sq: q > 0 ? 1 + 0.45 * back(q / 0.3) : 1 + 0.08 * Math.sin(t * 7.85), sc: q > 0 ? 1 + 0.15 * ease(q / 0.3) : 1 }),
  spin: ({ t, q }) => ({ rot: q > 0 ? TAU * ease(q / 0.7) : 0.06 * Math.sin(t * 7.85) }),
  loom: ({ t, q, u }) => ({ sc: 1 + 0.16 * u + (q > 0 ? 0.35 * back(q / 0.35) : 0), dy: 12 * Math.sin(t * 3) }),
  // one part of it
  nod: ({ t, q, f }) => part(f, { a: (q > 0 ? 0.03 : 0.17) * Math.sin(t * 7.85) }),
  whirl: ({ t, q, f }) => part(f, { a: q > 0 ? (q < 0.8 ? TAU * ease(q / 0.8) : 0) : 0.08 * Math.sin(t * 5) }),
  swell: ({ t, q, f }) => part(f, { s: q > 0 ? 0.55 * back(q / 0.25) + 0.03 * Math.sin(q * 20) * Math.exp(-q * 2) : 0.05 + 0.05 * Math.sin(t * 7.85) }),
  shrink: ({ t, q, f }) => part(f, { s: q > 0 ? -0.35 * ease(q / 0.25) : 0.04 * Math.sin(t * 7.85) }),
  chew: ({ t, q, f }) => part(f, { dy: (q > 0 ? 0 : 0.14 * f[2]) * Math.max(0, Math.sin(t * 11)), dx: 0.08 * f[2] * Math.sin(t * 5.5) }),
  // eyes
  blink: ({ t, q, eyes }) => look(eyes, () => ({ b: q > 0 ? Math.max(wink(q - 0.3), wink(q - 0.6)) : wink((t % 1.7) - 1) })),
  look: ({ t, q, eyes }) => look(eyes, (i, rx) => ({ lx: q > 0 ? 0 : 0.34 * rx * Math.sign(Math.sin(t * 3)) * Math.min(1, Math.abs(Math.sin(t * 3)) * 4), b: q > 0 ? wink(q - 0.45) : 0 })),
  stare: ({ t, q, eyes }) => ({ turn: eyes.map(([x, y, rx, ry = rx]) => ({ x, y, r: Math.max(rx, ry) * 1.7, s: q > 0 ? 0.6 * back(q / 0.22) : 0.06 * Math.sin(t * 7.85) })) }),
  dizzy: ({ t, q, eyes }) => look(eyes, (i, rx) => { const w = (q > 0 ? 13 : 4) * t * (i % 2 ? -1 : 1), k = q > 0 ? 0.42 : 0.3; return { lx: k * rx * Math.cos(w), ly: k * (eyes[i][3] ?? rx) * Math.sin(w) }; }),
  // the paint itself
  melt: ({ t, q }) => ({ melt: cl(0.1 * t, 0, 0.32) + (q > 0 ? 0.6 * ease(q / 1.6) : 0), heat: 1.2 }),
  flow: ({ t, f }) => ({ vort: [[f[0], f[1], f[2] * 1.6, 0.06], [cl(f[0] + 0.3), f[1], 0.2, -0.05], [cl(f[0] - 0.3), cl(f[1] + 0.2), 0.2, 0.05]], flw: [0.004, 0.004 * Math.sin(t)] }),
  cloth: ({ q }) => ({ cloth: 1, gust: q > 0 ? 1.4 : 0.35 }),
  heat: ({ q }) => ({ heat: q > 0 ? 6 : 2.2 }),
  wave: ({ q, f }) => ({ wav: [q > 0 ? 0.026 : 0.012, 9, f[0], f[2]] }),
  slice: ({ t, q }) => ({ slc: [q > 0 ? 0.5 * Math.exp(-q * 1.1) * Math.cos(q * 2.6) + 0.012 * Math.sin(t * 3) : 0, 7.2, 0, 0.4] }),
};
export const EYES = ['blink', 'look', 'stare', 'dizzy'];

/** All the moves of an entry at one moment, added up. */
export function act(names, s) {
  const m = { dx: 0, dy: 0, rot: 0, sc: 1, sq: 1, bend: 0 };
  for (const n of names) {
    const r = (EYES.includes(n) && !s.eyes.length ? MOVES.nod : MOVES[n])(s);
    for (const [k, v] of Object.entries(r)) m[k] = Array.isArray(v) && m[k] && ['turn', 'eyes', 'vort'].includes(k) ? m[k].concat(v) : k === 'sc' || k === 'sq' ? m[k] * v : ['dx', 'dy', 'rot', 'bend'].includes(k) ? m[k] + v : v;
  }
  return m;
}
export const jitter = (t, k) => [k * (rnd(Math.floor(t * 24)) - 0.5), k * (rnd(Math.floor(t * 24) + 9) - 0.5)];
export { back, ease, W, H };
