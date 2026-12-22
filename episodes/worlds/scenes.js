// Everything you see in this episode is drawn here: twelve worlds from orbit, twelve places to stand, three descents.
// An episode's scenes.js may export:
//   setup(X, ep)                     once, before anything is drawn
//   portrait(X, name, key, entry)    paint the picture an entry asks for with { "paint": name }
//   <any name>(X, t, shot, fx)       a scene for a shot: { "scene": "<name>", ... }
import { W, H, cl, lerp, ss, out, rnd, pulse, al, orb } from '/engine/util.js';

// ---------------------------------------------------------------------------------------------- shaders
const N3 = `
float h3(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+vec3(1.7,9.2,4.1);a*=.5;}return s;}
float ridge3(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*(1.-abs(2.*n3(p)-1.));p=p*2.05+3.1;a*=.5;}return s;}
float crater(vec3 p,float s){vec3 q=p*s,i=floor(q);float h=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 c=i+vec3(x,y,z);vec3 o=c+.5+(vec3(h3(c),h3(c+7.),h3(c+13.))-.5)*.8;float r=.18+.34*h3(c+21.),d=length(q-o)/r;if(d<1.6)h+=r*(d<1.?(d*d-1.)*.55+smoothstep(.78,1.,d)*.42:.42*smoothstep(1.6,1.,d));}return h;}
`;
// kind: 0 cratered rock, 1 banded giant, 2 cloud deck, 3 cracked ice, 4 volcanic, 5 star, 6 haze, 7 dusty with ice caps
const PLANET = N3 + `
uniform vec2 c,asp;uniform float r,kind,seed,spin,tilt,nod,ring,stars,cut;uniform vec3 a,b,d,air,sun;
float height(vec3 p){
 if(kind<.5)return .5*f3(p*2.6+seed)+.55*crater(p,2.2)+.30*crater(p+3.,5.)+.16*crater(p+7.,11.);
 if(kind>6.5)return .8*f3(p*2.2+seed)+.25*ridge3(p*5.+seed)+.12*crater(p,6.);
 if(kind>3.5&&kind<4.5)return .35*f3(p*4.+seed)-.18*smoothstep(.62,.72,n3(p*7.+seed));
 if(kind>2.5&&kind<3.5)return .12*f3(p*9.+seed)+.10*(1.-smoothstep(.0,.05,abs(n3(p*3.1+f3(p*2.)*1.6+seed)-.5)));
 return 0.;}
vec3 paint(vec3 p,float h){
 if(kind<.5){float m=smoothstep(.42,.6,f3(p*1.4+seed+4.));return mix(a,b,m)*(.75+.7*f3(p*9.));}
 if(kind<1.5){float w=f3(vec3(p.x*2.5,p.y*7.,p.z*2.5)+seed+vec3(spin*.3,0,0));float y=p.y*7.5+w*1.5;float k=.5+.5*sin(y)+.35*sin(y*2.7+2.)+.25*(n3(vec3(3.,p.y*26.+w*3.,seed))-.5);
  vec3 q=mix(a,b,smoothstep(.1,.95,k));q=mix(q,d,smoothstep(.62,.95,n3(vec3(1.,p.y*11.+w*2.,seed+5.))));q*=.86+.34*f3(vec3(p.x*7.,p.y*24.,p.z*7.)+w*3.+seed);
  vec2 s=vec2(atan(p.x,p.z)-.35,(p.y+.36))*vec2(1.,1.9);float e=length(s*vec2(1.,1.15));if(kind>1.2){float sw=sin(e*46.-atan(s.y,s.x)*2.+w*5.);q=mix(q,d*(.82+.18*sw),smoothstep(.30,.20,e));q=mix(q,b*1.2,smoothstep(.05,.0,abs(e-.31))*.6);}return q;}
 if(kind<2.5){float w=f3(p*2.+seed);float k=f3(vec3(p.x*2.+w*2.,p.y*5.+abs(p.x)*1.6,p.z*2.)+seed);return mix(mix(a,b,smoothstep(.3,.7,k)),d,smoothstep(.55,.8,w));}
 if(kind<3.5){float l=1.-smoothstep(.0,.045,abs(n3(p*3.1+f3(p*2.)*1.6+seed)-.5));float l2=1.-smoothstep(.0,.05,abs(n3(p*7.+f3(p*4.)+seed)-.5));return mix(mix(a,b,f3(p*3.)),d,clamp(l*.95+l2*.5,0.,1.));}
 if(kind<4.5){float m=f3(p*3.2+seed),s=smoothstep(.60,.70,n3(p*7.+seed));vec3 q=mix(a,b,smoothstep(.35,.65,m));q=mix(q,vec3(.95,.93,.82),smoothstep(.62,.75,f3(p*2.+9.)));q=mix(q,vec3(.07,.03,.02),s);return mix(q,vec3(.75,.16,.04),smoothstep(.55,.60,n3(p*7.+seed))*(1.-s));}
 if(kind<6.5)return mix(a,b,f3(p*1.6+seed)*.6+.4*smoothstep(-.8,.8,p.y));
 float m=f3(p*2.+seed);vec3 q=mix(a,b,smoothstep(.35,.62,m));q*=.8+.5*f3(p*10.);return mix(q,vec3(.95,.95,.97),smoothstep(.90,.93,abs(p.y)+.06*f3(p*8.)));}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,s,0,1,0,-s,0,c);}mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,-s,0,s,c);}mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,-s,0,s,c,0,0,0,1);}
float band(float q){return smoothstep(1.28,1.34,q)*smoothstep(2.3,2.24,q)*(1.-.85*smoothstep(.03,.0,abs(q-1.98)))*(.45+.55*n3(vec3(q*34.,1.,2.)))*(.55+.45*smoothstep(1.3,1.6,q));}
void main(){vec2 q=(uv-c)*asp/r;q.y=-q.y;float e=length(q);vec3 col=vec3(0);float A=cut>.5?0.:1.;
 if(stars>0.){vec2 g=uv*asp*70.;vec2 i=floor(g);col+=vec3(.8,.88,1.)*stars*step(.965,h2(i))*smoothstep(.16,.0,length(fract(g)-.5-(vec2(h2(i+3.),h2(i+9.))-.5)*.6))*(.3+h2(i+1.));}
 vec3 L=normalize(sun);mat3 M=ry(spin)*rx(nod)*rz(tilt);
 if(kind>4.5&&kind<5.5){ // a star makes its own light
  if(e<1.){vec3 n=vec3(q,sqrt(1.-e*e)),p=M*n;float g=f3(p*7.+vec3(0,0,spin*3.)),k=ridge3(p*15.-spin*2.);float sp=smoothstep(.80,.86,n3(p*6.5+seed))*smoothstep(.75,.45,abs(p.y));col=mix(b,a,smoothstep(.25,.8,g*.6+k*.45));col=mix(col,vec3(.32,.06,.01),sp*.9);col=mix(col*1.5,b*1.15,pow(e,5.));col+=d*pow(1.-n.z,3.)*.9;A=1.;}
  else{float an=atan(q.y,q.x);float f=f3(vec3(cos(an)*2.6,sin(an)*2.6,e*1.5-spin*2.));col+=mix(b,d,.4)*exp(-(e-1.)*2.6)*(.25+1.3*f*f)+a*exp(-(e-1.)*13.)*.9;col+=d*pow(max(0.,f-.42),2.)*4.*exp(-(e-1.)*1.2);A=max(A,clamp(exp(-(e-1.)*2.),0.,1.));}
  o=vec4(col,A);return;}
 float lit=0.;
 if(e<1.){vec3 n=vec3(q,sqrt(1.-e*e)),p=M*n;float h=height(p);vec3 t1=normalize(cross(n,vec3(.01,1.,.02))),t2=cross(n,t1);float k=.006;float hx=height(M*normalize(n+t1*k)),hy=height(M*normalize(n+t2*k));vec3 nn=normalize(n-(t1*(hx-h)+t2*(hy-h))/k*(kind<.5?.34:kind>6.5?.22:.12));
  lit=max(dot(nn,L),0.);float soft=smoothstep(-.12,.35,dot(n,L));if(kind>.5&&kind<2.5||kind>5.5&&kind<6.5)lit=soft*max(dot(n,L)*.85+.15,0.);
  if(ring>0.){float yy=(M*vec3(0.)).y;vec3 pn=normalize(vec3(0.,1.,.0));vec3 rp=p;vec3 Lp=M*L;float tt=-rp.y/Lp.y;if(tt>0.){float rr=length((rp+Lp*tt).xz);lit*=1.-.75*band(rr);}}
  col=paint(p,h)*lit*1.35;col+=air*pow(1.-n.z,2.6)*(.12+.9*smoothstep(-.25,.6,dot(n,L)));A=1.;}
 else{float g=smoothstep(-.5,.7,dot(normalize(vec3(q,.15)),L));col+=air*exp(-(e-1.)*16.)*.75*g;if(cut>.5)A=clamp(exp(-(e-1.)*16.)*g*length(air),0.,1.);}
 if(ring>0.){vec3 ro=M*vec3(q,6.),rd=M*vec3(0,0,-1.);float tt=-ro.y/rd.y;vec3 hp=ro+rd*tt;float rr=length(hp.xz);float zz=6.-tt;float w=band(rr);if(w>0.&&(e>1.||zz>sqrt(max(0.,1.-e*e)))){vec3 Lp=M*L;float bb=dot(hp,Lp);float sh=length(hp-Lp*bb)<1.&&bb<0.?.08:1.;col=mix(col,mix(b,a,n3(vec3(rr*20.,4.,1.)))*1.05*sh,w*.92);A=max(A,w);}}
 o=vec4(col,A);}`;

