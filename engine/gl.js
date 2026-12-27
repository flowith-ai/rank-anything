// GPU core: HDR scene passes, bloom, film post. Everything is a pure function of time.
import {W,H,V,RES} from './util.js';
const VS=`#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
const NOISE=`
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float fbm3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`;
const HEAD=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;`+NOISE;
const FS={
bg:HEAD+`uniform vec3 col;uniform vec3 col2;uniform float t,energy,seed,mode;
float ridge(float x,float s,float k){return fbm3(vec2(x*k+s*17.,s*3.))*.34+.06*vn(vec2(x*k*6.+s,s));}
void main(){vec2 p=uv;p.x*=1.778;vec3 c=mix(vec3(.006,.009,.016),vec3(.014,.02,.034),uv.y);
 // sky glow behind the dial
 float d=length((p-vec2(.96,.56))*vec2(1.,1.15));c+=col*(.10+.22*energy)*exp(-d*d*3.2);
 // stars
 vec2 sp=p*90.+vec2(seed*7.,0);vec2 si=floor(sp);float sr=h2(si);vec2 sf=fract(sp)-.5-(vec2(h2(si+3.),h2(si+9.))-.5)*.6;
 c+=vec3(.75,.85,1.)*smoothstep(.09,.0,length(sf))*step(.93,sr)*(.25+.35*sin(t*2.+sr*90.))*smoothstep(.25,.8,uv.y);
 // light shafts from upper right
 vec2 q=p-vec2(1.55,1.25);float an=atan(q.x,-q.y);float sh=fbm3(vec2(an*7.+seed,t*.05));c+=col2*pow(sh,3.)*.28*smoothstep(1.9,.2,length(q));
 // drifting cloud layers
 float f=fbm(p*1.6+vec2(t*.035+seed,seed*2.-t*.01));float g=fbm(p*3.1+f*1.4+vec2(-t*.05,t*.02+seed));
 c+=mix(col,col2,.5)*pow(g,2.6)*(.16+.30*energy)*(.35+.65*smoothstep(1.,.0,uv.y));
 // three ink ridges with mist between
 for(int i=0;i<3;i++){float k=float(i);float y=ridge(p.x+t*(.004+.006*k),seed+k*3.7,1.3+k*.55)*(.95-.2*k)-.02-.05*k+.10*(2.-k);
  float m=smoothstep(.004,-.004,uv.y-y);vec3 rc=mix(vec3(.022,.030,.045)*(1.6-.5*k),col*.05,.35);
  c=mix(c,rc,m*.92);c+=col*.12*(.6+energy)*smoothstep(.09,0.,uv.y-y)*smoothstep(-.12,0.,uv.y-y)*fbm3(vec2(p.x*3.+t*.06+k*9.,uv.y*7.));}
 o=vec4(c,1);}`,
port:HEAD+`uniform sampler2D A,B;uniform vec4 ra,rb;uniform float p,mode,t,inn,line0,line1,flash,dim,key0,key1;uniform vec3 col;uniform vec2 sway;uniform float seed;
vec3 pick(sampler2D s,vec4 r,vec2 q,float ln,float ky){vec2 u=q*r.xy+r.zw;vec2 c=clamp(u,.002,.998);float out_=smoothstep(.0,.05,max(max(-u.x,u.x-1.),max(-u.y,u.y-1.)));
 vec3 x=texture(s,vec2(c.x,c.y)).rgb;vec3 bl=textureLod(s,clamp(u,.12,.88),7.).rgb;if(ky>.5){float mn=min(x.r,min(x.g,x.b));float k=smoothstep(.74,.95,mn);vec3 bd=mix(vec3(.05,.065,.09),col*.35+.03,smoothstep(1.,.0,length(q-vec2(380.,330.))/760.));x=mix(x,bd,k);bl=bd*2.;}
 if(ln>.5){float l=dot(x,vec3(.3,.59,.11));float bb=dot(textureLod(s,c,6.).rgb,vec3(.3,.59,.11));float ink=clamp((bb*1.0-l)*2.3,0.,1.2);ink=pow(ink,.85);x=mix(vec3(.018,.022,.03),vec3(1.0,.86,.62)*1.05,ink);x+=col*.05*(1.-ink);bl=vec3(.018,.022,.03);}
 else {float l=dot(x,vec3(.3,.59,.11));x=mix(vec3(l),x,.9);x=x*x*(3.-2.*x)*.35+x*.62;}
 return mix(x,bl*.22,out_);}
void main(){vec2 px=vec2(uv.x*1920.,(1.-uv.y)*1080.);vec2 q=px;
 float dep=exp(-pow(length((px-vec2(370.,400.))/vec2(330.,420.)),2.)*1.3);q-=sway*(dep-.35)*18.;
 float n=fbm(px/170.+seed*5.);float n2=vn(px/9.);
 float glitch=0.;vec2 qa=q,qb=q;float mixv=smoothstep(0.,1.,p);vec3 edge=vec3(0);
 if(p>0.&&p<1.){float e=sin(p*3.14159);
  if(mode<.5){float d=n*.8+n2*.08+(1.-uv.y)*.22;float th=p*1.25-.08;mixv=smoothstep(th+.012,th-.012,d);edge=mix(vec3(1.,.45,.12),col,.35)*smoothstep(.055,0.,abs(d-th))*3.2;}
  else if(mode<1.5){float row=floor(px.y/ (18.+30.*h1(seed)));float r=h1(row+floor(p*14.)*7.);qa.x+=(r-.5)*260.*e;qb.x+=(r-.5)*200.*e;mixv=step(1.-p*1.15,h1(row*3.1+1.));edge=col*step(.82,r)*e*.9;}
  else if(mode<2.5){float d=(px.x*.55+px.y)/1500.;float th=p*1.35-.12;mixv=smoothstep(th+.004,th-.004,d);edge=vec3(1.,.95,.85)*smoothstep(.05,0.,abs(d-th))*3.5+col*smoothstep(.2,0.,abs(d-th));}
  else {float r=length(px-vec2(370.,420.))/900.;float th=p*1.3-.05;float w=(r-th);qa+=normalize(px-vec2(370.,420.))*sin(w*60.)*20.*exp(-w*w*60.);qb+=normalize(px-vec2(370.,420.)+.01)*sin(w*60.)*14.*exp(-w*w*60.);mixv=smoothstep(th+.01,th-.01,r+n*.05);edge=col*smoothstep(.06,0.,abs(r+n*.05-th))*3.;}
 }
 vec3 a=pick(A,ra,qa,line0,key0),b=pick(B,rb,qb,line1,key1);vec3 c=mix(a,b,mixv)+edge;
 // panel mask: torn brush edge on the right, sinks at the bottom
 float w=742.+90.*(n-.5)+26.*(n2-.5)-px.y*.05;float m=smoothstep(w,w-120.*(.4+n),px.x);
 float reveal=smoothstep(inn*1.35-.02,inn*1.35-.22,1.-(1.-uv.x*2.2)*.0-(1.-n)*.55-.35*uv.x*2.);
 m*=inn>=1.?1.:clamp(1.-smoothstep(inn*1.5-.25,inn*1.5,uv.x*2.1*.6+n*.55),0.,1.);
 c*=mix(1.,.10,smoothstep(690.,1060.,px.y));c*=mix(.55,1.,smoothstep(-20.,190.,px.x));c*=mix(1.,.30,smoothstep(420.,60.,length((px-vec2(90.,90.))*vec2(1.,1.35))));
 float rim=smoothstep(130.,0.,abs(px.x-w+60.))*m;c+=col*rim*.10;
 c+=flash*mix(vec3(1.),col,.4);
 o=vec4(c*dim,1.)*m;}`,
fire:HEAD+`uniform vec2 P[6];uniform vec2 ctr;uniform vec3 col,col2;uniform float t,power,fill,R;
float seg(vec2 p,vec2 a,vec2 b){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h);}
void main(){vec2 p=vec2(uv.x*1920.,(1.-uv.y)*1080.);vec2 r=p-ctr;if(length(r)>R*2.6){o=vec4(0);return;}
 vec2 w=vec2(fbm3(p/60.+vec2(0,t*2.2)),fbm3(p/60.+vec2(7.,t*2.2)))-.45;vec2 q=p+w*52.*power+vec2(0,1)*0.;
 float d=1e5,s=1.;for(int i=0,j=5;i<6;j=i,i++){d=min(d,seg(q,P[i],P[j]));vec2 a=P[i],b=P[j];bool c1=q.y>=a.y,c2=q.y<b.y,c3=(b.x-a.x)*(q.y-a.y)>(b.y-a.y)*(q.x-a.x);if((c1&&c2&&c3)||(!c1&&!c2&&!c3))s=-s;}
 float ins=s<0.?1.:0.;vec3 c=vec3(0);
 float up=0.;for(int k=1;k<5;k++){vec2 z=q+vec2(0,float(k)*20.*power);float dd=1e5;for(int i=0,j=5;i<6;j=i,i++)dd=min(dd,seg(z,P[i],P[j]));up+=smoothstep(26.,0.,dd)*(1.-float(k)/6.);}
 float fl=fbm(vec2(p.x/34.,p.y/52.+t*3.4));float fire=up*smoothstep(.36,.75,fl)*power;
 c+=mix(col,vec3(1.,.85,.5),clamp(fire*.6,0.,1.))*fire*1.5;
 c+=col*smoothstep(34.,0.,d)*.5*(.4+power)+vec3(1.,.95,.9)*smoothstep(5.,0.,d)*.9;
 float g=1.-clamp(length(r)/(R*1.4),0.,1.);float pl=fbm3(p/46.-vec2(t*.4,t*.9));
 c+=ins*fill*(col*(.16+.55*pl*pl)+col2*.25*pow(1.-g,2.)*pl)*(1.+.8*power);
 o=vec4(c*smoothstep(R*2.6,R*2.,length(r)),1);}`,
film:HEAD+`uniform sampler2D A;uniform vec4 cr;uniform vec3 lift,gam,gain,tint;uniform float sat,exposure,con,t,fade,vig,mir,key;uniform vec4 fog;
void main(){vec2 u=(uv-.5)*cr.xy+.5+cr.zw;if(mir>.5)u.x=1.-u.x;vec3 c=texture(A,vec2(u.x,1.-u.y)).rgb;c=pow(c,vec3(2.2))*exposure;
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(c,l*tint*1.6,.0+.0);
 c=pow(max(c,0.),vec3(con))*gain+lift;c=pow(max(c,0.),1./gam);
 vec3 sh=tint*l;c=mix(c,sh,smoothstep(.5,.0,l)*.35);
 if(fog.w>0.){vec2 p=uv*vec2(1.778,1.);float f=fbm(p*2.2+vec2(t*.09,t*.02));f=smoothstep(.3,.95,f+fbm(p*4.+f-vec2(t*.13,0.))*.35);c=mix(c,fog.rgb,f*fog.w);}
 vec2 v=(uv-.5)*vec2(1.,.8);c*=1.-vig*smoothstep(.18,.62,length(v));float a=key>.5?clamp(l*3.,0.,1.):1.;o=vec4(max(c,0.)*fade,a*fade);}`,
strip:HEAD+`uniform sampler2D A;uniform vec4 r;uniform vec3 bx,col,row;uniform float lum,key,line,cut;
void main(){vec2 p=vec2(uv.x*1920.,(1.-uv.y)*1080.);float cx=bx.x-(p.y-(row.z>0.?row.z:540.))*bx.z;float d=abs(p.x-cx)-bx.y*.5;if(d>3.||(row.y>0.&&(p.y<row.x||p.y>row.y))){o=vec4(0);return;}vec2 u=p*r.xy+r.zw;vec2 c=clamp(u,.002,.998);float ou=smoothstep(0.,.05,max(max(-u.x,u.x-1.),max(-u.y,u.y-1.)));
 vec3 x=texture(A,c).rgb;float l=dot(x,vec3(.3,.59,.11));if(line>.5){float bb=dot(textureLod(A,c,6.).rgb,vec3(.3,.59,.11));float ink=clamp((bb-l)*2.3,0.,1.);x=mix(vec3(.02),vec3(1.,.86,.62),ink);}if(key>.5){float k=smoothstep(.74,.95,min(x.r,min(x.g,x.b)));x=mix(x,vec3(.05,.06,.08),k);}
 x=mix(vec3(l),x,.55);x=mix(x,x*col*1.5,.35);x=mix(x,textureLod(A,clamp(u,.12,.88),7.).rgb*.18,ou);x*=lum;float ed=smoothstep(4.,0.,abs(d+2.));x+=col*ed*(.35+lum*.8);x*=mix(1.,.35,smoothstep(row.y>0.?mix(row.x,row.y,.65):700.,row.y>0.?row.y:1080.,p.y));o=vec4(x,1.)*smoothstep(2.,-1.,d);}`,
slash:HEAD+`uniform float t,open;uniform vec3 col;void main(){vec2 p=vec2(uv.x*1920.,(1.-uv.y)*1080.);float s=(p.y-(540.+(960.-p.x)*.315))/1.05;float g=open*560.;vec3 c=abs(s)<g?col*(.75+.5*fbm3(p/300.+t*.2)):vec3(.004,.005,.008);float ht=step(.62,fract((p.x+p.y)*.03)*fract((p.x-p.y)*.03)*3.);c*=mix(1.,.72,ht*step(abs(s),g));c+=vec3(1.,.9,.8)*smoothstep(7.,0.,abs(abs(s)-g));o=vec4(c,1);}`,
mist:HEAD+`uniform float t,a;uniform vec3 col;void main(){vec2 p=uv*vec2(1.778,1.);float f=fbm(p*1.7+vec2(t*.10,t*.015));f=smoothstep(.34,.95,f+fbm(p*3.3+f-vec2(t*.15,0.))*.35);float g=f*a*mix(1.,.45,smoothstep(.2,.8,uv.y));o=vec4(col*g,g);}`,
tex:HEAD+`uniform sampler2D A;uniform float k,a;void main(){vec4 c=texture(A,vec2(uv.x,1.-uv.y));o=vec4(c.rgb*k,c.a)*a;}`,
quad:`#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D A;uniform float k,a;void main(){o=texture(A,uv)*vec4(vec3(k),1.)*a;}`,
down:HEAD+`uniform sampler2D A;uniform vec2 px;uniform float th;void main(){vec3 s=vec3(0);s+=texture(A,uv).rgb*.25;for(int i=0;i<4;i++){vec2 d=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);s+=texture(A,uv+d*px).rgb*.125;s+=texture(A,uv+d*px*2.*vec2(float(i&1),1.-float(i&1))).rgb*.0625;}
 if(th>0.){float l=max(s.r,max(s.g,s.b));s*=smoothstep(th,th+.9,l);}o=vec4(s,1);}`,
up:HEAD+`uniform sampler2D A;uniform vec2 px;uniform float k;void main(){vec3 s=texture(A,uv).rgb*.2;for(int i=0;i<8;i++){float a=float(i)*.7854;s+=texture(A,uv+vec2(cos(a),sin(a))*px*1.6).rgb*.1;}o=vec4(s*k,1);}`,
post:HEAD+`uniform sampler2D A,B0,T;uniform float t,ca,zb,flash,grain,vig,bloom,lb,fadeb,rot,zoom,inv,rays,glit;uniform vec2 sh,zc;uniform vec3 fcol;uniform vec4 rip,rip2;
float gn(vec2 q,float s){uvec3 v=uvec3(uvec2(q),uint(s));v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;return float(v.x>>8u)/16777216.-float(v.y>>8u)/16777216.;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec2 rpl(vec2 q,vec4 r){if(r.w<=0.)return q;vec2 v=(q-r.xy)*vec2(1.778,1.);float L=length(v),w=L-r.z;return q-v/max(L,1e-4)/vec2(1.778,1.)*r.w*exp(-w*w*70.)*(1.+w*6.);}
vec2 warp(vec2 u){vec2 q=u-.5;q.x*=1.778;float c=cos(rot),s=sin(rot);q=mat2(c,s,-s,c)*q/zoom;q.x/=1.778;q+=.5+sh;q=rpl(rpl(q,rip),rip2);if(glit>0.){float r=floor(u.y*46.);float k=h1(r+floor(t*30.)*13.);q.x+=step(1.-glit*.55,k)*(h1(k*91.)-.5)*.16*glit;}return q;}
vec3 S(vec2 u){vec2 d=(u-.5);vec3 c;c.r=texture(A,u+d*ca).r;c.g=texture(A,u).g;c.b=texture(A,u-d*ca).b;return c;}
void main(){vec2 u=warp(uv);vec3 c=vec3(0);if(zb>.001){float w=0.;float j=h2(uv*vec2(1920.,1080.)+t);for(int i=0;i<14;i++){float k=(float(i)+j)/14.;vec2 v=mix(u,zc,k*zb);float g=1.-k*.6;c+=S(v)*g;w+=g;}c/=w;}else c=S(u);
 vec3 b=texture(B0,u).rgb;c+=b*bloom;
 if(rays>0.){vec3 r=vec3(0);for(int i=0;i<24;i++){vec2 v=mix(u,zc,float(i)/24.*.55);r+=texture(B0,v).rgb*(1.-float(i)/24.);}c+=r/24.*rays;}
 c=aces(c*1.02);float bar=lb*.5*BARK;if(uv.y<bar||uv.y>1.-bar)c=vec3(0);{vec2 v=uv-.5;c*=1.-vig*smoothstep(.25,.85,length(v*vec2(1.05,.95)));}vec4 x=texture(T,vec2(u.x,1.-u.y));c=c*(1.-x.a)+x.rgb;
 if(inv>0.){float l=dot(c,vec3(.3,.59,.11));vec3 iv=vec3(smoothstep(.62,.18,l));iv=mix(vec3(.75,.02,.03),vec3(1.,.97,.92),iv);c=mix(c,iv,inv);}
 {float ib=(uv.y<bar||uv.y>1.-bar)?0.:1.;float ff=clamp(flash,0.,1.)*ib;c=min(c*(1.+2.4*ff),1.);c=mix(c,fcol,pow(ff,3.));}
 vec2 gp=uv*vec2(1920.,1080.);float gs=floor(t*24.)+7.;float g=(gn(gp,gs)*.55+gn(floor(gp*.5),gs+99.)*.6)*.62;c+=g*grain*(1.-.5*dot(c,vec3(.33)));
 c*=fadeb;o=vec4(c,1);}`
};
const PV=`#version 300 es
precision highp float;uniform vec4 Bu[10];uniform vec4 Bc[10];uniform float Bs[10];uniform float t,ps;uniform int NB,per;uniform vec4 amb;uniform vec3 acol;out vec4 c;flat out float kind;out float rr;
float h(float n){return fract(sin(n*91.345)*47453.5453);}
void main(){int id=gl_VertexID;float f=float(id);vec2 p=vec2(-9);float sz=0.;c=vec4(0);kind=0.;rr=h(f*1.7);
 if(id<NB*per){int b=id/per;float i=float(id%per)+float(b)*7919.;float a=t-Bu[b].z;float life=.5+1.5*h(i*2.1);float pw=Bu[b].w;
  if(a>=0.&&a<life){float an=h(i)*6.2832;float v=(80.+pow(h(i*3.3),2.2)*1500.)*pw;float dr=1.-exp(-a*3.6);vec2 d=vec2(cos(an),sin(an));vec2 o0=Bu[b].xy+d*Bs[b]*(.75+.3*h(i*7.7));
   p=o0+d*v*dr*.42+vec2(sin(i+a*4.)*10.,60.*a*a*(h(i*5.)-.25));float k=1.-a/life;sz=(1.6+5.5*pow(h(i*9.1),5.))*(.4+k)*(.7+.5*pw);c=vec4(mix(Bc[b].rgb,vec3(1.,.95,.85),pow(k,5.)),k*k*1.9);}
 }else{float i=f-float(NB*per);if(i<amb.x){float sp=.35+h(i*3.7);float y=fract(h(i*1.3)-t*.045*sp*amb.y);float x=h(i*2.9)+.03*sin(t*.7*sp+i);p=vec2(x*1920.,(y*1.2-.1)*1080.);float dp=pow(h(i*6.1),4.);sz=1.3+7.*dp;float tw=.55+.45*sin(t*3.*sp+i*4.);c=vec4(acol,tw*amb.z*(1.-.75*dp)*smoothstep(0.,.15,y)*smoothstep(1.,.7,y));kind=dp;}}
 gl_Position=vec4(p.x/960.-1.,1.-p.y/540.,0,1);gl_PointSize=max(sz*ps,0.);if(c.a<=0.)gl_Position=vec4(9);}`;
