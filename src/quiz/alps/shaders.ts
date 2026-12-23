// GLSL for the mountain. Units are metres; x is east, z is south, y is height above sea.
export const QUAD_VS = /* glsl */ `out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

/** Sky lookup: a small texture holding the sky for this height and sun, by direction. */
export const SKY_LIB = /* glsl */ `
uniform sampler2D tSky; uniform vec3 uSun; uniform vec3 uSunCol;
vec2 skyUV(vec3 d){
  float el=asin(clamp(d.y,-1.,1.)); float v=.5+.5*sign(el)*sqrt(abs(el)/1.5707963);
  vec2 a=normalize(d.xz+1e-5), b=normalize(uSun.xz+1e-5);
  return vec2(acos(clamp(dot(a,b),-1.,1.))/3.14159265, v);
}
vec3 skyAt(vec3 d){ return texture(tSky,skyUV(d)).rgb; }
// Haze between the eye and a point: colour of the air in that direction, thicker low down.
uniform float uHaze, uMist, uMistTop;
vec4 airTo(vec3 cam, vec3 p){
  vec3 v=p-cam; float d=length(v); vec3 dir=v/d;
  float H=2600., ya=cam.y/H, yb=p.y/H, dy=yb-ya;
  float dens=abs(dy)<1e-3?exp(-ya):(exp(-ya)-exp(-yb))/dy;
  vec3 tau=vec3(.55,1.05,2.1)*1.9e-5*uHaze*d*dens*2.6;
  float M=90., ma=clamp((cam.y-uMistTop)/M,-1.5,30.), mb=clamp((p.y-uMistTop)/M,-1.5,30.), md=mb-ma;
  float mist=uMist*1.6e-4*d*(abs(md)<1e-3?exp(-ma):(exp(-ma)-exp(-mb))/md);
  vec3 T=exp(-tau); float Tm=exp(-mist);
  vec3 hd=normalize(vec3(dir.x,max(dir.y,0.)*.4+.035,dir.z));
  vec3 col=skyAt(hd);
  float t=dot(T,vec3(.333))*Tm;
  // rgb: light added; a: how much of the point still shows
  vec3 mc=mix(col,skyAt(vec3(0.,1.,.001))*1.5,.65); return vec4(col*(1.-T)*Tm+mc*(1.-Tm),t);
}
`;

export const SKYLUT_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform vec3 uSun; uniform float uObs;
const float RG=6360e3, RT=6460e3; const vec3 BR=vec3(5.802,13.558,33.1)*1e-6; const float BM=3.996e-6, BME=4.44e-6; const vec3 BO=vec3(.65,1.881,.085)*1e-6;
float hit(vec3 p, vec3 d, float r){ float b=dot(p,d), c=dot(p,p)-r*r, h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
float hitN(vec3 p, vec3 d, float r){ float b=dot(p,d), c=dot(p,p)-r*r, h=b*b-c; return h<0.?-1.:-b-sqrt(h); }
vec3 dens(float h){ return vec3(exp(-h/8e3), exp(-h/1.2e3), max(0.,1.-abs(h-25e3)/15e3)); }
vec3 ext(vec3 q){ return BR*q.x+BME*q.y+BO*q.z; }
vec3 sunT(vec3 p){
  float g=hitN(p,uSun,RG); float s=hit(p,uSun,RT)/10.; vec3 q=vec3(0.);
  for(int i=0;i<10;i++) q+=dens(length(p+uSun*s*(float(i)+.5))-RG)*s;
  float hor=dot(normalize(p),uSun)+sqrt(max(0.,1.-RG*RG/dot(p,p)));
  return exp(-ext(q))*smoothstep(-.02,.012,hor);
}
void main(){
  float az=vUv.x*3.14159265, e=(vUv.y-.5)*2.; float el=sign(e)*e*e*1.5707963;
  float sa=atan(uSun.z,uSun.x); vec3 d=vec3(cos(el)*cos(sa+az),sin(el),cos(el)*sin(sa+az));
  vec3 p=vec3(0.,RG+uObs,0.); float g=hitN(p,d,RG); float L=g>0.?g:hit(p,d,RT);
  float mu=dot(d,uSun), pr=.0596831*(1.+mu*mu), gg=.78; float pm=.1193662*(1.-gg*gg)*(1.+mu*mu)/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu,1.5));
  vec3 T=vec3(1.), S=vec3(0.); float prev=0.;
  for(int i=0;i<28;i++){
    float t=L*pow((float(i)+1.)/28.,2.); float ds=t-prev; vec3 q=p+d*(prev+ds*.5); prev=t;
    vec3 de=dens(length(q)-RG), ex=ext(de), st=sunT(q);
    vec3 ms=mix(vec3(.05,.07,.11),vec3(.09),.3)*(st*.8+.2*sunT(q+vec3(0.,9e3,0.)));
    vec3 sc=(BR*de.x*pr+BM*de.y*pm)*st+(BR*de.x+BM*de.y)*ms;
    vec3 tr=exp(-ex*ds); S+=T*sc*(1.-tr)/max(ex,vec3(1e-12)); T*=tr;
  }
  if(g>0.) S+=T*.02*sunT(p);
  o=vec4(S*20.+vec3(.0016,.0034,.0085)*(.6+.4*max(d.y,0.)),1.);
}`;