// A place to stand: a heightfield, a sky, a sun, whatever hangs above it.
const LAND = N3 + `
uniform vec2 asp;uniform float t,ev,rough,haze,stars,lava,cracks,craters,rain,bolt,seed,hot,pitch,hgt,flip;uniform vec3 sky,hor,g1,g2,sd,sc,cam;uniform vec4 body;uniform vec3 b1,b2;
float H_(vec2 p){float a=.5,s=0.;vec2 q=p;for(int i=0;i<6;i++){float n=vn(q+seed*7.);s+=a*mix(n,1.-abs(2.*n-1.),rough);q=mat2(1.6,1.2,-1.2,1.6)*q;a*=.48;}
 if(craters>0.)s+=craters*(crater(vec3(p*.5,seed),1.)+.5*crater(vec3(p*1.7,seed+2.),1.));if(cracks>0.)s+=cracks*.16*(1.-smoothstep(0.,.05,abs(vn(p*.7+fbm3(p*.5)*2.)-.5)));return s*1.5*hgt;}
float L3(vec2 p){float n=vn(p*.55+seed+fbm3(p*1.3)*1.3);return 1.-smoothstep(.0,.075,abs(n-.5));}
void main(){vec2 q=(uv-.5)*asp;q.y=flip>.5?-q.y:q.y;vec3 ro=cam;ro.y+=H_(ro.xz)*.75;vec3 rd=normalize(vec3(q.x,q.y+pitch,1.15));vec3 S=normalize(sd);
 float up=max(rd.y,0.);vec3 bg=mix(hor,sky,pow(clamp(up*2.2,0.,1.),.6));
 if(stars>0.){vec2 g=rd.xy/max(rd.z,.1)*90.;vec2 i=floor(g);bg+=stars*step(.955,h2(i))*smoothstep(.17,0.,length(fract(g)-.5-(vec2(h2(i+3.),h2(i+9.))-.5)*.7))*(.3+h2(i+1.));}
 float sdn=max(dot(rd,S),0.);bg+=sc*(smoothstep(hot,hot+.0004,sdn)*4.*(1.-haze*.6)+pow(sdn,260.)*.7+pow(sdn,18.)*.28*(.3+haze));
 if(body.z>0.){vec2 d=(rd.xy/rd.z-body.xy)/body.z;float e=length(d);if(e<1.){vec3 n=vec3(d,sqrt(1.-e*e));float w=fbm3(vec2(d.x*2.,d.y*9.));vec3 bc=mix(b1,b2,.5+.5*sin(d.y*body.w+w*2.));bg=mix(bg,bc*(.08+1.1*smoothstep(-.15,.7,dot(n,normalize(vec3(S.x,S.y,-.25))))),smoothstep(1.,.97,e)*(1.-haze*.75));}}
 float cl_=fbm(rd.xz/(up+.12)*.6+vec2(t*.03,0));if(haze>.3)bg=mix(bg,bg*(.55+.9*cl_),.7);
 vec3 col=bg;float z=.05,hitz=-1.;for(int i=0;i<110;i++){vec3 p=ro+rd*z;float h=p.y-H_(p.xz);if(h<.0015*z){hitz=z;break;}z+=max(.006,h*.42)*(1.+z*.012);if(z>60.)break;}
 if(hitz>0.){vec3 p=ro+rd*hitz;float k=.004+.0018*hitz;float h=H_(p.xz);vec3 n=normalize(vec3(h-H_(p.xz+vec2(k,0)),k,h-H_(p.xz+vec2(0,k))));float li=max(dot(n,S),0.);
  float sh=1.;for(int i=1;i<14;i++){vec3 s=p+S*(.03+.11*float(i));if(s.y<H_(s.xz)){sh=.25;break;}}
  vec3 g=mix(g1,g2,smoothstep(.3,.7,fbm(p.xz*2.3+seed)))*(.7+.6*fbm(p.xz*11.));if(cracks>0.)g=mix(g,b2*.55,cracks*(1.-smoothstep(0.,.05,abs(vn(p.xz*.7+fbm3(p.xz*.5)*2.)-.5))));
  col=g*(li*sh*sc*1.25+mix(sky,hor,.6)*(.35+.65*n.y)*.9);
  if(lava>0.){float l=L3(p.xz)*smoothstep(.62,.2,h/hgt*.7);float cr=vn(p.xz*9.+vec2(0,t*.25));col=mix(col,vec3(.03,.012,.01),l*.9*lava);col+=lava*l*mix(vec3(1.6,.22,.03),vec3(3.2,1.5,.35),smoothstep(.45,.85,cr))*smoothstep(.35,.75,cr);col+=lava*vec3(.9,.18,.04)*.16*smoothstep(.8,.2,h/hgt);}
  col=mix(col,hor*(1.+bolt),1.-exp(-hitz*(.012+.16*haze)));}
 col+=bolt*mix(sky,vec3(.8,.85,1.),.5)*exp(-abs(rd.x-.2)*2.)*(.25+up);
 if(rain>0.){vec2 g=vec2(uv.x*asp.x*46.+uv.y*3.,uv.y*(flip>.5?-1.:1.)*5.+t*2.2);vec2 i=floor(g);float s=step(.72,h2(i))*smoothstep(.5,.0,abs(fract(g.x)-.5)*9.)*smoothstep(0.,.5,fract(g.y));col+=rain*s*hor*.8;}
 o=vec4(max(col,0.)*ev,1);}`;