// The shaders are written for 1920 x 1080. A tall film swaps the sizes and moves what has a fixed place.
const TALL = {
  bg: [['vec2(.96,.56)', 'vec2(.281,.385)'], ['vec2(1.55,1.25)', 'vec2(.56,1.12)']],
  port: [['vec2(370.,400.))/vec2(330.,420.)', 'vec2(450.,340.))/vec2(420.,420.)'], ['vec2(370.,420.)', 'vec2(450.,340.)'], ['vec2(380.,330.)', 'vec2(450.,330.)'],
    ['float w=742.+90.*(n-.5)+26.*(n2-.5)-px.y*.05;float m=smoothstep(w,w-120.*(.4+n),px.x);', 'float w=800.+110.*(n-.5)+26.*(n2-.5);float m=smoothstep(w,w-190.*(.4+n),px.y);'],
    ['uv.x*2.1*.6+n*.55', 'px.y/900.*.6+n*.55'], ['smoothstep(690.,1060.,px.y)', 'smoothstep(400.,760.,px.y)'], ['abs(px.x-w+60.)', 'abs(px.y-w+70.)'],
    ['c+=flash*mix', 'c*=mix(1.,.30,smoothstep(620.,930.,px.x)*smoothstep(900.,700.,px.y));c+=flash*mix']],
  strip: [['*.18,ou)', '*.5,ou)']],
  slash: [['*.315', '*.40'], ['open*560.', 'open*760.']],
};
const SWAP = { '1920.': '1080.', '1080.': '1920.', '960.': '540.', '540.': '960.', '1.778': '.5625' };
export const size = (s, k) => {
  s = s.replaceAll('BARK', V ? '0.' : '(1.-1.7778/2.39)');
  if (!V) return s;
  for (const [a, b] of TALL[k] || []) { if (!s.includes(a)) throw Error(`tall ${k}: ${a}`); s = s.replaceAll(a, b); }
  return s.replace(/(?<![\d.])(1920\.|1080\.|960\.|540\.|1\.778)(?!\d)/g, (m) => SWAP[m]);
};
const PF=`#version 300 es
precision highp float;in vec4 c;in float rr;flat in float kind;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);float a=smoothstep(.5,.05,d);o=vec4(c.rgb*c.a*a*2.,1);}`;