const LEVELS_LIB = /* glsl */ `
uniform vec3 uLv[5];
vec2 lvUV(vec2 p,int l){ return (p-uLv[l].xy)/uLv[l].z+.5; }
float lvEdge(vec2 u){ vec2 e=min(u,1.-u); return min(e.x,e.y); }
void pick(vec2 p, int from, out int l, out float w){
  l=4; w=1.;
  for(int i=from;i<4;i++){ float e=lvEdge(lvUV(p,i)); if(e>.004){ l=i; w=smoothstep(.004,.07,e); return; } }
}`;
const HEIGHT_LIB = LEVELS_LIB + /* glsl */ `
uniform highp sampler2DArray tHgt; uniform float uHn;
float hL(vec2 p,int l){
  vec2 u=lvUV(p,l)*uHn-.5; u=clamp(u,vec2(0.),vec2(uHn-1.001)); ivec2 i=ivec2(u); vec2 f=u-vec2(i);
  float a=texelFetch(tHgt,ivec3(i,l),0).r,b=texelFetch(tHgt,ivec3(i+ivec2(1,0),l),0).r,c=texelFetch(tHgt,ivec3(i+ivec2(0,1),l),0).r,d=texelFetch(tHgt,ivec3(i+ivec2(1,1),l),0).r;
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
float hgt(vec2 p,int from){ int l; float w; pick(p,from,l,w); float h=hL(p,l); if(w<1.&&l<4) h=mix(hL(p,l+1),h,w); return h; }`;

/** Shadows cast by the land itself, worked out per texel by walking toward the sun. */
export const SHADOW_FS = /* glsl */ `
precision highp sampler2DArray; in vec2 vUv; out vec4 o; uniform vec3 uSun; uniform int uLayer;
${HEIGHT_LIB}
void main(){
  vec2 p=(vUv-.5)*uLv[uLayer].z+uLv[uLayer].xy; float r=uLv[uLayer].z/uHn, h=hL(p,uLayer)+r*.25;
  vec2 dir=uSun.xz/max(length(uSun.xz),1e-4); float sl=uSun.y/max(length(uSun.xz),1e-4);
  float d=r*1.4, vis=1.; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); d*=1.+j*.12;
  for(int i=0;i<58;i++){
    float ray=h+sl*d-d*d*7.8e-8; if(ray>4560.||d>5.5e4) break;
    float t=hgt(p+dir*d,uLayer); vis=min(vis,.5+(ray-t)/(d*.022+r*.15)); if(vis<0.) break; d*=1.17;
  }
  o=vec4(smoothstep(0.,1.,vis));
}`;

export const TERRAIN_VS = /* glsl */ `
precision highp sampler2DArray; in vec4 aP; // x, z, size, far edge of this detail ring
uniform vec3 uCam; uniform float uGrid; out vec3 vP; out float vD; flat out vec3 vAmb;
${HEIGHT_LIB}
${SKY_LIB}
void main(){
  vec2 g=position.xz/uGrid; vec2 p=aP.xy+g*aP.z; float h=hgt(p,0);
  float d=distance(vec3(p.x,h,p.y),uCam); float m=clamp((d/aP.w-.72)/.24,0.,1.);
  vec2 odd=mod(position.xz,2.)/uGrid; p-=odd*aP.z*m; h=hgt(p,0);
  // skirts hang down so no gaps show between tiles
  h-=position.y*aP.z*.06;
  vP=vec3(p.x,h,p.y); vec2 q=p-uCam.xz; vD=distance(vP,uCam); 
  vAmb=(skyAt(vec3(0.,1.,.001))*1.4+skyAt(normalize(vec3(1.,.5,0.)))+skyAt(normalize(vec3(-1.,.5,0.)))+skyAt(normalize(vec3(0.,.5,1.)))+skyAt(normalize(vec3(0.,.5,-1.))))/5.4;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP-vec3(0.,dot(q,q)*7.8e-8,0.),1.);
}`;