// Inside a giant: no ground, only decks of cloud.
const DEEP = `
uniform vec2 asp;uniform float t,flip,dark,bolt,seed,fall;uniform vec3 a,b,d;
void main(){vec2 q=(uv-.5)*asp;q.y=flip>.5?-q.y:q.y;vec3 col=mix(a*.55,b*1.1,smoothstep(-.2,.6,q.y));
 for(int i=0;i<9;i++){float k=float(i)/8.,s=mix(.9,4.2,k*k);float y=mix(.34,-.62,k)+fall*(.2+k);vec2 p=vec2(q.x*(3.2-1.9*k)+seed+float(i)*5.1+t*(.02+.07*k),float(i)*3.7);
  float e=y+.20*(fbm(p*1.1)-.45)+.10*(fbm(p*3.1+t*.05)-.5);float m=smoothstep(.02*s,-.03*s,q.y-e);if(m<=0.)continue;
  vec2 u=vec2(q.x*(3.2-1.9*k)+float(i)*5.1+t*(.02+.07*k),(q.y-e)*5.);float f=fbm(u*1.6+seed),f2=fbm(u*1.6+seed+vec2(.12,.16));float li=clamp(.5+(f-f2)*4.5,0.,1.4);
  vec3 c=mix(d,mix(a,b,f),clamp(1.+(q.y-e)*1.1,0.,1.))*(.30+.95*li);c+=b*smoothstep(-.10,.0,q.y-e)*.45*li;c=mix(c,d*.2,k*dark);
  c+=bolt*vec3(.75,.85,1.3)*smoothstep(.75,.0,length((q-vec2(.25,e-.12))*vec2(1.,1.7)))*step(3.,float(i))*step(float(i),6.);col=mix(col,c,m);}
 o=vec4(max(col*(1.-dark*.55),0.),1);}`;