export class GPU{
 constructor(cv){this.cv=cv;const g=this.g=cv.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});if(!g.getExtension('EXT_color_buffer_float'))throw Error('float');g.getExtension('OES_texture_float_linear');
  this.vao=g.createVertexArray();g.bindVertexArray(this.vao);this.P={};for(const k in FS)this.P[k]=this.prog(VS,size(FS[k],k),k);this.P.pt=this.prog(size(PV,'pt'),PF,'pt');
  const FW=cv.width,FH=cv.height;this.scene=this.fbo(FW,FH);this.half=this.fbo(FW>>1,FH>>1);this.bl=[];let w=FW>>1,h=FH>>1;for(let i=0;i<7;i++){this.bl.push(this.fbo(w,h));w=Math.max(4,w>>1);h=Math.max(4,h>>1);}
  this.txG=this.tex2();this.txT=this.tex2();this.img=new Map();g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);}
 prog(v,f,n){const g=this.g,mk=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw Error(n+': '+g.getShaderInfoLog(x));return x};const p=g.createProgram();g.attachShader(p,mk(g.VERTEX_SHADER,v));g.attachShader(p,mk(g.FRAGMENT_SHADER,f));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(n+g.getProgramInfoLog(p));const u={},c=g.getProgramParameter(p,g.ACTIVE_UNIFORMS);for(let i=0;i<c;i++){const a=g.getActiveUniform(p,i);u[a.name.replace('[0]','')]={l:g.getUniformLocation(p,a.name),t:a.type,s:a.size};}return{p,u};}
 tex2(){const g=this.g,x=g.createTexture();g.bindTexture(g.TEXTURE_2D,x);for(const[k,v]of[[g.TEXTURE_MIN_FILTER,g.LINEAR],[g.TEXTURE_MAG_FILTER,g.LINEAR],[g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE],[g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE]])g.texParameteri(g.TEXTURE_2D,k,v);return x;}
 fbo(w,h){const g=this.g,t=this.tex2();g.texStorage2D(g.TEXTURE_2D,1,g.RGBA16F,w,h);const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);return{f,t,w,h};}
 image(key,src,mip=true){const g=this.g;let x=this.img.get(key);if(!x&&src){x=this.tex2();g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);if(mip){g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);}x.w=src.width;x.h=src.height;this.img.set(key,x);}return x;}
 stream(slot,src){const g=this.g;this['s'+slot]??=this.tex2();g.bindTexture(g.TEXTURE_2D,this['s'+slot]);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src);return this['s'+slot];}
 canvas(tex,cv){const g=this.g;g.bindTexture(g.TEXTURE_2D,tex);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,cv);}
 run(name,target,u,blend){const g=this.g,P=this.P[name];g.useProgram(P.p);g.bindFramebuffer(g.FRAMEBUFFER,target?target.f:null);g.viewport(0,0,target?target.w:this.cv.width,target?target.h:this.cv.height);
  if(blend==='add'){g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);}else if(blend==='over'){g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);}else g.disable(g.BLEND);
  let unit=0;for(const k in P.u){const v=u[k],d=P.u[k];if(v===undefined){if(d.t!==g.SAMPLER_2D)this.set(d,0);continue;}if(d.t===g.SAMPLER_2D){g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,v);g.uniform1i(d.l,unit++);}else this.set(d,v);}g.activeTexture(g.TEXTURE0);}
 set(d,v){const g=this.g;switch(d.t){case g.FLOAT:d.s>1?g.uniform1fv(d.l,v||new Float32Array(d.s)):g.uniform1f(d.l,+v);break;case g.INT:g.uniform1i(d.l,v|0);break;case g.FLOAT_VEC2:g.uniform2fv(d.l,v||new Float32Array(2*d.s));break;case g.FLOAT_VEC3:g.uniform3fv(d.l,v||[0,0,0]);break;case g.FLOAT_VEC4:g.uniform4fv(d.l,v||new Float32Array(4*d.s));break;}}
 /** Add a fragment pass of your own. `body` gets uv, o, fbm(), vn(), h1(), h2() for free. */
 define(name,body){if(this.P[name])throw Error(`pass "${name}" already exists`);this.P[name]=this.prog(VS,size(HEAD+body,name),name);}
 /** Run a pass once into a texture that can be used like a loaded picture. */
 paint(key,name,u,w,h){const g=this.g;let x=this.img.get(key);if(x)return x;x=this.tex2();g.texStorage2D(g.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,g.RGBA8,w,h);const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,x,0);this.pass(name,{f,t:x,w,h},u);g.bindTexture(g.TEXTURE_2D,x);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.deleteFramebuffer(f);x.w=w;x.h=h;this.img.set(key,x);return x;}
 pass(name,target,u,blend){this.run(name,target,u,blend);this.g.drawArrays(this.g.TRIANGLES,0,3);}
 clear(t,c=[0,0,0,1]){const g=this.g;g.bindFramebuffer(g.FRAMEBUFFER,t.f);g.clearColor(...c);g.clear(g.COLOR_BUFFER_BIT);}
 particles(t,bursts,amb,acol){const g=this.g,B=bursts.slice(-10),per=2600;const bu=new Float32Array(40),bc=new Float32Array(40),bs=new Float32Array(10);B.forEach((b,i)=>{bu.set([b.x,b.y,b.t,b.p],i*4);bc.set([...b.c,1],i*4);bs[i]=b.r||0;});
  this.run('pt',this.scene,{Bu:bu,Bc:bc,Bs:bs,t,ps:RES.k,NB:B.length,per,amb:[amb,1,.5,0],acol},'add');g.drawArrays(g.POINTS,0,B.length*per+amb);}
 post(u){const g=this.g;let src=this.scene;for(let i=0;i<this.bl.length;i++){const b=this.bl[i];this.pass('down',b,{A:src.t,px:[1/src.w,1/src.h],th:i===0?.92:0});src=b;}
  for(let i=this.bl.length-1;i>0;i--)this.pass('up',this.bl[i-1],{A:this.bl[i].t,px:[1/this.bl[i].w,1/this.bl[i].h],k:.82},'add');
  this.pass('post',null,{A:this.scene.t,B0:this.bl[0].t,T:this.txT,...u});}
}
export const hex=h=>{const n=parseInt(h.slice(1),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255].map(x=>x**2.2);};