export const TERRAIN_FS = /* glsl */ `
precision highp sampler2DArray; in vec3 vP; in float vD; flat in vec3 vAmb; out vec4 o;
uniform vec3 uCam; uniform sampler2DArray tCol,tNrm,tShd; uniform sampler2D tNoise; uniform float uSnow,uTime,uNight,uDetail; uniform vec3 uTown; uniform vec4 uLamp;
${LEVELS_LIB}
${SKY_LIB}
vec4 lay(sampler2DArray t, vec2 p, int l, float w, vec2 dx, vec2 dy){
  float s=1./uLv[l].z; vec4 a=textureGrad(t,vec3(lvUV(p,l),l),dx*s,dy*s);
  if(w<1.&&l<4){ s=1./uLv[l+1].z; a=mix(textureGrad(t,vec3(lvUV(p,l+1),l+1),dx*s,dy*s),a,w); } return a;
}
void main(){
  vec2 p=vP.xz; vec2 dx=dFdx(p), dy=dFdy(p); int l; float w; pick(p,0,l,w);
  vec4 nt=lay(tNrm,p,l,w,dx,dy); vec3 N; N.xz=(nt.xy-.5)*2.03; N.y=sqrt(max(.02,1.-dot(N.xz,N.xz))); N=normalize(N);
  vec3 c=lay(tCol,p,l,w,dx,dy).rgb; c*=c; float ao=nt.z; ao*=ao; float shd=lay(tShd,p,l,w,dx,dy).r;
  vec3 V=(uCam-vP)/vD;
  float n1=texture(tNoise,p/2300.).r, n2=texture(tNoise,p/310.+.3).r, n3=texture(tNoise,p/47.).r;
  // close-up rock: the survey stops at about a metre, so noise carries on from there
  float near=uDetail*exp(-vD/2200.); float steep=smoothstep(.86,.55,N.y);
  vec3 Nf=N; float crack=.5;
  if(near>.01){
    vec3 q=vP; q.y+=q.x*.22; vec3 bw=pow(abs(N),vec3(3.)); bw/=bw.x+bw.y+bw.z;
    vec3 a=texture(tNoise,q.zy*vec2(1.,2.2)/90.).rgb*bw.x+texture(tNoise,q.xz/90.).rgb*bw.y+texture(tNoise,q.xy*vec2(1.,2.2)/90.).rgb*bw.z;
    vec3 b=texture(tNoise,q.zy*vec2(1.,1.8)/17.).rgb*bw.x+texture(tNoise,q.xz/17.).rgb*bw.y+texture(tNoise,q.xy*vec2(1.,1.8)/17.).rgb*bw.z;
    if(vD<1100.){ vec3 e=texture(tNoise,q.zy*vec2(1.,1.5)/5.3).rgb*bw.x+texture(tNoise,q.xz/5.3).rgb*bw.y+texture(tNoise,q.xy*vec2(1.,1.5)/5.3).rgb*bw.z; b=mix(b,e,.42*smoothstep(1100.,300.,vD)); }
    float k=near*(.40+1.05*steep); vec3 g=vec3(a.g-.5,(a.b-.5)*.8,a.b-.5)*1.5+vec3(b.g-.5,(b.b-.5)*.6,b.b-.5)*1.3*exp(-vD/900.);
    Nf=normalize(N+g*k); crack=mix(.5,a.r*.6+b.r*.4,near);
  }
  // rock: photo colour, a little cooler and deeper than midday
  float lum=dot(c,vec3(.3,.55,.15)); float green=smoothstep(.0,.06,c.g-max(c.r,c.b)*.98)*smoothstep(2700.,2250.,vP.y);
  float wall=smoothstep(.52,.26,N.y); lum=mix(lum,.115+.05*n2,wall*.85); c=mix(c,vec3(lum)*vec3(1.05,.98,.9),wall*.85); vec3 rock=mix(vec3(lum)*vec3(1.04,.98,.93),c,.45+.5*green); rock*=mix(.62,.95,green)*(.55+.9*crack); rock=pow(rock,vec3(1.12));
  // snow lies where it's high and not too steep, and streaks the ledges above that
  float line=uSnow+ (n1-.5)*620.+(n2-.5)*260.; float high=smoothstep(line-120.,line+330.,vP.y);
  float hold=smoothstep(.54,.74,N.y+(n2-.5)*.26+(n3-.5)*.22*uDetail+(crack-.5)*.55+(Nf.y-N.y)*1.3);
  float ice=smoothstep(.36,.62,lum)*smoothstep(1900.,2500.,vP.y);
  float snow=clamp(max(high*hold,ice),0.,1.); snow=max(snow,high*smoothstep(.52,.30,crack)*smoothstep(.30,.5,N.y)*.45);
  float frost=smoothstep(1500.,2500.,vP.y)*.12*n3*(1.-green*.5); rock=mix(rock,vec3(.5,.55,.62),frost);
  vec3 alb=mix(rock,vec3(.70,.74,.80),snow); vec3 Ns=normalize(mix(Nf,N,snow*.72));
  // wind ripples and glitter in near snow
  float cs=texture(tNoise,p/900.+uTime*.0012).a; float cl=1.-.0*cs;
  float ndl=dot(Ns,uSun); float dif=mix(max(ndl,0.),clamp((ndl+.12)/1.12,0.,1.),snow); vec3 sun=uSunCol*shd*cl;
  vec3 amb=(vAmb+vec3(.010,.021,.050)*uNight)*(.55+.45*Ns.y)*ao*1.25+uSunCol*.045*ao*(1.-Ns.y*.5)*(.35+.65*smoothstep(2500.,4000.,vP.y));
  vec3 col=alb*(sun*dif+amb*mix(vec3(1.),vec3(.86,.96,1.12),snow));
  float fres=pow(1.-max(dot(V,Ns),0.),4.); col+=snow*fres*sun*.10*max(0.,dot(-V,uSun)*.5+.5);
  vec3 Hh=normalize(V+uSun); float sp=pow(max(dot(Ns,Hh),0.),40.); col+=sun*sp*mix(.02,.16,snow)*(.4+n3);
  if(snow>.4&&vD<900.){ vec2 cell=floor(p*2.5); float r=fract(sin(dot(cell,vec2(41.3,289.1)))*43758.5); float tw=pow(max(0.,sin(r*400.+uTime*1.3+dot(V,vec3(90.,140.,60.))*r)),60.); col+=sun*tw*step(.93,r)*3.*exp(-vD/260.); }
  // the town's glow on the valley floor, and the climber's lamp
  vec3 tv=vP-uTown; col+=(alb+.03)*vec3(1.,.55,.22)*uNight*.055*exp(-dot(tv,tv)/9.0e5)*(.6+n3);
  vec3 lv=vP-uLamp.xyz; float ld=dot(lv,lv); col+=(alb+.05)*vec3(1.,.66,.36)*uLamp.w*exp(-ld/2600.)*.9;
  vec4 a=airTo(uCam,vP); o=vec4(col*a.a+a.rgb, vD*.001);
}`;