// Skimming a star.
const FIRE = N3 + `
uniform vec2 asp;uniform float t,flip,near;uniform vec3 a,b,d;
void main(){vec2 q=(uv-.5)*asp;q.y=flip>.5?-q.y:q.y;float y0=mix(-.55,.12,near)-q.x*q.x*mix(.32,.10,near);vec3 col=vec3(0);
 float hh=q.y-y0;
 if(hh<0.){float z=.35/(.02-hh);vec2 p=vec2(q.x*z*1.6,z*2.2);float g=f3(vec3(p*1.8,t*.35)),c=ridge3(vec3(p*3.6,t*.5+4.)),sp=smoothstep(.72,.80,vn(p*.5+3.));col=mix(b,a,smoothstep(.28,.78,g*.6+c*.45))*mix(1.5,.35,sp);col=mix(col,a*1.7,exp(hh*16.)*.75);}
 else{col+=mix(b,d,.35)*exp(-hh*5.)*(.35+1.1*fbm(vec2(q.x*3.,hh*2.-t*.2)))+a*exp(-hh*40.)*1.3;}
 for(int i=0;i<4;i++){float x0=-.75+.52*float(i)+.1*sin(float(i)*3.),R=.10+.17*h1(float(i)*3.7+2.);vec2 p=q-vec2(x0,y0-.02);float e=length(p*vec2(1.,.8));float w=fbm(vec2(atan(p.y,p.x)*3.+float(i),e*16.-t*.7));float l=exp(-abs(e-R+.03*(w-.5))*60.)*step(0.,hh+.02);col+=mix(b,a,w)*l*(.7+w);}
 col=mix(col*.55,b*.5*dot(col,vec3(.33)),.35);o=vec4(max(col,0.),1);}`;