export const SKY_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform mat4 uInv; uniform vec3 uCam; uniform sampler2D tNoise; uniform float uStars,uTime,uAurora; uniform mat3 uSpin;
${SKY_LIB}
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 stars(vec3 d){
  vec3 s=vec3(0.); for(int k=0;k<3;k++){
    float sc=k==0?95.:k==1?170.:290.; vec3 q=d*sc, c=floor(q); float r=h31(c+float(k)*17.);
    if(r>.965-.03*float(k)){ vec3 off=vec3(h31(c+3.),h31(c+5.),h31(c+7.))*.6+.2; float dd=length(cross(q-c-off,d)); float b=pow(h31(c+11.),6.)*3.2+.22; float tw=.78+.22*sin(uTime*(2.+r*30.)+r*600.);
      vec3 tint=mix(vec3(1.,.82,.62),vec3(.68,.82,1.),h31(c+13.)); s+=tint*b*tw*exp(-dd*dd*(k==0?70.:34.)); } }
  return s;
}
void main(){
  vec4 f=uInv*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(f.xyz/f.w-uCam); vec3 c=skyAt(d);
  float mu=dot(d,uSun);
  if(uStars>.001){
    vec3 q=uSpin*d; float up=smoothstep(-.02,.25,d.y); vec3 s=stars(q);
    vec3 gn=normalize(vec3(.42,.55,-.72)); float b=dot(q,gn); vec2 mu2=vec2(atan(q.z,q.x),b); float band=exp(-b*b*16.);
    float n=texture(tNoise,mu2*vec2(.5,1.1)).r*.6+texture(tNoise,mu2*vec2(1.7,3.3)).r*.4; float dust=smoothstep(.42,.72,texture(tNoise,mu2*vec2(.9,2.2)+.4).r)*exp(-b*b*60.);
    vec3 mw=mix(vec3(.10,.13,.24),vec3(.30,.22,.20),exp(-b*b*70.))*band*pow(n,2.2)*2.2*(1.-dust*.8);
    c+=(s*.10*(1.+band)+mw*.075)*uStars*up*exp(-dot(c,vec3(1.))*2.2);
  }
  if(uAurora>.001&&d.y>.02){
    vec3 a=vec3(0.); for(int i=0;i<14;i++){ float hh=1.+float(i)*.09; vec2 q=d.xz/d.y*hh*.22; float w=texture(tNoise,q*.12+vec2(uTime*.0012,0.)).r; float r=texture(tNoise,vec2(q.x*.16+w*.6,q.y*.05+w*.35)+uTime*.0009).r; float l=pow(max(0.,1.-abs(r-.5)*7.),3.); a+=l*mix(vec3(.05,.9,.45),vec3(.45,.12,.8),float(i)/13.)*exp(-float(i)*.16); }
    c+=a*.035*uAurora*smoothstep(.02,.22,d.y)*exp(-d.y*1.2);
  }
  float disk=smoothstep(.99994,.99998,mu); c+=uSunCol*(disk*90.+pow(max(mu,0.),900.)*1.6+pow(max(mu,0.),60.)*.10);
  o=vec4(c,900.);
}`;

export const NOISE3_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform float uZ; uniform float uN;
vec3 h33(vec3 p,float m){ p=mod(p,m); p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
float wor(vec3 p,float m){ p*=m; vec3 i=floor(p),f=fract(p); float d=1.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 r=g+h33(i+g,m)-f; d=min(d,dot(r,r)); } return 1.-sqrt(d); }
float per(vec3 p,float m){ p*=m; vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); float r=0.;
  #define G(a) dot(h33(i+a,m)*2.-1.,f-a)
  r=mix(mix(mix(G(vec3(0,0,0)),G(vec3(1,0,0)),u.x),mix(G(vec3(0,1,0)),G(vec3(1,1,0)),u.x),u.y),mix(mix(G(vec3(0,0,1)),G(vec3(1,0,1)),u.x),mix(G(vec3(0,1,1)),G(vec3(1,1,1)),u.x),u.y),u.z); return r; }
void main(){ vec3 p=vec3(vUv,uZ); float pf=per(p,4.)*.55+per(p,8.)*.28+per(p,16.)*.14; pf=pf*1.1+.5;
  float w=wor(p,4.)*.6+wor(p,8.)*.28+wor(p,16.)*.12; float d=wor(p,8.)*.55+wor(p,16.)*.3+wor(p,32.)*.15; o=vec4(clamp(mix(pf,w,.45),0.,1.),d,0.,1.); }`;