// ---------------------------------------------------------------------------------------------- the worlds
const rgb = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const LIGHT = [-0.55, 0.45, 0.62];
const WORLD = {
  titan: { orbit: { kind: 6, a: '#d98a2c', b: '#f0b45a', d: '#a8601c', air: '#e8953a', tilt: 0.3 }, ground: ['land', { ev: 1.9, sky: '#5a2c0c', hor: '#c87a2e', g1: '#3a2010', g2: '#6a4220', haze: 0.75, rough: 0.25, hgt: 0.5, sc: '#ffb865', sd: [0.3, 0.35, 1], hot: 0.9992, rain: 0.2 }] },
  mars: { orbit: { kind: 7, a: '#8a3a1c', b: '#d8844a', d: '#5a2412', air: '#d89a78', tilt: 0.42, seed: 3 }, ground: ['land', { ev: 1.5, sky: '#8a5a3c', hor: '#d8a070', g1: '#7a3416', g2: '#b0602e', haze: 0.28, rough: 0.6, hgt: 0.9, sc: '#fff0dc', sd: [0.45, 0.32, 1], hot: 0.99985 }] },
  moon: { orbit: { kind: 0, a: '#9a9792', b: '#e0dcd2', d: '#444', air: '#000000', tilt: 0.1, seed: 5 }, ground: ['land', { ev: 2.3, sky: '#000000', hor: '#020203', g1: '#5c5a56', g2: '#8e8a82', haze: 0, rough: 0.15, craters: 0.9, hgt: 0.55, stars: 0.7, sc: '#ffffff', sd: [-0.8, 0.42, -0.35], hot: 2, body: [0.1, 0.27, 0.10, 5], b1: '#1c4a9a', b2: '#e8f0f8' }] },
  pluto: { orbit: { kind: 7, a: '#6a4632', b: '#d8c0a0', d: '#3a2418', air: '#5a7ab0', tilt: 0.9, seed: 11 }, ground: ['land', { ev: 2.6, sky: '#02040a', hor: '#1c2c4c', g1: '#7a6a60', g2: '#d0c8c0', haze: 0.06, rough: 0.5, hgt: 0.8, stars: 1, sc: '#dfe8ff', sd: [0.7, 0.5, -0.05], hot: 2 }] },
  mercury: { orbit: { kind: 0, a: '#5a4e46', b: '#a89888', d: '#333', air: '#000000', tilt: 0.05, seed: 9 }, ground: ['land', { ev: 4.5, sky: '#000000', hor: '#1c120a', g1: '#4a4038', g2: '#8a7a6a', haze: 0.02, rough: 0.35, craters: 0.8, hgt: 0.8, stars: 0.3, sc: '#fff4e0', sd: [0.12, 0.30, 1], hot: 0.9978 }] },
  europa: { orbit: { kind: 3, a: '#b8b0a4', b: '#e8e4dc', d: '#7a3a22', air: '#8ab0d8', tilt: 0.2, seed: 2 }, ground: ['land', { ev: 1.3, sky: '#000104', hor: '#0a1424', g1: '#8fa6bc', g2: '#dfe8f0', haze: 0.02, rough: 0.5, cracks: 1, hgt: 0.5, stars: 0.8, sc: '#eaf2ff', sd: [-0.8, 0.45, -0.1], hot: 2, body: [0.08, 0.40, 0.27, 17], b1: '#b07a4c', b2: '#f0dcc0' }] },
  saturn: { orbit: { kind: 1, a: '#b8905a', b: '#f0dcae', d: '#c8a468', air: '#e8d0a0', tilt: 0.36, nod: 0.36, ring: 1, r: 0.2 }, ground: ['deep', { a: '#b88a4a', b: '#ffe6b0', d: '#5a3a1c', dark: 0.35, seed: 4 }] },
  neptune: { orbit: { kind: 1.3, a: '#1c3fae', b: '#5a94f0', d: '#0e2470', air: '#6aa8ff', tilt: 0.5, seed: 8 }, ground: ['deep', { a: '#1c48b8', b: '#8ac0ff', d: '#081848', dark: 0.7, seed: 12 }] },
  io: { orbit: { kind: 4, a: '#d8b83a', b: '#f0dc7a', d: '#a03a14', air: '#e8c83a', tilt: 0.1, seed: 6 }, ground: ['land', { ev: 1.7, sky: '#020104', hor: '#2c1c10', g1: '#8a7420', g2: '#d0b848', haze: 0.10, rough: 0.7, lava: 1, hgt: 0.9, stars: 0.5, sc: '#ffeecc', sd: [-0.8, 0.4, -0.1], hot: 2, body: [0.1, 0.42, 0.3, 17], b1: '#a06a3c', b2: '#f0dcc0' }] },
  venus: { orbit: { kind: 2, a: '#c89a4c', b: '#f4dca0', d: '#fff2cc', air: '#ffd88a', tilt: 0.2, seed: 7 }, ground: ['land', { ev: 1.5, sky: '#7a3c08', hor: '#e08a28', g1: '#2c1808', g2: '#5a3414', haze: 0.6, rough: 0.45, hgt: 0.42, sc: '#ffb04a', sd: [0.1, 0.6, 1], hot: 2, lava: 0.25 }] },
  jupiter: { orbit: { kind: 1.4, a: '#a8643a', b: '#f0dcc0', d: '#c04a28', air: '#d8b890', tilt: 0.1, seed: 1 }, ground: ['deep', { a: '#a85a30', b: '#ffdcb0', d: '#3a1c10', dark: 0.55, seed: 21, bolt: 0.3 }] },
  sun: { orbit: { kind: 5, a: '#fff0b0', b: '#ff7a14', d: '#ff3a08', air: '#ff9a30', tilt: 0.1, seed: 2 }, ground: ['blaze', { a: '#fff0b8', b: '#ff7a18', d: '#d82c08', near: 0.55 }] },
};
const tint = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? rgb(v) : v]));
const orbit = (n, o = {}) => ({ c: [0.5, 0.4], r: 0.35, sun: LIGHT, spin: 0.6, stars: 0.8, ...tint(WORLD[n].orbit), ...o });
const place = (n, o = {}) => ({ t: 0, ev: 1.7, cam: [3.1, 0.55, 1], pitch: -0.08, seed: 1, ...tint(WORLD[n].ground[1]), ...o });