export const NOISE2_FS = /* glsl */ `
in vec2 vUv; out vec4 o;
vec2 h2(vec2 p,float m){ p=mod(p,m); p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453)*2.-1.; }
float g(vec2 p,float m){ p*=m; vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(dot(h2(i,m),f),dot(h2(i+vec2(1,0),m),f-vec2(1,0)),u.x),mix(dot(h2(i+vec2(0,1),m),f-vec2(0,1)),dot(h2(i+vec2(1,1),m),f-vec2(1,1)),u.x),u.y); }
float fb(vec2 p){ float a=.5,s=0.,m=4.; for(int i=0;i<7;i++){ s+=a*g(p+float(i)*.17,m); a*=.55; m*=2.; } return s; }
float rid(vec2 p){ float a=.5,s=0.,m=4.; for(int i=0;i<7;i++){ s+=a*(1.-abs(g(p+float(i)*.31,m))*2.2); a*=.55; m*=2.; } return s; }
void main(){ float e=1./512.; float r=rid(vUv); vec2 d=vec2(rid(vUv+vec2(e,0.))-r,rid(vUv+vec2(0.,e))-r); o=vec4(clamp(fb(vUv)*.9+.5,0.,1.),clamp(.5-d*7.,0.,1.),clamp(r-.45,0.,1.)); }`;

/** Clouds: a real slab of vapour the camera flies through, plus the plume off the summit. */
export const CLOUD_FS = /* glsl */ `
precision highp sampler3D; in vec2 vUv; layout(location=0) out vec4 o; layout(location=1) out vec4 oD;
uniform sampler2D tScene; uniform sampler3D tN3; uniform sampler2D tHist, tHistD, tNoise; uniform mat4 uInv,uPrev; uniform vec3 uCam; uniform float uTime,uCover,uBase,uTop,uFrame,uBlend,uPlume,uStorm; uniform vec2 uRes; uniform int uSteps; uniform float uClear; uniform vec3 uAim;
${SKY_LIB}
float dens(vec3 p,bool fine){
  float h=(p.y-uBase)/(uTop-uBase); if(h<0.||h>1.) return 0.;
  vec3 w=p+vec3(uTime*7.,0.,uTime*3.); float big=texture(tNoise,w.xz/21000.).r; 
  float n=texture(tN3,w/vec3(6100.,4700.,6100.)).r, m=texture(tN3,w.zyx/vec3(2300.,2100.,2300.)+.37).g; float crown=clamp(.16+.95*smoothstep(.30,.80,n*.6+big*.5)+.42*(m-.45),.1,1.);
  float prof=smoothstep(0.,.10,h)*smoothstep(crown,crown*.62,h);
  float open=0.; if(uClear>.01){ vec3 v=p-uCam; float al=dot(v,uAim); float q=length(v-uAim*clamp(al,0.,9000.)); open=uClear*max(smoothstep(1500.,350.,q),smoothstep(3400.,1200.,length(v)))*.62; }
  float d=(n*.55+big*.35+m*.25)*prof-(1.-uCover)-open; if(d<=0.) return 0.;
  if(fine){ float e=texture(tN3,(w+vec3(0.,-uTime*4.,0.))/690.).g; float e2=texture(tN3,w/190.).g; d-=((1.-e)*.17+(1.-e2)*.06)*(1.-smoothstep(.05,.45,d)); }
  return clamp(d*5.5,0.,1.);
}
float plume(vec3 p){
  vec3 q=p-vec3(30.,4430.,10.); vec2 wd=normalize(vec2(.55,.83)); float s=dot(q.xz,wd); if(s<-40.||s>1500.) return 0.; float a=dot(q.xz,vec2(-wd.y,wd.x));
  float r=45.+s*.17; float y=q.y-s*.06+20.; float m=exp(-(a*a+y*y*1.5)/(r*r)); float n=texture(tN3,(p-vec3(wd.x,0.,wd.y)*uTime*38.)/vec3(620.,330.,620.)).r; float n2=texture(tN3,(p-vec3(wd.x,0.,wd.y)*uTime*52.)/150.).g;
  return clamp((m*(n*1.5)-.34-n2*.22)*1.7,0.,1.)*smoothstep(-40.,60.,s)*smoothstep(1500.,500.,s);
}
float hg(float c,float g){ return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.0795775; }
void main(){
  vec4 f=uInv*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(f.xyz/f.w-uCam); float zd=texture(tScene,vUv).a*1000.;
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.61803399);
  float mu=dot(d,uSun); float ph=mix(hg(mu,.72),hg(mu,-.18),.42)*3.1; vec3 up=skyAt(vec3(0.,1.,.001)), hz=skyAt(normalize(vec3(-uSun.x,.12,-uSun.z)));
  vec3 S=vec3(0.); float T=1., wD=0., wT=0.;
  float t0=0.,t1=min(zd,7e4); float cy=uCam.y;
  if(abs(d.y)<1e-4) d.y=1e-4;
  float a=(uBase-cy)/d.y,b=(uTop-cy)/d.y; t0=max(0.,min(a,b)); t1=min(t1,max(a,b));
  if(t1>t0&&uCover>.02){
    float L=t1-t0; float k=log(1.+L/260.); float pt=t0; 
    for(int i=0;i<uSteps;i++){
      float u=(float(i)+j)/float(uSteps); float t=t0+260.*(exp(k*u)-1.); float ds=k/float(uSteps)*(t-t0+260.); vec3 p=uCam+d*t; p.y+=t*t*7.8e-8;
      float de=dens(p,t<16000.); if(de>.001){
        float ld=0.; for(int s=1;s<=4;s++){ float q=55.*float(s*s); ld+=dens(p+uSun*q,s<3)*(s==1?70.:float(s)*70.); }
        float hh=clamp((p.y-uBase)/(uTop-uBase),0.,1.); float sg=de*.016; vec3 lit=uSunCol*(exp(-ld*.011)*.95+.42*exp(-ld*.0022)+.10*exp(-ld*.0004))*(ph*.75+.16)*(1.-.45*exp(-de*5.))*1.75+(up*.9+hz*.5)*(.30+.70*hh)*.72;
        vec4 air=airTo(uCam,p); lit=lit*air.a+air.rgb; float tr=exp(-sg*ds); S+=T*lit*(1.-tr); wD+=t*T*(1.-tr); wT+=T*(1.-tr); T*=tr; if(T<.012) break; }
    }
  }
  if(uPlume>.01&&T>.02){
    vec3 bc=vec3(420.,4500.,600.), br=vec3(680.,330.,820.); vec3 m=1./d, n=m*(uCam-bc), k=abs(m)*br; vec3 A=-n-k,B=-n+k; float ta=max(max(A.x,A.y),max(A.z,0.)), tb=min(min(B.x,B.y),min(B.z,zd));
    if(tb>ta){ float ds=(tb-ta)/22.; for(int i=0;i<22;i++){ float t=ta+ds*(float(i)+j); vec3 p=uCam+d*t; float de=plume(p)*uPlume; if(de>.002){ float ld=plume(p+uSun*70.)+plume(p+uSun*190.); vec3 lit=uSunCol*exp(-ld*1.1)*(ph*1.2+.12)+up*.7; float tr=exp(-de*.008*ds); vec4 air=airTo(uCam,p); lit=lit*air.a+air.rgb; S+=T*lit*(1.-tr); wD+=t*T*(1.-tr); wT+=T*(1.-tr); T*=tr; } } }
  }
  float dist=wT>.001?wD/wT:min(zd,2e4); vec4 cur=vec4(S,T);
  vec3 wp=uCam+d*dist; vec4 pc=uPrev*vec4(wp,1.); vec2 pu=pc.xy/pc.w*.5+.5;
  if(uBlend>0.&&pc.w>0.&&all(greaterThan(pu,vec2(0.)))&&all(lessThan(pu,vec2(1.)))){
    float hz2=texture(tHistD,pu).g; float ok=smoothstep(.35,.1,abs(hz2-zd*.001)/max(zd*.001,.05)); if(zd>8e5&&hz2>800.) ok=1.;
    vec4 h=texture(tHist,pu); cur=mix(cur,h,uBlend*ok);
  }
  o=cur; oD=vec4(dist*.001,zd*.001,0.,1.);
}`;