export function setup(X) {
  for (const [k, f] of Object.entries({ planet: PLANET, land: LAND, deep: DEEP, blaze: FIRE })) X.gpu.define(k, f);
}
export function portrait(X, name, key) {
  const [n, view] = name.split('-'), w = 1500, h = 2000, asp = [w / h, 1];
  if (view === 'orbit') X.gpu.paint(key, 'planet', orbit(n, { asp }), w, h);
  else X.gpu.paint(key, WORLD[n].ground[0], place(n, { asp, flip: 1 }), w, h);
}

// ---------------------------------------------------------------------------------------------- the three descents
const FULL = [16 / 9, 1];
const say = (X, x, y, label, value, col, a = 1, align = 'left') => {
  const T = X.T, c = T.c;
  c.save();
  c.globalAlpha = cl(a);
  c.shadowColor = '#000';
  c.shadowBlur = 18;
  T.font(34, 'Label'); T.txt(label, x, y, '#e8dcc4', align);
  T.font(104, 'Display'); T.txt(value, x, y + 104, col, align);
  c.restore();
};
/** Read-outs that run from one number to another. shot.gauges: [{ label, from, to, unit, start, end }] */
function gauges(X, t, shot) {
  (shot.gauges || []).forEach((g, i, A) => {
    const k = ss((t - (g.start || 0)) / ((g.end || shot.for) - (g.start || 0))), v = lerp(g.from, g.to, g.curve ? k ** g.curve : k), s = v.toLocaleString('en-US', { maximumFractionDigits: g.digits || 0, minimumFractionDigits: g.digits || 0 });
    const right = i === 1;
    say(X, right ? W - 92 : 92, A.length > 2 && i > 1 ? 560 : 300, g.label, `${s}${g.unit || ''}`, g.color || '#ffe9c4', ss((t - 0.2 - 0.15 * i) / 0.4) * shot.fade, right ? 'right' : 'left');
  });
}
const shade = (X, a) => X.T.rect(0, 0, W, H, al('#000000', a));

/** From orbit to the cloud tops: the planet grows until it is everything. */
export function approach(X, t, s) {
  const n = s.world, k = ss(t / s.for) ** 1.6, w = WORLD[n].orbit;
  X.gpu.pass('planet', X.gpu.scene, orbit(n, { asp: FULL, flip: 0, c: [lerp(0.62, 0.5, k), lerp(0.48, 0.5, k)], r: lerp(s.from || 0.2, s.to || 0.9, k) * (w.ring ? 0.6 : 1), spin: 0.6 + t * 0.05, stars: 1 }));
  gauges(X, t, s);
}
/** Down through the air of a world, then the ground. shot.land = second at which the ground appears. */
export function descent(X, t, s, fx) {
  const n = s.world, L = s.land ?? 1e9, g = X.gpu;
  if (t < L) {
    const k = t / Math.min(L, s.for);
    g.pass('deep', g.scene, { t: t * 5, asp: FULL, seed: 3, a: rgb(s.a || '#c88a3c'), b: rgb(s.b || '#ffe0a0'), d: rgb(s.d || '#5a2c0c'), dark: k * (s.dark ?? 0.6), fall: 0.5 * Math.sin(t * 0.8) * 0.2, bolt: s.bolts ? pulse(((t * 0.9) % 1) - 0.1, 0.25) * (rnd(Math.floor(t * 0.9)) > 0.4 ? 1.4 : 0) : 0 });
    fx.sh[0] += 0.0035 * k * Math.sin(t * 71); fx.sh[1] += 0.0035 * k * Math.cos(t * 83);
    const G = X.G.c; // air rushing past
    G.save(); G.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 40; i++) { const x = W * rnd(i * 3), y = H * (1.1 - ((rnd(i) + t * (0.9 + rnd(i * 5))) % 1.2)), l = 60 + 200 * rnd(i * 7); X.G.line([[x, y], [x + (x - W / 2) * 0.06, y + l]], al(s.b || '#ffe0a0', 0.16), 1 + 2 * rnd(i * 9)); }
    G.restore();
  } else {
    const d = t - L;
    g.pass('land', g.scene, place(n, { asp: FULL, t, cam: [3.1 + d * 0.03, 0.55 + 1.6 * Math.exp(-d * 2.4), 1 + d * 0.08], pitch: -0.1 }));
    fx.sh[1] += 0.02 * Math.exp(-d * 6) * Math.sin(d * 80); fx.flash += 0.5 * Math.exp(-d * 8); fx.zb += 0.1 * Math.exp(-d * 6);
  }
  shade(X, 0.12);
  gauges(X, t, s);
}
/** A machine on the ground and the clock it is fighting. */
export function lander(X, t, s, fx) {
  const g = X.gpu, c = X.T.c, k = t / s.for, die = s.dies ? ss((t - s.dies) / 0.3) : 0;
  g.pass('land', g.scene, place(s.world, { asp: FULL, t, cam: [3.4 + t * 0.03, 0.6, 1.4 + t * 0.04], pitch: -0.06 }));
  c.save(); // the lander, a flat silhouette against the glow
  c.translate(W * 0.70, H * 0.80); c.scale(1.15, 1.15);
  c.fillStyle = '#0c0704'; c.strokeStyle = '#0c0704';
  c.beginPath(); c.ellipse(0, 0, 130, 24, 0, 0, 7); c.fill();
  c.lineWidth = 10; for (const x of [-90, -30, 30, 90]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x * 0.55, -80); c.stroke(); }
  c.beginPath(); c.arc(0, -130, 78, 0, 7); c.fill();
  c.fillRect(-120, -222, 240, 14); c.fillRect(-26, -330, 52, 120); c.fillRect(-92, -240, 184, 22);
  c.lineWidth = 5; c.beginPath(); c.moveTo(0, -330); c.lineTo(0, -400); c.moveTo(80, -120); c.lineTo(170, -60); c.stroke();
  c.restore();
  if (!die) orb(X.G.c, W * 0.70 + 30, H * 0.80 - 160, 26 + 10 * Math.sin(t * 6), '#8fd8ff', 0.8); // still talking
  orb(X.G.c, W * 0.70, H * 0.80 - 130, 300 * k, '#ff5a1a', 0.30 * k);
  if (die) { fx.glit += 0.9 * (1 - ss((t - s.dies) / 0.7)); fx.fadeb = 1 - 0.75 * die; }
  gauges(X, t, s);
}
/** A streak of fire: something hits an atmosphere at full speed. */
export function entry(X, t, s, fx) {
  const g = X.gpu, G = X.G.c, k = ss(t / s.for), x = lerp(W * 0.9, W * 0.46, k), y = lerp(H * 0.16, H * 0.56, k);
  g.pass('planet', g.scene, orbit(s.world, { asp: FULL, c: [0.5, 2.1 - 0.25 * k], r: 1.75, spin: 1.2 + t * 0.03, stars: 1 }));
  G.save(); G.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) { const a = -0.62 + (rnd(i) - 0.5) * 0.16, l = (300 + 900 * rnd(i * 3)) * (0.4 + k), o = (rnd(i * 5) - 0.5) * 60 * (1 + k); const gr = G.createLinearGradient(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l); gr.addColorStop(0, al(i % 3 ? '#ffb45a' : '#ffffff', 0.5)); gr.addColorStop(1, '#ff3a0800'); G.strokeStyle = gr; G.lineWidth = 2 + 7 * rnd(i * 7); G.beginPath(); G.moveTo(x + o * 0.3, y + o * 0.5); G.lineTo(x + Math.cos(a) * l + o, y + Math.sin(a) * l + o); G.stroke(); }
  G.restore();
  orb(G, x, y, 150 + 70 * k + 20 * Math.sin(t * 40), '#ffd08a', 1);
  fx.sh[0] += 0.006 * k * Math.sin(t * 90); fx.sh[1] += 0.006 * k * Math.cos(t * 77); fx.rays += 0.7 * k; fx.ca += 0.004 * k;
  gauges(X, t, s);
}
/** Falling toward a star behind a shield. */
export function dive(X, t, s, fx) {
  const g = X.gpu, c = X.T.c, k = ss(t / s.for);
  g.pass('blaze', g.scene, { asp: FULL, t: t * 1.6, near: lerp(s.from ?? 0.1, s.to ?? 0.95, k), ...tint(WORLD.sun.ground[1]), ...(s.near !== undefined ? { near: s.near } : {}) });
  fx.rays += 0.5 + 0.6 * k; fx.sh[0] += 0.002 * k * Math.sin(t * 60);
  if (s.probe !== false) { // the shield takes the light, the machine hides in its shadow
    c.save(); c.translate(W * 0.5 - 40 * k, H * 0.30 + 6 * Math.sin(t * 1.1)); c.rotate(0.18); c.scale(1.15, 1.15);
    c.fillStyle = '#0a0605'; c.beginPath(); c.ellipse(0, 40, 120, 20, 0, 0, 7); c.fill();
    c.fillRect(-46, -72, 92, 92); c.beginPath(); c.moveTo(-70, 26); c.lineTo(-40, -30); c.lineTo(40, -30); c.lineTo(70, 26); c.fill();
    c.strokeStyle = '#0a0605'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, -72); c.lineTo(0, -150); c.moveTo(-46, -40); c.lineTo(-130, -96); c.moveTo(46, -40); c.lineTo(130, -96); c.stroke();
    c.strokeStyle = '#fff2cc'; c.lineWidth = 5; c.beginPath(); c.ellipse(0, 46, 120, 18, 0, 0.1, Math.PI - 0.1); c.stroke();
    c.restore();
  }
  gauges(X, t, s);
}
/** A signal: alive, flat, or coming back. shot.dies / shot.back in seconds. */
export function signal(X, t, s, fx) {
  const g = X.gpu;
  g.clear(g.scene);
  g.pass('planet', g.scene, orbit(s.world, { asp: FULL, c: [0.82, 0.62], r: 0.12, spin: 1 + t * 0.02, stars: 1.4 }));
  const alive = s.back !== undefined ? ss((t - s.back) / 0.25) : 1 - ss((t - (s.dies ?? 1e9)) / 0.25), pts = [];
  for (let x = 0; x <= W; x += 6) { const u = x / W, f = Math.sin(u * 60 - t * 16) * Math.sin(u * 11 + t * 3) * Math.exp(-(((u - 0.5) * 2.6) ** 2)); pts.push([x, H * 0.46 + f * 170 * alive + (rnd(x + Math.floor(t * 30)) - 0.5) * 5]); }
  X.G.line(pts, s.color || '#8ff0c0', 3.5);
  X.G.line(pts, al(s.color || '#8ff0c0', 0.25), 12);
  if (s.back !== undefined && t > s.back) { fx.flash += 0.5 * Math.exp(-(t - s.back) * 7); fx.rays += 0.6 * Math.exp(-(t - s.back)); }
  gauges(X, t, s);
}