export const COMP_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D tScene,tCloud,tCloudD; uniform vec2 uCRes;
void main(){
  vec4 s=texture(tScene,vUv); vec2 g=vUv*uCRes-.5, i=floor(g), f=g-i; vec4 c=vec4(0.); float w=0.;
  for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec2 u=(i+vec2(x,y)+.5)/uCRes; float zd=texture(tCloudD,u).g; float k=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y); k=(k+.001)/(.01+abs(zd-s.a)/max(s.a,.05)); c+=texture(tCloud,u)*k; w+=k; }
  c/=w; o=vec4(s.rgb*c.a+c.rgb,s.a);
}`;

export const DOWN_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 uPx; uniform float uFirst;
vec3 s(vec2 d){ vec3 c=texture(t,vUv+d*uPx).rgb; if(uFirst>0.){ c=min(c,vec3(60.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uFirst*.55,uFirst*2.2,l); } return c; }
void main(){ vec3 c=s(vec2(0.))*.25+(s(vec2(1.))+s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.)))*.125+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625; o=vec4(c,1.); }`;
export const UP_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D t,tB; uniform vec2 uPx; uniform float uK;
void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=texture(t,vUv+vec2(x,y)*uPx).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.; o=vec4(texture(tB,vUv).rgb+c*uK,1.); }`;

export const FINAL_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D t,tBloom,tNoise; uniform float uExp,uTime,uRush,uFrost,uFlash,uDesat,uFade; uniform vec3 uFlashCol; uniform vec2 uRes,uFocus;
vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
void main(){
  vec2 u=vUv; vec2 c=u-.5; c.x*=uRes.x/uRes.y; float r=length(c);
  float fn=texture(tNoise,vUv*vec2(uRes.x/uRes.y,1.)*1.6).b; float fr=smoothstep(1.32-uFrost*.75,1.75-uFrost*.75,r+fn*.55)*smoothstep(0.,.12,uFrost); u+=(vec2(fn,texture(tNoise,vUv*2.3).b)-.5)*fr*.03;
  vec3 col=texture(t,u).rgb;
  if(uRush>.004){ vec3 a=col; float n=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for(int i=1;i<8;i++) a+=texture(t,u+(uFocus-u)*uRush*.10*(float(i)+n-.5)/8.).rgb; col=a/8.; }
  col+=texture(tBloom,u).rgb*.085; col+=uFlashCol*uFlash*(.16+.62*smoothstep(.9,.0,length(u-uFocus)));
  col*=uExp; col=aces(col*1.05);
  float l=dot(col,vec3(.2126,.7152,.0722)); col=max(mix(vec3(l),col,1.12),0.); col=mix(col,vec3(l),uDesat); col=mix(col,col*vec3(.97,.99,1.06),(1.-l)*.5);
  col=pow(col,vec3(1./2.2)); col=mix(col,col*col*(3.-2.*col),.28);
  col=mix(col,vec3(.80,.89,.97)*(.55+.45*fn),fr*.55); col*=1.-.26*smoothstep(.45,1.15,r);
  col+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; o=vec4(col*uFade,1.);
}`;
export const FXAA_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 uPx;
float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
void main(){ vec3 m=texture(t,vUv).rgb; float M=L(m),a=L(texture(t,vUv+vec2(-1.,-1.)*uPx).rgb),b=L(texture(t,vUv+vec2(1.,-1.)*uPx).rgb),c=L(texture(t,vUv+vec2(-1.,1.)*uPx).rgb),d=L(texture(t,vUv+vec2(1.,1.)*uPx).rgb);
  float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d))); if(hi-lo<max(.03,hi*.09)){ o=vec4(m,1.); return; }
  vec2 g=vec2(-((a+b)-(c+d)),((a+c)-(b+d))); float k=max((a+b+c+d)*.03125,.0078); g=clamp(g/(min(abs(g.x),abs(g.y))+k),-8.,8.)*uPx;
  vec3 A=.5*(texture(t,vUv+g*(-.1667)).rgb+texture(t,vUv+g*.1667).rgb),B=A*.5+.25*(texture(t,vUv+g*-.5).rgb+texture(t,vUv+g*.5).rgb); float lb=L(B); o=vec4(lb<lo||lb>hi?A:B,1.); }`;

/** Shared lighting for trees and houses. */
export const PROP_VS = /* glsl */ `
precision highp sampler2DArray; in vec3 aAt; in vec4 aS; in vec3 aC; uniform vec3 uCam; uniform float uTime,uNear,uFar; uniform sampler2DArray tShd; out vec3 vN,vP,vC; out float vD,vS,vY,vW; flat out vec3 vAmb; flat out float vR; out vec2 vL;
${LEVELS_LIB}
${SKY_LIB}
void main(){
  float c=cos(aS.w),s=sin(aS.w); vec3 q=position*aS.xyz; q=vec3(q.x*c-q.z*s,q.y,q.x*s+q.z*c); vec3 n=normal/aS.xyz; n=normalize(vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c));
  vP=aAt+q; vD=distance(aAt,uCam); vR=fract(aAt.x*.137+aAt.z*.071);
  #ifdef TREE
  float k=smoothstep(uFar,uFar*.8,vD); vP=aAt+q*k; vP.xz+=sin(uTime*1.4+aAt.x*.05+aAt.z*.04)*position.y*position.y*.25;
  #endif
  vN=n; vC=aC; vY=position.y; vL=vec2(position.x*aS.x+position.z*aS.z*1.37,position.y*aS.y); vW=color.r;
  int l; float w; pick(aAt.xz,1,l,w); vS=texture(tShd,vec3(lvUV(aAt.xz,l),l)).r;
  vAmb=(skyAt(vec3(0.,1.,.001))*1.4+skyAt(normalize(vec3(1.,.5,0.)))+skyAt(normalize(vec3(-1.,.5,0.))))/3.4;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
export const PROP_FS = /* glsl */ `
in vec3 vN,vP,vC; in float vD,vS,vY,vW; flat in vec3 vAmb; flat in float vR; in vec2 vL; out vec4 o; uniform vec3 uCam; uniform float uNight,uTime; 
${SKY_LIB}
void main(){
  vec3 N=normalize(vN); vec3 c=vC; vec3 e=vec3(0.);
  #ifdef TREE
  c*=(.35+.75*vY)*(.75+.5*vR); float sn=smoothstep(.35,.9,N.y)*smoothstep(1750.,2300.,vP.y+vR*300.)*.55; c=mix(c,vec3(.75,.8,.86),sn); float ao=.35+.65*vY;
  #else
  float ao=1.; if(vW>.5){ c=mix(vec3(.10,.085,.08),vec3(.78,.82,.88),.82); } else {
    vec2 g=vL/vec2(3.1,2.9); vec2 q=fract(g)-.5, id=floor(g); float win=step(abs(q.x),.17)*step(abs(q.y+.02),.2); float r=fract(sin(dot(id+vR*91.,vec2(12.98,78.2)))*43758.5); float on=step(.42,r)*(.7+.3*sin(uTime*.2+r*40.));
    c=mix(c,vec3(.02),win); e=vec3(1.,.60,.26)*win*on*uNight*6.5; ao=.6+.4*vY; }
  #endif
  float nl=dot(N,uSun);
  #ifdef TREE
  nl=nl*.6+.4;
  #endif
  vec3 col=c*(uSunCol*vS*max(nl,0.)+(vAmb+vec3(.010,.021,.050)*uNight)*(.6+.4*N.y)*ao)+e; vec4 a=airTo(uCam,vP); o=vec4(col*a.a+a.rgb,vD*.001);
}`;

/** Points of light: lanterns, the climber, windows seen from far off. */
export const GLOW_VS = /* glsl */ `
in vec3 aAt; in vec4 aCol; in float aSize; uniform vec3 uCam; uniform float uPxH,uTime; out vec4 vC; out float vA;
${SKY_LIB}
void main(){ float d=distance(aAt,uCam); vec4 a=airTo(uCam,aAt); vC=aCol; vA=a.a; vec4 p=projectionMatrix*viewMatrix*vec4(aAt,1.); gl_Position=p; float s=aSize*uPxH/p.w; gl_PointSize=clamp(s,2.2,uPxH*.16); vC.rgb*=min(1.,s/2.2)*(.9+.1*sin(uTime*3.+aAt.x)); }`;
export const GLOW_FS = /* glsl */ `
in vec4 vC; in float vA; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float g=exp(-r*26.)*2.2+exp(-r*5.)*.5*(1.-r); o=vec4(vC.rgb*g*vC.a*vA,0.); }`;

export const SNOW_VS = /* glsl */ `
in vec3 aAt; uniform vec3 uCam,uWind,uPrevCam; uniform float uTime,uPxH,uAmt; out float vA; 
void main(){ vec3 B=vec3(64.); vec3 p=aAt*B+uWind; p.x+=sin(uTime*.9+aAt.z*40.)*.8; p.y+=sin(uTime*1.1+aAt.x*50.)*.5; p=mod(p-uCam,B)-B*.5; float d=length(p); vec4 c=projectionMatrix*viewMatrix*vec4(uCam+p,1.); gl_Position=c; gl_PointSize=clamp((.035+.05*fract(aAt.x*91.))*uPxH/max(c.w,.4),1.,26.); vA=smoothstep(32.,14.,d)*smoothstep(.6,3.,d)*step(fract(aAt.y*57.),uAmt)/(1.+gl_PointSize*gl_PointSize*.012); }`;
export const SNOW_FS = /* glsl */ `
in float vA; out vec4 o; uniform vec3 uLight; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float a=(1.-r)*vA; o=vec4(uLight*a,a*.75); }`;

export const BIRD_VS = /* glsl */ `
in vec4 aB; uniform float uTime; uniform vec3 uFlock,uCam; out float vA;
${SKY_LIB}
void main(){ float t=uTime*(.16+aB.y*.07)+aB.x*6.283; float R=70.+aB.z*170.; vec3 c=uFlock+vec3(cos(t)*R,sin(t*2.3+aB.w*6.)*22.+aB.w*90.,sin(t)*R*.8); vec3 f=normalize(vec3(-sin(t),0.,cos(t)*.8)); vec3 r=normalize(cross(f,vec3(0.,1.,0.)));
  float fl=sin(uTime*(8.+aB.y*3.)+aB.x*30.)*smoothstep(-.2,.6,sin(uTime*.7+aB.x*20.)); vec3 q=c+f*position.z*1.0+r*position.x*1.0+vec3(0.,1.,0.)*(abs(position.x)*fl*.75+abs(position.x)*.12); vA=airTo(uCam,q).a; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
export const BIRD_FS = /* glsl */ `in float vA; out vec4 o; uniform vec3 uAir; void main(){ o=vec4(mix(uAir,vec3(.004,.004,.006),vA*.9),1.); }`;
