// Shared GLSL. "Road space" is a straight road: x = right, y = up, z = metres ahead of the player.
// Bends are added in the vertex stage, so lamp lighting stays a simple repeating pattern.
import * as THREE from 'three';
import { LANDS, L0, AQUA, RAINBOW, LAND_LAMP, LAND_EDGE, LAND_GROUND, GROUND_CALL, landAt, lookAt } from './lands.js';

export const CYC = 55200;                                 // the loop is 55.2 km (bends never repeat with it)
export const TUNNELS = [[0, 1800], [7200, 8700], [15000, 16500], [20400, 21600], AQUA, RAINBOW], COOL = [[7200, 8700], [20400, 21600]];
export const CITY = [[3600, 7200]], PALM = [[1800, 3600], [21600, 24000]], AMBER = [[2700, 3000], [22700, 23100]], BRIDGE = [[8700, 12300]], BAY = [[12300, 15000]], HILLS = [[16500, 20400]], TOWN = [[24000, 27600]];
export const AREAS = [[0, 'Harbour Tunnel'], [1800, 'Palm Bay'], [3600, 'Neon City'], [7200, 'White Tunnel'], [8700, 'Bay Bridge'], [12300, 'Port and Ferris Wheel'], [15000, 'Hill Tunnel'], [16500, 'Sakura Hills'], [20400, 'Sky Tunnel'], [21600, 'Palm Bay Downtown'], [24000, 'Old Town Expressway'], [AQUA[0], 'Aquarium Tunnel'], [RAINBOW[0], 'Rainbow Tunnel'], ...LANDS.map(l => [l.a, l.name])].sort((a, b) => a[0] - b[0]);
export const ledLamp = s => within(PALM, s) && !within(AMBER, s) || !!landAt(wrap(s))?.led;          // white street lights in Palm Bay, but for two old sodium stretches
export const wrap = s => ((s % CYC) + CYC) % CYC, within = (R, s) => { s = wrap(s); return R.some(t => s >= t[0] && s < t[1]); }, areaAt = s => { s = wrap(s); let i = AREAS.length - 1; while (AREAS[i][0] > s) i--; return i; };
const h11 = p => { p = p * .1031 % 1; p *= p + 33.33; p *= p + p; return p % 1; }; export const neonIndex = i => { const h = h11(i * 1.7 + .3); return h < .3 ? 0 : h < .55 ? 1 : h < .75 ? 2 : h < .9 ? 3 : 4; };
export const AMP = [60, 13, 4], KW = [2 * Math.PI / 1900, 2 * Math.PI / 713, 2 * Math.PI / 397];
export const NCAR = 12;

export const inTunnel = s => { s = ((s % CYC) + CYC) % CYC; return TUNNELS.some(t => s >= t[0] && s < t[1]); };
export const curve = s => AMP.reduce((a, A, i) => a + A * Math.sin(KW[i] * s), 0);
export const slope = s => AMP.reduce((a, A, i) => a + A * KW[i] * Math.cos(KW[i] * s), 0);
export const curvature = s => AMP.reduce((a, A, i) => a - A * KW[i] * KW[i] * Math.sin(KW[i] * s), 0);

// uniforms shared (by reference) by every scene material
export const U = {
  uS: { value: 0 }, uSl: { value: 0 }, uTun: { value: new THREE.Vector4(1e6, 1e6, 1e6, 1e6) },   // where you are on the loop, the same within 1.2 km (finer steps for textures), the tunnels in reach
  uLamb: { value: new THREE.Vector3() }, uLmoon: { value: new THREE.Vector3() }, uLfog: { value: new THREE.Vector4() }, uLenv: { value: new THREE.Vector3() }, uLhz: { value: new THREE.Vector4() }, uLtop: { value: new THREE.Vector4() }, uLw: { value: LANDS.map(() => 0) },   // air and sky of the second half (lands.js)
  uPh: { value: new THREE.Vector3() }, uTime: { value: 0 },
  uCar: { value: Array.from({ length: NCAR + 1 }, () => new THREE.Vector4(0, -999, 1, 2)) },
  uTail: { value: Array.from({ length: NCAR + 1 }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uSpark: { value: new THREE.Vector4(0, 0, 0, 0) },
  uHead: { value: new THREE.Vector4(0, 0, 0, 1) },         // x, heading, unused, on
  uGlowScale: { value: 1 }, uCab: { value: 0 }, uScan: { value: new THREE.Vector2(9, 0) }, uCarI: { value: new THREE.Matrix4() },   // driver's-seat view
};

// called once a frame with the distance driven
let tun = 0; export const grade = () => tun;
export function follow(S) {
  S = wrap(S); U.uS.value = S; U.uSl.value = S % 1200; const t = [1e6, 1e6, 1e6, 1e6]; let n = 0;
  for (const [a, b] of TUNNELS) for (const o of [-CYC, 0, CYC]) if (n < 4 && b + o > S - 400 && a + o < S + 1700) { t[n++] = a + o; t[n++] = b + o; } U.uTun.value.set(...t);
  if (S < 2000 || S > L0 - 2000) { const l = lookAt(S); U.uLamb.value.set(...l.amb); U.uLmoon.value.set(...l.moon); U.uLfog.value.set(...l.fog, l.fogD); U.uLenv.value.set(...l.env); U.uLhz.value.set(...l.hz, l.stars); U.uLtop.value.set(...l.top, l.disc); for (let i = 0; i < l.w.length; i++) U.uLw.value[i] = S < L0 ? 0 : l.w[i]; tun = l.tun; } else U.uLw.value.fill(0);   // their skies belong to the second half only
}

export const COMMON = /* glsl */`
precision highp float;
#define CYC ${CYC}.
#define NCAR ${NCAR + 1}
uniform float uS,uSl; uniform vec4 uTun; uniform vec3 uLamb,uLmoon,uLenv; uniform vec4 uLfog; uniform vec3 uPh; uniform float uTime;
uniform vec4 uCar[NCAR]; uniform vec4 uTail[NCAR]; uniform vec4 uSpark; uniform vec4 uHead;
const vec3 AMP=vec3(${AMP.map(v => v.toFixed(3))}); const vec3 KW=vec3(${KW.map(v => v.toFixed(9))});
const vec3 SOD=vec3(1.,.63,.215);
float bend(float d){ return dot(AMP, sin(KW*d+uPh)-sin(uPh)); }
float bendS(float d){ return dot(AMP*KW, cos(KW*d+uPh)); }                      // how far the road has turned at d
float inT(float s){ return s>=uTun.x&&s<uTun.y||s>=uTun.z&&s<uTun.w?1.:0.; }        // s counted on from uS, not wrapped
float zNew(float s){ return step(${L0}.,mod(s,CYC)); }                         // the second half of the loop
float zoneOf(float s,float a,float b,float f){ return smoothstep(a-f,a+f,s)*smoothstep(b+f,b-f,s); }
float zCity(float s){ return zoneOf(mod(s,CYC),3600.,7200.,30.); }
float zPalm(float s){ s=mod(s,CYC); return zoneOf(s,1800.,3600.,30.)+zoneOf(s,21600.,24000.,30.); }   // Palm Bay: towers and palms by the water
float inPalm(float s){ s=mod(s,CYC); return (${PALM.map(t => `(s>=${t[0]}.&&s<${t[1]}.)`).join('||')})?1.:0.; }
vec3 lampCol(float ls){ float m=mod(ls,CYC); if(m>=${L0}.) return ${LAND_LAMP}; return inPalm(m)>.5&&!(${AMBER.map(t => `(m>=${t[0]}.&&m<${t[1]}.)`).join('||')})?vec3(.70,.87,1.):vec3(1.,.66,.28); }   // colour of the street light standing at ls
float zBridge(float s){ return zoneOf(mod(s,CYC),8700.,12300.,30.); }
float zTown(float s){ return zoneOf(mod(s,CYC),24000.,27600.,30.); }
float inTown(float s){ s=mod(s,CYC); return s>=24000.&&s<27600.?1.:0.; }
float edgeL(float s){ float m=mod(s,CYC); return m>=24000.&&m<27600.||${LAND_EDGE}?1.:0.; }     // here the lamps stand on the outer edges
float zHills(float s){ return zoneOf(mod(s,CYC),16500.,20400.,25.); }
vec3 sodAt(float s){ s=mod(s,CYC); if(s>=${L0}.) return s<30000.?vec3(.13,.47,1.):.66+.47*cos(6.2832*(s*.0025-uTime*.06+vec3(0.,.33,.67))); return ((s>7200.&&s<8700.)||(s>20400.&&s<21600.))?vec3(.66,.86,1.):SOD; }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;

export const LIGHT = /* glsl */`
vec3 neonPal(float k){ return k<.5?vec3(1.,.07,.42):(k<1.5?vec3(.05,.50,1.):(k<2.5?vec3(.52,.10,1.):(k<3.5?vec3(.05,1.,.62):vec3(1.,.34,.04)))); }
vec3 neonCol(float i){ float h=h11(i*1.7+.3); return mix(neonPal(h<.3?0.:(h<.55?1.:(h<.75?2.:(h<.9?3.:4.)))),vec3(1.,.80,.62),.42); }
vec3 neonL(vec3 P, float idx){ return vec3(mod(idx,2.)<.5?-11.9:27.9,9.,(idx+.5)*40.-uS)-P; }
vec3 neon(vec3 P, vec3 N, float wrap){               // coloured spill from the big signs
  float s=P.z+uS, z=zCity(s); if(z<.01) return vec3(0); vec3 c=vec3(0); float b=floor(s/40.);
  for(int i=-1;i<=1;i++){ float k=b+float(i); vec3 L=neonL(P,k); float d2=dot(L,L); c+=neonCol(mod(k,CYC/40.))*max((dot(N,L*inversesqrt(d2))+wrap)/(1.+wrap),0.)/(d2+40.); }
  float side=P.x<8.?-13.4:29.4, dx=abs(P.x-side);                    // shop windows wash the pavement and the near lanes
  c=c*42.+vec3(1.,.80,.58)*(max(N.y,0.)*.8+max(N.x*sign(side-P.x),0.)*.7+.1)*(.16*exp(-dx*.24)+.02)*(.65+.7*vn(vec2(s*.11,side)))*smoothstep(9.,2.,P.y);
  return c*z;
}
vec3 flood(vec3 P, vec3 N, float wrap){              // port floodlights
  float s=P.z+uS, m=mod(s,CYC); if(m<12300.||m>15000.) return vec3(0); vec3 c=vec3(0); float b=floor(s/120.);
  for(int i=-1;i<=1;i++){ vec3 L=vec3(-13.5,21.5,(b+float(i)+.5)*120.-uS)-P; float d2=dot(L,L); c+=vec3(1.,.96,.86)*(max((dot(N,L*inversesqrt(d2))+wrap)/(1.+wrap),0.)+.06)/(d2+90.); }
  return c*95.;
}
// light arriving at P (road space) from the lamps around it
vec3 lamps(vec3 P, vec3 N, float wrap){
  float e=0., s=P.z+uS, b=floor(s/12.);
  float on=inT((b-1.5)*12.)+inT((b+2.5)*12.);         // tunnel at the first and last lamp: 0 = no lamps in reach, 2 = all lit
  if(on>.5) for(int i=-2;i<=2;i++){
    float ls=(b+float(i)+.5)*12.; if(on<1.5&&inT(ls)<.5) continue;
    for(int j=0;j<2;j++){
      vec3 L=vec3(j==0?-2.9:2.9,5.95,ls-uS)-P; float d2=dot(L,L); L*=inversesqrt(d2);
      e+=max((dot(N,L)+wrap)/(1.+wrap),0.)*smoothstep(-.12,.75,L.y)/(d2+2.);
    }
  }
  vec3 c=sodAt(s)*e*13.+neon(P,N,wrap)+flood(P,N,wrap);
  if(inT(s)>.5) return c;
  vec3 o=vec3(0.); b=floor(s/48.); on=inT((b-.5)*48.)+inT((b+1.5)*48.);
  for(int i=-1;i<=1;i++){
    float ls=(b+float(i)+.5)*48.; if(on>.5&&inT(ls)>.5) continue; float pb=inPalm(ls); vec3 lc=lampCol(ls)*(1.+6.*pb);   // Palm Bay: strong lamps with a sharp cut-off, so dark road between the pools
    for(int j=0;j<2;j++){
      vec3 L=vec3(edgeL(ls)>.5?(j==0?-6.7:23.3):(j==0?7.:10.4),9.4,ls-uS)-P; float d2=dot(L,L); L*=inversesqrt(d2);
      o+=lc*max((dot(N,L)+wrap)/(1.+wrap),0.)*smoothstep(.1+.26*pb,.9+.08*pb,L.y)/(d2+4.);
    }
  }
  return c+o*17.*(1.+1.3*inTown(s));
}
float caus(vec2 p){ float t=uTime*.9; vec2 q=p+vec2(sin(p.y*1.3+t),cos(p.x*1.1-t*1.2))*.55; q+=vec2(sin(q.y*2.1-t*1.3),cos(q.x*1.9+t))*.28; float a=1.-min(abs(sin(q.x*1.6)),abs(sin(q.y*1.5))); return a*a*a*a*a; }   // light through ripples
vec3 ambient(vec3 N, float s){ float t=inT(s); return mix(vec3(.0075,.0078,.0096)*(1.+.6*N.y)+vec3(.016,.010,.020)*zCity(s)+vec3(.001,.003,.008)*zHills(s)+vec3(.0085,.0090,.0150)*(1.+.7*N.y)*zTown(s)+(vec3(.0018,.0036,.0090)*(1.+.6*N.y)+vec3(.0075,.0125,.0250)*max(dot(N,vec3(-.62,.50,-.60)),0.))*zPalm(s)+(uLamb*(1.+.6*N.y)+uLmoon*max(dot(N,vec3(-.50,.62,.60)),0.))*zNew(s), sodAt(s)*vec3(1.,.95,.85)*(.034+.012*N.y), t); }
vec3 extras(vec3 P, vec3 N){            // headlights, traffic lights, spark flicker
  vec3 c=vec3(0);
  vec3 v=P-vec3(uHead.x,.66,2.1); float z=max(v.z,.01);
  float ax=(v.x-uHead.y*z)/z, ay=v.y/z;
  float beam=exp(-ax*ax*13.)*smoothstep(.055,-.012,ay)*smoothstep(-.5,-.05,ay)*step(.3,v.z);
  c+=vec3(.86,.93,1.)*beam*uHead.w*(max(dot(N,-normalize(v)),0.)*.85+.10*step(.5,N.y))*340./(z*z*.55+60.);
  float far=abs(P.z-12.)+28.;                           // uCar[1..] is sorted by distance from 12 m ahead, so the rest can be skipped early
  for(int i=1;i<NCAR;i++){
    vec4 k=uCar[i]; if(abs(k.y-12.)>far) break; float dz=P.z-k.y; if(abs(dz)>28.) continue; vec4 t=uTail[i];
    vec3 L=vec3(k.x,.75,k.y-k.w-.15)-P; float d2=dot(L,L);
    c+=vec3(1.,.035,.015)*t.x*max(dot(N,normalize(L)),0.)*step(dz,-k.w+.4)/(d2+.6);
    L=vec3(k.x,.7,k.y+k.w+.2)-P; d2=dot(L,L);
    c+=vec3(1.,.9,.72)*t.y*max(dot(N,normalize(L)),0.)*smoothstep(0.,3.,dz-k.w)/(d2*.35+4.);
  }
  if(uSpark.w>.001){ vec3 L=uSpark.xyz-P; float d2=dot(L,L); c+=vec3(1.,.62,.2)*uSpark.w*max(dot(N,normalize(L))*.7+.3,0.)/(d2+.4); }
  return c;
}
vec3 fogged(vec3 c, vec3 P, float dist){
  float t=inT(P.z+uS);
  float zc=zCity(P.z+uS), zn=zNew(P.z+uS), a=1.-exp(-dist*(mix(.0016,.0030,t)+.0011*zc+uLfog.w*zn*(1.-t)));
  return mix(c, mix(vec3(.0035,.0032,.0036)+vec3(.019,.0145,.0185)*zc+vec3(.001,.002,.006)*(zBridge(P.z+uS)+zHills(P.z+uS))+vec3(.0125,.0112,.0150)*zTown(P.z+uS)+vec3(.0005,.0022,.0068)*zPalm(P.z+uS)+uLfog.xyz*zn,sodAt(P.z+uS)*vec3(.085,.082,.07),t), a);
}
// What a mirror at P would see: the tunnel is a box with lamp strips, outside is lamps over darkness.
vec3 envAt(vec3 P, vec3 R, float r){
  R+=vec3(1e-4); float s=P.z+uS; vec3 c;
  if(inT(s)>.5){
    float tx=((R.x>0.?7.2:-7.2)-P.x)/R.x, ty=((R.y>0.?6.1:0.)-P.y)/R.y;
    tx=tx<0.?1e4:tx; ty=ty<0.?1e4:ty; float t=min(tx,ty); vec3 H=P+R*t; float hs=H.z+uS;
    float soft=.05+r*t*.55, lz=abs(fract(hs/12.)-.5)*12.;
    if(ty<tx&&R.y>0.){
      float m=smoothstep(.3+soft,.3-soft,abs(abs(H.x)-2.9))*smoothstep(.7+soft,.7-soft,lz);
      c=sodAt(s)*(.012+m*24./(1.+soft*soft*5.));
    } else if(tx<=ty){
      float rib=H.y<1.7?.75+.25*sin(H.y*26.)*exp(-soft*soft*500.):1.;   // ribs blur with distance, or flat panels show them as rings
      c=sodAt(s)*vec3(1.,.96,.86)*(.10+.34*smoothstep(0.,2.6,H.y)*smoothstep(6.6,4.,H.y))*rib*(.86+.14*cos(hs*.5236));
    } else c=sodAt(s)*.045;
    if(inT(hs)<.5) c=vec3(.004);
    c=mix(c,sodAt(s)*.1,1.-exp(-t*.004));
  } else {
    float up=clamp(R.y,0.,1.);
    c=mix(vec3(.026,.020,.017),vec3(.0030,.0036,.0062),smoothstep(0.,.45,up)); c+=vec3(.012,.017,.034)*(zBridge(s)+zHills(s))*smoothstep(1.1,.0,up);
    if(R.y>.02&&P.y<9.2){
      float t=(9.4-P.y)/R.y; vec3 H=P+R*t; float hs=H.z+uS, soft=.12+r*t*.5;
      float lx=edgeL(hs)>.5?min(abs(H.x+6.7),abs(H.x-23.3)):min(abs(H.x-7.),abs(H.x-10.4)), lz=abs(fract(hs/48.)-.5)*48.;
      vec3 lc=lampCol(hs); c+=(lc+vec3(0.,.02,.02)*step(.01,lc.x))*34.*smoothstep(.4+soft,.4-soft,lx)*smoothstep(.75+soft,.75-soft,lz)/(1.+soft*soft*4.)*(1.-inT(hs))*exp(-t*.006);
    } else if(R.y<=.02) c=vec3(.004,.0036,.0032);
    c+=vec3(.030,.022,.022)*zTown(s)*smoothstep(.5,.0,up)+uLenv*zNew(s)*smoothstep(.7,.0,up);
    float zc=zCity(s); if(zc>.01&&abs(R.x)>.02){ float t=((R.x>0.?29.:-13.)-P.x)/R.x; vec3 H=P+R*t; float hs=H.z+uS, k=floor(hs/40.), w=2.+r*t*.5;
      if(H.y>0.&&H.y<34.&&t<160.){ float q=(hs-(k+.5)*40.)/w; vec3 g=vec3(1.,.78,.5)*.55*smoothstep(5.2,3.8,H.y)+vec3(.9,.8,.6)*.035*step(.6,h21(floor(vec2(hs/2.1,H.y/3.3))));
        if((mod(k,2.)<.5)==(R.x<0.)) g+=neonCol(mod(k,CYC/40.))*4.*exp(-q*q)*smoothstep(4.-w,6.,H.y)*smoothstep(14.+w,12.,H.y); c+=g*zc*exp(-t*.008); } }
    float zp=zPalm(s); if(zp>.01&&abs(R.x)>.02&&R.y>0.){                // Palm Bay: dark towers with a few lit rooms, some with a blue edge
      float t=((R.x>0.?62.:-46.)-P.x)/R.x; vec3 H=P+R*t; float hs=H.z+uS, k=floor(hs/34.), q=hs-k*34., h=h21(vec2(k,R.x>0.?3.:7.)), top=22.+70.*h*h, w=.8+r*t*.6;
      if(t<420.){ float in_=smoothstep(top+w,top-w,H.y)*smoothstep(0.,w,q-3.)*smoothstep(0.,w,31.-q), bl=smoothstep(1.2,6.,w); vec2 wc=vec2(hs/2.6,H.y/3.2), wf=abs(fract(wc)-.5); float a=h21(floor(wc)+k);
        vec3 g=mix(vec3(1.,.74,.44),vec3(.62,.84,1.),step(.72,fract(a*37.)))*mix(step(.86,a)*.42*smoothstep(.42,.12,wf.x)*smoothstep(.36,.10,wf.y),.030,bl);
        g+=vec3(.05,.30,1.)*step(.62,fract(h*7.))*1.1*smoothstep(.3+w,.0,abs(q-4.))/(1.+w*.5); c=mix(c,vec3(.0035,.005,.010)+g,in_*zp*exp(-t*.004)); }
      c+=vec3(.010,.013,.026)*zp*exp(-R.y*7.); }
  }
  return c;
}
`;

export const BENT_VERT = /* glsl */`${COMMON}
varying vec3 vR; varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying float vB;
void main(){
  vec3 p=position; float d=-p.z; vB=bendS(d); vR=vec3(p.x,p.y,d); vN=vec3(normal.xy,-normal.z); vUv=uv;
  p.x+=bend(d); vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

export const ROAD_FRAG = /* glsl */`${COMMON}${LIGHT}
${LAND_GROUND}
varying vec3 vR; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
uniform sampler2D tA, tN, tRefl; uniform mat4 uRVP; uniform float uWet;
float band(float x,float c,float w,float aa){ return smoothstep(w+aa,w-aa,abs(x-c)); }
float arrow(vec2 q,float aa){                 // q.x across, q.y along (0..6)
  float st=band(q.x,0.,.11,aa)*smoothstep(0.,.05,q.y)*smoothstep(4.02,3.98,q.y);
  float hw=(6.-q.y)*.24; float hd=smoothstep(hw+aa,hw-aa,abs(q.x))*step(3.7,q.y)*step(q.y,6.);
  return max(st,hd);
}
void main(){
  vec3 P=vR; float s=P.z+uS, t=inT(s), dist=length(vW-cameraPosition), x=P.x;
  float main_=smoothstep(7.5,7.4,abs(x)), opp=(1.-t)*smoothstep(11.,11.1,x)*smoothstep(23.6,23.5,x);
  vec2 uvA=vec2(x,P.z+uSl)/3.; float wet=1.; vec3 a=texture2D(tA,uvA).rgb, a2=texture2D(tA,uvA*.27+.3).rgb;
  vec3 alb=a*mix(.75,1.45,a2.r*3.2)*1.75;
  float lane=(x+5.4)/3.6, lx=fract(lane)-.5;
  float track=exp(-pow((abs(lx*3.6)-.78)/.33,2.));            // polished wheel tracks
  alb*=1.-.22*track*main_; alb*=.82+.36*vn(vec2(x*.35,s*.05));
  float seam=band(mod(s,30.),15.,.05,.03+dist*.002); alb*=1.-.35*seam*main_;
  float patch_=step(.86,h21(floor(vec2(lane,s/22.)))); alb*=1.-.22*patch_*main_;
  float aa=max(fwidth(x),.004), as_=max(fwidth(P.z),.01);
  if(t<.5&&(x<-8.6||x>25.2)&&zBridge(s)>.5) discard;                 // open water beside the deck
  float dash=smoothstep(8.+as_,8.-as_,mod(s,20.))*smoothstep(0.,as_,mod(s,20.));
  dash=mix(dash,.4,smoothstep(2.,14.,as_));
  float ln=max(band(abs(x),5.4,.1,aa), band(abs(x),1.8,.075,aa)*dash);
  float as2=mod(s,300.)-70.; if(as2>0.&&as2<6.&&abs(x)<5.4) ln=max(ln,arrow(vec2(lx*3.6,as2),aa));
  ln*=main_;
  float ox=x-17.3; ln=max(ln,opp*max(band(abs(ox),5.4,.1,aa),band(abs(ox),1.8,.075,aa)*dash));
  float wear=smoothstep(.12,.62,vn(vec2(x*9.,s*2.6))*.6+vn(vec2(x*31.,s*17.))*.55); wear=mix(wear,.8,smoothstep(20.,90.,dist));
  float zp=zPalm(s); alb=mix(alb,mix(vec3(.56,.54,.47),vec3(.60,.36,.045),zp*(step(abs(x-5.4),.6)+step(abs(x-11.9),.6))),ln*wear*.92);
  float grd=1.-max(main_,opp); alb=mix(alb,vec3(.028,.027,.022)*(.5+vn(vec2(x,s)*.7)),grd*(1.-t)); if(zp>.01) alb=mix(alb,vec3(.0085,.0145,.0070)*(.35+.9*vn(vec2(x,s)*.45)+.8*vn(vec2(x*7.,s*5.))*smoothstep(60.,15.,dist)),grd*(1.-t)*zp); alb=mix(alb,vec3(.09),grd*t);
  float m=mod(s,CYC); if(m>=${L0}.&&t<.5){ ${GROUND_CALL} }
  vec3 nm=texture2D(tN,uvA).xyz*2.-1.;
  vec3 N=normalize(vec3(nm.x*.45,1.,nm.y*.45));
  vec3 li=lamps(P,N,0.)+ambient(N,s);
  float ao=1.;                                                // soft contact shadows
  for(int i=0;i<NCAR;i++){ vec4 k=uCar[i]; vec2 q=abs(vec2(x-k.x,P.z-k.y))-k.zw;
    if(max(q.x,q.y)<1.6){ float m=smoothstep(.85,-.55,q.x)*smoothstep(.9,-.5,q.y); ao*=1.-.94*m; } }
  if(inTown(s)>.5&&t<.5){                                       // the roadside trees stand in front of the lamps: leaf shadows across the lanes
    float ed=max(smoothstep(3.5,-6.5,x),smoothstep(12.,22.,x)), gate=smoothstep(.30,.62,vn(vec2(s*.045,x>8.?9.:2.))); vec2 q=vec2(x*1.1+s*.12,s*.62); float lf=vn(q*.9)*.5+vn(q*2.3+4.)*.32+vn(q*5.7)*.18*smoothstep(70.,20.,dist);
    li*=1.-.74*ed*gate*smoothstep(.40,.60,lf); }
  if(m>=${AQUA[0]}.&&m<${AQUA[1]}.) li*=.62+1.5*caus(vec2(x,m-${AQUA[0]}.)*.42);                    // ripples of light on the road under the sea
  li=li*ao+extras(P,N)*mix(.25,1.,ao);
  vec3 c=alb*li;
  // reflections: mirrored render, smeared vertically like damp tarmac
  vec3 V=normalize(cameraPosition-vW); float nv=max(V.y,0.);
  float F=.035+.60*pow(1.-nv,5.);
  vec4 rp=uRVP*vec4(vW,1.); vec2 ruv=rp.xy/rp.w*.5+.5; ruv+=nm.xy*vec2(.006,.02)/(1.+dist*.04);
  float puddle=smoothstep(.42,.78,vn(vec2(x*.32,s*.045)+7.)); float rough=mix(1.,.45,puddle*(1.-t))*mix(1.,.8,track);
  vec3 rf=vec3(0); float wt=0.; float jt=h21(gl_FragCoord.xy)-.5;
  for(int i=-3;i<=3;i++){ float w=exp(-float(i*i)*.14); float o=(float(i)+jt)*.0135*rough;
    vec2 u=ruv+vec2(o*.10,o); rf+=min(textureLod(tRefl,u,1.2+2.*rough).rgb,vec3(9.))*w; wt+=w; }
  rf/=wt;
  c+=rf*F*uWet*wet*mix(1.05,.62,t)*mix(1.,.45,ln)*(1.-grd)*mix(.7,1.35,puddle)*mix(.4,1.,ao);
  float zh=zHills(s); if(zh>.5){                                       // fallen petals gather along the verges
    float ed=smoothstep(3.9,6.6,abs(x))*(1.-main_*.45)+.02; if(x>8.2) ed=smoothstep(6.,8.6,abs(x-17.3)); vec2 pc=vec2(x,s)*24.; float pk=step(1.-.34*ed*vn(vec2(x*.7,s*.33)),h21(floor(pc)))*step(length(fract(pc)-.5),.42);
    pk=mix(pk,.10*ed,smoothstep(14.,55.,dist)); c=mix(c,vec3(.80,.50,.56)*(li+vec3(.05,.036,.03)*ed),pk); }
  float zc=zCity(s); if(zc>.01&&x>-13.6&&x<29.6&&grd>.5){            // city pavement: wet slabs
    vec2 sl=vec2(x*1.6,s*1.1), sf=abs(fract(sl)-.5); float jn=smoothstep(.5,.46,max(sf.x,sf.y)); vec3 pa=vec3(.20,.19,.18)*(.6+.5*h21(floor(sl)))*(.6+.8*a.r*3.)*mix(1.,.55+.45*jn,smoothstep(80.,20.,dist));
    c=mix(c,pa*li+rf*F*1.1,zc); }
  gl_FragColor=vec4(fogged(c,P,dist),1.);
}`;

const AQUA_GLSL = `
// one fish in its own frame, nose towards +x, about 1 long: body, tail fin and a little back fin
float fish(vec2 p, float w){ p.y+=sin(p.x*3.4-w)*.055*(.6-p.x); float b=1.-length(vec2(p.x/.46,p.y/(.17+.05*p.x))); float t=step(p.x,-.34)*step(-.62,p.x)*step(abs(p.y),(-p.x-.30)*.75); return max(smoothstep(0.,.14,b),max(t,step(abs(p.x+.02),.13)*step(0.,p.y)*step(p.y,.24-.5*abs(p.x+.06)))); }
// the sea behind the glass: P = point on the pane, d = ray out of the car (z ahead), z0 = metres since the tunnel began
vec3 sea(vec3 P, vec3 d, float z0){
  float sd=d.x<0.?-1.:1., up=clamp(d.y,-1.,1.); vec3 mid=vec3(.004,.050,.120), c=mix(vec3(.0015,.012,.036),vec3(.012,.135,.27),smoothstep(-.25,.75,up)); c*=.75+.5*vn(vec2(d.x*3.+z0*.01,d.y*4.));
  if(up>.04){ float t=(17.-P.y)/up; vec2 q=vec2(P.x+d.x*t,z0+d.z*t); float f=exp(-t*.030); c+=vec3(.12,.50,.80)*caus(q*.16)*f*.75;                 // the moonlit surface overhead
    t=(11.5-P.y)/up; f=exp(-t*.022); q=vec2(P.x+d.x*t,z0+d.z*t+uTime*2.1); vec2 cl=floor(q/vec2(17.,23.)), e=fract(q/vec2(17.,23.))*vec2(17.,23.)-vec2(8.5,11.5); float h=h21(cl+3.); if(h>.45){ e+=(vec2(h21(cl),h21(cl+7.))-.5)*vec2(6.,8.);   // rays and sharks gliding over
      if(h>.72){ float wg=sin(uTime*1.6+h*40.); float m=1.-length(vec2(e.x/(3.4-.35*wg),(e.y-abs(e.x)*.42)/1.25)); m=max(m,step(abs(e.x),.07)*step(e.y,0.)*step(-4.2,e.y)); c*=1.-.88*smoothstep(0.,.10,m)*f; }
      else c*=1.-.88*fish(vec2(e.y,e.x)/5.2,uTime*4.)*f; } }
  float ax=max(abs(d.x),.02);
  for(int i=2;i>=0;i--){ float k=float(i), X=i==0?9.8:(i==1?14.5:23.), t=(X-abs(P.x))/ax; if(t>90.) continue; vec3 H=P+d*t; float f=exp(-t*.034), dr=i==1?-1.:1., z=H.z+z0; vec2 cs=i==0?vec2(1.5,.85):(i==1?vec2(4.6,2.3):vec2(30.,9.));
    vec2 q=vec2((z-dr*uTime*(i==2?1.6:1.1)+sd*37.)*dr,H.y+k*.7); vec2 cl=floor(q/cs), e=(fract(q/cs)-.5)*cs; float h=h21(cl+k*31.+sd*5.), g=i==2?step(.45,h):step(i==0?.52:.60,h)*step(.56,vn(cl*vec2(.11,.38)+k*9.));
    if(g>.5&&H.y>.4){ e+=(vec2(h21(cl+2.),h21(cl+8.))-.5)*cs*.45; float L=i==0?.55+.4*h:(i==1?1.6+1.1*h:7.5), m; bool jl=i==1&&h>.86; if(jl){ float pu=.5+.5*sin(uTime*2.+h*60.); vec2 j=(e-vec2(0.,.25))/(.62+.10*pu); float bell=smoothstep(1.,.82,length(j*vec2(1.,1.25-.2*pu)))*smoothstep(-.12,.02,j.y), tn=step(j.y,.02)*smoothstep(.0,-.25,j.y+.02)*smoothstep(-2.6,-.4,j.y)*smoothstep(.75,.35,abs(j.x))*smoothstep(.55,.95,abs(sin(j.x*13.+sin(j.y*4.+uTime*1.5+h*9.)*1.1))); m=0.; c+=(h>.93?vec3(1.,.22,.62):vec3(.35,.45,1.))*(bell*(.20+.75*smoothstep(.35,.95,length(j)))+tn*.30)*f*.85; } else m=fish(e/L,uTime*(i==2?3.:9.)+h*50.); vec3 a=i==2?vec3(.002,.018,.045):(h>.93?vec3(.95,.30,.05):(h>.88?vec3(.90,.62,.10):(h>.78?vec3(.08,.28,.85):vec3(.34,.52,.62)))); if(i<2) a*=(.10+.62*pow(smoothstep(-.16,.15,e.y/L),1.6))*(1.-.6*step(abs(abs(e.x/L-.06)-.12),.035)*step(.88,h))*(.75+.5*vn(e*22./L)); c=mix(c,mix(mid,a,f),m); }
    if(i<2){ float n=vn(vec2(z*.55+k*40.,sd*3.))*1.9+vn(vec2(z*2.3,k+sd))*.9, hh=n*(i==0?.95:1.35)-.1; float r=smoothstep(hh+.10,hh-.05,H.y); if(r>0.){ float w=h11(floor(z*.42+vn(vec2(z*1.3,H.y))*1.2)+k*17.+sd); vec3 a=w<.28?vec3(.95,.20,.34):(w<.5?vec3(1.,.48,.10):(w<.68?vec3(.62,.24,.95):(w<.84?vec3(.10,.72,.58):vec3(.85,.80,.42)))); a=mix(a,vec3(.30,.34,.36),.35); float br=vn(vec2(z*9.+sin(H.y*7.)*1.3,H.y*2.6))*.6+vn(vec2(z*17.,H.y*15.))*.4; a*=(.03+.62*br*br)*(.18+.5*caus(vec2(z,H.y)*.8)+.75*smoothstep(hh-.9,hh,H.y)); c=mix(c,mix(mid,a,f),r); } } }   // coral along the sea bed
  c+=vec3(.03,.13,.23)*pow(vn(vec2((d.x/max(up+.35,.12))*3.+uTime*.05,z0*.02)),3.)*smoothstep(-.2,.6,up);                                        // shafts of light
  return c;
}`;

export const WALL_FRAG = /* glsl */`${COMMON}${LIGHT}
${AQUA_GLSL}
varying vec3 vR; varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying float vB;   // vUv.x = part id, vB = turn of the road, so walls in a bend are lit on the side you see
uniform sampler2D tC, tC2; uniform float uKind;
float groove(float v,float c,float w){ return smoothstep(w,0.,abs(v-c)); }
void main(){
  vec3 P=vR; float s=P.z+uS, t=inT(s), id=vUv.x; vec3 N=normalize(vN); float dist=length(vW-cameraPosition); { vec3 vv=cameraPosition-vW; if(dot(vec3(N.xy,N.x*vB-N.z),vv)<0.) N=-N; }
  if(uKind<.5){ if(t<.5) discard; }                                   // tunnel lining
  else { if(t>.5) discard; if(uKind>3.5){ if(inPalm(s)<.5) discard; } else if(uKind>2.5){ if(inTown(s)<.5||id<5.5&&id>4.5&&fract(s/2.)>.03) discard; } else if(uKind>1.5){ float z=mod(s,CYC); if(!(z>14620.&&z<15000.)) discard; }
         else if(abs(P.x)<8.&&inPalm(s)>.5||id>4.5&&fract(s/4.)>.03&&id<5.5) discard; }
  vec3 alb,c; float far=smoothstep(60.,160.,dist);
  vec3 tx=texture2D(tC,vec2(s*.16,P.y*.16)).rgb; vec3 t2=texture2D(tC2,vec2(s*.031,P.y*.07+.2)).rgb;
  if(id<.5){                                                           // precast panels
    alb=vec3(.60,.565,.47)*(.55+tx.r*1.15)*(.70+t2.r*1.5);
    float pan=h21(vec2(floor(s/6.),floor(P.y/1.55)+step(0.,P.x)*9.)); alb*=.86+.2*pan;
    float g=max(groove(mod(s+3.,6.),3.,.035+dist*.0015),0.)*(1.-far)*.6;
    float hz=0.,sh=0.; for(int i=0;i<3;i++){ float y0=i==0?1.72:(i==1?3.28:4.72);
      hz+=groove(P.y,y0-.075,.05+dist*.0008); sh+=groove(P.y,y0+.02,.055); }
    alb*=1.-.62*clamp(hz,0.,1.); alb*=1.+.28*clamp(sh,0.,1.); alb*=1.-g;
    if(P.y<1.68){ float k=P.y*26.; float a=1.-smoothstep(25.,75.,dist); N=normalize(N+vec3(0.,cos(k)*.75*a,0.)); alb*=1.-.28*a*(.5-.5*sin(k)); alb*=.9; }
    alb*=mix(.42,1.,smoothstep(.05,1.5,P.y+vn(vec2(s*.6,3.))*.5));       // road grime
    float run=vn(vec2(s*3.1,P.y*.25)); alb*=1.-.22*smoothstep(.55,.9,run)*smoothstep(5.,2.,P.y);
  } else if(id<1.5){ alb=vec3(.11,.10,.085)*(.6+t2.r*1.6);             // ceiling
    alb*=1.-.5*groove(mod(s,6.),3.,.06)*(1.-far);
  } else if(id<2.5){ alb=vec3(.30,.285,.24)*(.7+tx.r);                 // lamp rail
  } else if(id<3.5){ alb=vec3(.20,.19,.165)*(.5+tx.r*1.4);             // kerb
  } else if(id<4.5){ alb=vec3(.19,.195,.20)*(.7+.5*tx.r);              // steel rail
  } else if(id<5.5){ alb=vec3(.14);                                    // posts
  } else if(id>6.5){                                                    // Palm Bay: cast concrete barrier, 6 m sections
    alb=vec3(.47,.47,.45)*(.40+tx.r*1.25)*(.55+t2.r*1.6)*(.86+.22*h11(floor(s/6.)+step(0.,P.x)*31.)); float jt=mod(s,6.);
    alb*=1.-.75*groove(jt,3.,.035+dist*.001)*(1.-far); alb*=mix(.35,1.,smoothstep(0.,.42,P.y+vn(vec2(s*.8,1.))*.22));
    alb*=1.-.35*smoothstep(.5,.9,vn(vec2(s*2.7,P.y*.6)))*smoothstep(1.,.5,P.y); alb*=1.-.55*smoothstep(.62,.80,vn(vec2(s*.33,P.y*9.)))*step(.30,P.y)*step(P.y,.62)*step(.5,vn(vec2(s*.045,4.)));   // rain runs, tyre scuffs
    alb*=1.-.85*step(abs(jt-.6),.32)*step(P.y,.10);                      // drain slots
  } else { alb=vec3(.44,.43,.40)*(.45+tx.r*1.3)*(.6+t2.r*1.7); alb*=1.-.45*groove(mod(s,8.),4.,.04); alb*=mix(.5,1.,smoothstep(0.,1.6,P.y)); }
  float m=mod(s,CYC); bool aq=uKind<.5&&id<1.5&&m>=${AQUA[0]}.&&m<${AQUA[1]}.;
  if(aq){                                                              // aquarium: panes of thick glass in dark steel frames
    float r=abs(mod(m,6.)-3.), fw=.09+dist*.0012, y0=id<.5?.62:-1.; alb=vec3(.10,.115,.13)*(.6+tx.r);
    float fr=max(smoothstep(fw+.03,fw,r),id<.5?max(smoothstep(y0+.02,y0-.02,P.y),max(groove(P.y,3.05,.06+dist*.0008),groove(P.y,5.16,.10))):0.); fr=mix(fr,.10,smoothstep(110.,190.,dist));
    if(fr<.98){ vec3 V=normalize(vW-cameraPosition), d=vec3(V.xy,-V.z); vec3 w=dist>190.?vec3(.006,.052,.115):sea(P,d,m-${AQUA[0]}.); float F=.03+.5*pow(1.-abs(dot(N,d)),5.); if(dist<70.) w=w*(1.-F)+min(envAt(P,reflect(d,N),.05),vec3(3.))*F*.55; w+=vec3(.5,.9,1.)*.05*smoothstep(fw+.16,fw+.02,r);
      vec3 st=fr>.02?alb*(lamps(P,N,.3)+ambient(N,s)+extras(P,N)):vec3(0.); gl_FragColor=vec4(fogged(mix(w,st,fr),P,dist*.35),1.); return; } }
  vec3 li=lamps(P,N,id>1.5&&id<2.5?.5:0.)+ambient(N,s)+extras(P,N);
  if(id<.5){                                                           // wall-mounted lights spill on the panels
    float side=step(0.,P.x);
    float g=mod(s+side*100.,200.)-100.; float dg=g*g*.35+pow(P.y-2.7,2.)*.8; li+=vec3(.12,1.,.50)*.62*exp(-dg*.9);
    float r=mod(s+side*100.,200.)-40.; float dr=r*r*.22+pow(P.y-3.1,2.)*.42; li+=vec3(.62,1.,.78)*.75*exp(-dr*.8);
  }
  vec3 led=vec3(0.); if(uKind<.5&&id<.5&&m>=${RAINBOW[0]}.&&m<${RAINBOW[1]}.){      // rainbow tunnel: three lines of light along each wall with pulses running ahead of you
    float n=m-${RAINBOW[0]}.; for(int i=0;i<3;i++){ float k=float(i), y0=i==0?1.72:(i==1?3.28:4.72), w=.035+dist*.0011, u=fract(n/36.-uTime*(.9+.25*k)+k*.37+step(0.,P.x)*.5), pu=smoothstep(.0,.06,u)*pow(1.-u,3.); vec3 hu=max(.5+.75*cos(6.2832*(n*.006-uTime*.10+k*.14+vec3(0.,.33,.67))),0.);
      float dy=abs(P.y-y0); led+=hu*(.55+4.*pu)*(smoothstep(w,w*.35,dy)*2.2+.10*exp(-dy*3.6)); } alb*=.55; }
  if(id>6.5){ float z=P.z-2.1, ax=(P.x-uHead.x-uHead.y*z)/max(z,.1); li+=vec3(.86,.93,1.)*uHead.w*step(.3,z)*exp(-ax*ax*9.)*62./(z*z*.40+70.)*smoothstep(1.5,.2,(P.y-.66)); }   // rough concrete catches the headlights even at a grazing angle
  c=alb*li+led;
  if(id>3.5&&id<5.5||id>2.5&&id<3.5){ vec3 V=normalize(cameraPosition-vW); V.z=-V.z; vec3 R=reflect(-V,N); float F=.10+.6*pow(1.-max(dot(N,V),0.),4.);
    c+=min(envAt(P,R,.42),vec3(4.))*F*(id>3.5?.8:.18); }
  gl_FragColor=vec4(fogged(c,P,dist),1.);
}`;

// Props are instanced: iP = (x, y, s, flip)
export const PROP_VERT = /* glsl */`${COMMON}
#ifdef TREE
${LIGHT}
varying vec3 vLi;
#endif
#ifdef TOWN
varying float vB;
#endif
attribute vec4 iP; attribute vec3 iV; attribute vec3 color; attribute float emis;
varying vec3 vR; varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vE; varying vec2 vUv; varying vec3 vI; varying vec3 vL;
void main(){
  vec3 p=position; vec3 n=normal; vL=p;
#ifdef BUILDING
  p*=vec3(iV.x,iV.y,iV.z); vL=p;
#endif
  if(iP.w<0.){ p.x=-p.x; n.x=-n.x; }
#ifdef NEON
  p*=iV.y; vL=p;
#endif
#ifdef TREE
  if(color.x>.99){ float a=uTime*1.3+iP.z+p.x*1.7; p+=vec3(sin(a),sin(a*1.7+p.z)*.5,cos(a*.8+p.y))*.035; }
  p*=iV.x; vL=p;
#endif
#ifdef SPIN
  { float a=uTime*.045; p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy; }
#endif
  float d0=mod(iP.z-uS+120.,CYC)-120.; float d=d0-p.z; vec3 q=vec3(p.x+iP.x,p.y+iP.y,d);
  vR=q; vN=vec3(n.xy,-n.z); vC=color; vE=emis; vUv=uv; vI=iV+vec3(0.,0.,0.);
#ifdef TINT
  vC*=iV;
#endif
#ifdef NEON
  vC=vec3(iP.w);
#endif
#ifdef TOWN
  vB=bendS(d);
#endif
  vec3 w=vec3(q.x+bend(d),q.y,-d); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
#ifdef TREE
  vLi=vec3(0.); if(color.x>.99&&d>-20.){ vec3 Nw=normalize(vN), vv=cameraPosition-w; if(dot(Nw,vec3(vv.xy,-vv.z))<0.) Nw=-Nw; float s=d+uS; vLi=lamps(q,Nw,.85)*1.25+extras(q,Nw)*.8+ambient(Nw,s)*1.6; }
#endif
}`;
export const PROP_FRAG = /* glsl */`${COMMON}${LIGHT}
varying vec3 vR; varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vE; varying vec2 vUv; varying vec3 vI; varying vec3 vL;
#define iVar vC.x
#ifdef TREE
varying vec3 vLi;
#endif
uniform sampler2D tSign;
#if defined(BUILDING)||defined(TOWN)
uniform sampler2D tC, tC2, tShop;
// what you see looking through a pane into a lit box: p on the pane, sz its size, dp its depth, d the ray (z inwards)
vec3 room(vec2 p, vec2 sz, float dp, vec3 d, vec2 id, float shop){
  vec3 iv=1./max(abs(d),vec3(1e-3)); float tx=(d.x>0.?sz.x-p.x:p.x)*iv.x, ty=(d.y>0.?sz.y-p.y:p.y)*iv.y, tz=dp*iv.z, t=min(min(tx,ty),tz); vec3 q=vec3(p,0.)+d*t;
  float h=h21(id+3.7), k=h21(id*1.3+9.1); vec3 ti=h<.42?vec3(1.,.74,.46):(h<.8?vec3(1.,.93,.82):vec3(.80,.92,1.)); float deep=1.-.45*q.z/dp;
  if(t==ty){ if(d.y>0.){ float lz=abs(fract(q.z/2.1+.25)-.5), lx=abs(fract(q.x/3.1+k)-.5); return ti*(.26+3.4*smoothstep(.13,.09,lz)*smoothstep(.40,.36,lx)); } return ti*mix(vec3(.16,.13,.11),vec3(.24),k)*deep; }
  if(t==tz){ if(shop>.5){ vec2 g=q.xy/vec2(.34,.46), c=floor(g), f=fract(g); float a=h21(c+id*5.), b=h21(c*1.7+id); vec3 it=mix(vec3(.75,.70,.62),a<.3?vec3(.75,.16,.12):(a<.5?vec3(.16,.34,.62):(a<.65?vec3(.85,.62,.16):(a<.75?vec3(.2,.5,.28):vec3(.8,.78,.74)))),.72);
      float on=step(.12,f.x)*step(f.x,.9)*step(.1,f.y)*step(f.y,.55+.4*b); return ti*(q.y<2.5?mix(vec3(.10),it*.75,on):vec3(.42)); }
    float ff=step(q.y,.8+1.1*h21(vec2(floor(q.x/1.1),id.x+id.y*3.))); return ti*(.40-.24*ff)*(.8+.35*h21(floor(q.xy*vec2(1.2,.8))+id)); }
  return ti*(shop>.5?.40:.33)*deep*(.85+.15*step(.5,fract(q.z*.8)));
}
#endif
#ifdef TOWN
varying float vB;
#endif
void main(){
  float dist=length(vW-cameraPosition); vec3 N=normalize(vN); vec3 c; float s=vR.z+uS;
#ifdef BUILDING
  if(zCity(s)>.5){
    float sd=h11(vI.x*7.13+vI.y*3.7+vI.z), st=h11(sd*913.+4.), sx=step(.5,abs(N.x)); vec3 Vd=normalize(vW-cameraPosition), wn=vec3(N.xy,-N.z);
    if(abs(N.y)>.5){ gl_FragColor=vec4(fogged(vec3(.012,.012,.014),vR,dist),1.); return; }
    float W=sx>.5?vI.z:vI.x, u=(sx>.5?vL.z:vL.x)+W*.5, y=vL.y; vec3 d=vec3(sx>.5?Vd.z:Vd.x,Vd.y,max(-dot(Vd,wn),.02));   // ray in facade space
    vec3 tA=texture2D(tC,vec2(u+sd*37.,y)*.21).rgb, tB=texture2D(tC2,vec2(u+sd*11.,y)*.047).rgb;
    float gls=step(st,.34), fh=mix(3.3,3.75,gls), nb=max(1.,floor(W/(gls>.5?1.55:(st<.68?2.7:3.6)))), bw=W/nb, y0=4.4;
    vec3 wall=(st<.34?vec3(.10,.105,.115):(st<.52?vec3(.40,.37,.33):(st<.68?vec3(.27,.20,.16):(st<.84?vec3(.44,.43,.42):vec3(.20,.205,.22)))))*(.35+tA*1.15)*(.55+tB*1.25);
    if(st>.52&&st<.68){ vec2 tq=vec2(u/.24+.5*floor(y/.09),y/.09), tf=abs(fract(tq)-.5); wall*=mix(1.,(.75+.4*h21(floor(tq)))*(1.-.35*step(.44,max(tf.x,tf.y))),smoothstep(38.,12.,dist)); }   // glazed brick
    wall*=1.-.38*smoothstep(.45,.95,vn(vec2(u*1.9+sd*50.,y*.10)))*smoothstep(0.,6.,vI.y-y);                             // rain streaks
    vec3 li=lamps(vR,N,.35)+extras(vR,N)+vec3(.030,.025,.027)+mix(neonCol(floor(s/40.)),vec3(1.,.8,.6),.5)*.10*exp(-y*.055);
    vec3 Rr=reflect(vec3(Vd.xy,-Vd.z),N); float fr=.05+.75*pow(1.-clamp(d.z,0.,1.),4.); vec3 rfl=min(envAt(vR+N*.2,Rr,.10),vec3(2.5))+vec3(.006,.006,.009);
    vec3 o; float fw=max(fwidth(u),fwidth(y));
    if(y>y0){
      float fy=(y-y0)/fh, fl=floor(fy), by=fract(fy)*fh, bi=floor(u/bw), bx=u-bi*bw; vec2 id=vec2(bi,fl)+floor(sd*400.);
      vec4 op=gls>.5?vec4(.05,.55,bw-.05,fh-.10):(st<.68?vec4(bw*.17,.95,bw*.83,fh-.55):vec4(.18,.85,bw-.18,fh-.45));      // opening: x0,y0,x1,y1
      float aa=clamp(fw,.012,.6), in_=smoothstep(op.x-aa,op.x+aa,bx)*smoothstep(op.z+aa,op.z-aa,bx)*smoothstep(op.y-aa,op.y+aa,by)*smoothstep(op.w+aa,op.w-aa,by);
      float ln=smoothstep(.16,.06,abs(by-.12))*(1.-gls); vec3 w=wall*li*(1.+.35*ln)*(1.-.5*smoothstep(.55,.14,by)*step(.18,by)*(1.-gls)); 
      float rc=gls>.5?.06:.26; vec2 q=vec2(bx,by)+d.xy*(rc/d.z); vec3 v; float litF=gls>.5?step(.34,h21(vec2(fl,sd*77.)))*step(.13,h21(id)):step(.50,h21(id+.5)), pow_=.10+.36*h21(id.yx+2.);
      vec3 mean=mix(vec3(1.,.84,.64),vec3(.85,.93,1.),step(.72,h21(id+3.7)))*.30*pow_*litF;
      if(q.x<op.x||q.x>op.z||q.y<op.y||q.y>op.w) v=wall*li*(q.y>op.w?.16:(q.y<op.y?.95:.42));                              // the reveal around the glass
      else { float bl=h21(id*2.1+7.), drop=op.w-(op.w-op.y)*bl*bl*1.05; v=vec3(.004);
        if(litF>.5&&dist<330.){ vec3 rm=room(vec2(gls>.5?mod(u,bw*3.):bx,by),vec2(gls>.5?bw*3.:bw,fh),gls>.5?7.:4.2,d,gls>.5?vec2(floor(bi/3.),fl)+sd*300.:id,0.)*pow_;
          if(q.y>drop) rm=mix(mean*1.6,rm,.12)*(.82+.18*smoothstep(.2,.5,abs(fract(q.y*11.)-.5))); v+=mix(rm,mean*1.3,smoothstep(150.,330.,dist)); } else v+=mean*1.3;
        float mu=gls>.5?0.:smoothstep(.045,.03,abs(q.x-(op.x+op.z)*.5)); v=mix(v*(1.-fr)+rfl*fr*(gls>.5?1.1:.7),wall*li*.35,mu); }
      o=mix(w,v,in_); vec3 av=mix(wall*li,mean*1.2,(op.z-op.x)*(op.w-op.y)/(bw*fh)); o=mix(o,av,smoothstep(.30,1.1,fw/min(bw,fh*.6)));
      if(y>vI.y-.7) o=wall*li*(1.25-.6*smoothstep(vI.y-.55,vI.y-.7,y));
    } else {                                                                                                      // street level
      float n2=max(1.,floor(W/5.6)), sw=W/n2, si=floor(u/sw), sxx=u-si*sw; vec2 id=vec2(si,floor(sd*500.)); float h=h21(id), aa=clamp(fw,.01,.4);
      if(y>3.15&&y<4.2&&h>.10){ vec2 t=vec2((sxx-.25)/(sw-.5),(y-3.15)/1.05); if(N.x>.5) t.x=1.-t.x; if(t.x>0.&&t.x<1.){ float cl=floor(h21(id+5.)*16.); vec3 m=texture2D(tShop,vec2((t.x+mod(cl,2.))*.5,1.-(floor(cl*.5)+1.-t.y)*.125)).rgb; o=m*m*(.62+.25*sin(t.x*3.14))+wall*li*.1; } else o=wall*li*.6; }
      else if(h<.24&&h>.10){ float r=abs(fract(y*7.)-.5); o=vec3(.30,.31,.32)*(.5+.6*tA.r)*(.55+r*.9)*li; o*=.4+.6*step(.12,sxx)*step(sxx,sw-.12); }                                               // rolled-down shutter
      else { vec4 op=vec4(.30,.42,sw-.30,2.95); float in_=smoothstep(op.x-aa,op.x+aa,sxx)*smoothstep(op.z+aa,op.z-aa,sxx)*smoothstep(op.y-aa,op.y+aa,y)*smoothstep(op.w+aa,op.w-aa,y);
        vec2 q=vec2(sxx,y)+d.xy*(.18/d.z); vec3 v=vec3(.02); if(q.y<op.w&&q.x>op.x&&q.x<op.z) v=room(vec2(clamp(q.x,.05,sw-.05),clamp(q.y,.05,3.05)),vec2(sw,3.1),6.5,d,id,1.)*(.38+.42*h21(id+8.)); else v=wall*li*.4;
        float mu=smoothstep(.05,.03,abs(fract(sxx/sw*3.+.5)-.5)*sw/3.); v=mix(v*(1.-fr)+rfl*fr,vec3(.03)*li+.004,mu*step(q.y,op.w)); o=mix(wall*li*.7,v,in_); }
    }
    gl_FragColor=vec4(fogged(o,vR,dist),1.); return;
  }
  float seed=vI.x*7.13+vI.y*3.7+vI.z; vec2 g=abs(N.x)>.5?vec2(vL.z,vL.y):vec2(vL.x,vL.y);
  vec2 cell=vec2(2.1,3.3), id=floor(g/cell), f=fract(g/cell);
  float row=h21(vec2(id.y,seed)), zc=zCity(s), on=step(row>.8?.25:mix(.955,.66,zc),h21(id+seed)); if(row<.35) on*=mix(.15,.6,zc);
  float win=step(.1,f.x)*step(f.x,.92)*step(.3,f.y)*step(f.y,.82)*step(abs(N.y),.5);
  vec3 wc=mix(vec3(1.,.80,.50),vec3(.72,.88,1.),step(.45,h21(vec2(seed,id.y))));
  c=vec3(.0055,.0056,.0066)*(.6+.5*h11(seed))+wc*win*on*(.035+.17*h21(id.yx+seed)*h21(id+seed*2.)); c+=vec3(.012,.008,.004)*exp(-vL.y*.08);
  c*=1.+2.2*zc+1.6*zBridge(s);
  c*=exp(-dist*mix(.0011,.0006,zBridge(s)));
  gl_FragColor=vec4(c,1.); return;
#endif
#ifdef TOWN
  { // Old apartment blocks and offices. vE = what this surface is, uv = metres along the wall and up, vI = seed, brightness, share of lit windows
    float st=floor(vE+.5), sd=h11(vI.x*37.1), u=vUv.x, y=vL.y; vec3 Vd=normalize(vW-cameraPosition), wn=normalize(vec3(N.xy,N.x*vB-N.z)); if(dot(wn,Vd)>0.){ wn=-wn; N=-N; }
    if(st>19.5){ gl_FragColor=vec4(fogged(vC*(vE-20.),vR,dist),1.); return; }                                            // lamps
    float sx=step(.5,abs(N.x)); vec3 d=vec3(sx>.5?Vd.z:Vd.x,Vd.y,max(-dot(Vd,wn),.02)); vec2 wp=sx>.5?vec2(vL.z,y):vec2(vL.x,y);
    vec3 tA=texture2D(tC,wp*.20+sd*7.).rgb, tB=texture2D(tC2,wp*.043+sd*3.).rgb, wall=vC*vI.y*(.40+tA*1.15)*(.50+tB*1.35); float fw=max(fwidth(u),fwidth(y));
    if(vC.x>vC.z*2.){ vec2 tq=vec2(wp.x/.23+.5*floor(y/.085),y/.085), tf=abs(fract(tq)-.5); wall*=mix(.93,(.78+.36*h21(floor(tq)))*(1.-.35*step(.43,max(tf.x,tf.y))),smoothstep(34.,10.,dist)); }   // brick
    wall*=1.-.42*smoothstep(.45,.95,vn(vec2(wp.x*1.7+sd*50.,y*.09)));                                                    // years of rain
    vec3 li=lamps(vR,N,.40)*1.35+extras(vR,N)+ambient(N,s)*1.3+vec3(1.,.64,.32)*(.055+.20*exp(-max(y,0.)*.085))                 // street light from below
      +vec3(.090,.066,.062)*max(dot(N,vec3(.42,.35,-.84)),0.);                                                            // the last of the evening on the walls that face it
    vec3 o=wall*li;
    if(st>.5&&abs(N.y)<.5){
      float fh=3.05, bw=st<1.5?2.9:(st<2.5?3.:(st<3.5?6.:(st<4.5?1.5:3.))), yy=y-.6, fl=floor(yy/fh), by=yy-fl*fh, bi=floor(u/bw), bx=u-bi*bw; vec2 id=vec2(bi,fl)+floor(sd*400.);
      vec4 op=st<1.5?vec4(.72,1.0,2.18,2.35):(st<2.5?vec4(.35,.06,2.65,2.25):(st<3.5?vec4(3.3,1.,5.3,2.1):(st<4.5?vec4(.09,.55,1.5,2.95):(st<5.5?vec4(1.15,1.25,1.85,1.95):vec4(.05,.95,2.95,2.35)))));   // the opening
      float skip=st>4.5&&st<5.5?step(mod(bi+floor(sd*5.),3.),1.5):0., aa=clamp(fw,.012,.6);
      float in_=smoothstep(op.x-aa,op.x+aa,bx)*smoothstep(op.z+aa,op.z-aa,bx)*smoothstep(op.y-aa,op.y+aa,by)*smoothstep(op.w+aa,op.w-aa,by)*step(0.,yy)*(1.-skip);
      float lit=st>3.5&&st<4.5?step(.62,h21(vec2(fl,sd*77.)))*step(.2,h21(id)):step(1.-vI.z,h21(id+.5)), pw=.10+.38*h21(id.yx+2.), hu=h21(id+3.7);
      vec3 mean=(hu<.68?vec3(1.,.62,.29):(hu<.92?vec3(1.,.82,.56):vec3(.55,.76,1.)))*.23*pw*lit;
      vec3 Rr=reflect(vec3(Vd.xy,-Vd.z),N); float fr=.06+.7*pow(1.-clamp(d.z,0.,1.),4.); vec3 rfl=min(envAt(vR+N*.2,Rr,.12),vec3(2.))+vec3(.009,.009,.014);
      float rc=st>3.5&&st<4.5?.05:.20; vec2 q=vec2(bx,by)+d.xy*(rc/d.z); vec3 v; float bl=h21(id*2.1+7.), drop=op.w-(op.w-op.y)*bl*.95;
      if(q.x<op.x||q.x>op.z||q.y<op.y||q.y>op.w) v=wall*li*(q.y>op.w?.2:.6);
      else { v=vec3(.005); if(lit>.5){ vec3 rm=mean*1.3; if(dist<150.&&st<4.5) rm=mix(room(vec2(clamp(bx,.01,bw-.01),by),vec2(bw,fh),4.,d,id,0.)*pw,rm,smoothstep(90.,150.,dist)); if(q.y>drop||bl>.8) rm=mix(mean*1.7,rm,.12)*(.80+.2*smoothstep(.15,.5,abs(fract(q.x*7.)-.5))); v+=rm; }
        float mu=smoothstep(.045,.03,abs(q.x-(op.x+op.z)*.5))*step(st,3.5); v=mix(v*(1.-fr)+rfl*fr*.8,wall*li*.3,mu); }
      vec3 w=o; if(st>2.5&&st<3.5&&yy>0.){                                                                                  // open corridor: a door and a little lamp for every flat
        float dr=smoothstep(.9-aa,.9+aa,bx)*smoothstep(1.85+aa,1.85-aa,bx)*step(by,2.05); w=mix(w,vec3(.10,.13,.13)*(.6+.8*hu)*(li+.03),dr); vec2 lp=vec2(bx-2.45,by-2.15); float on=step(.12,h21(id+9.));
        w+=wall*vec3(1.,.80,.50)*on*.95*exp(-dot(lp,lp)*.42)*(1.-.6*step(2.62,by)); w+=vec3(1.,.84,.58)*on*3.*smoothstep(.13+aa,.09,length(lp*vec2(1.,1.5))); }
      w*=1.-.35*smoothstep(.10,.0,by)*step(st,1.5); w*=1.-.30*in_;
      o=mix(w,v,in_); float ar=(op.z-op.x)*(op.w-op.y)/(bw*fh)*(1.-skip); vec3 av=mix(wall*li,mean,ar); if(st>2.5&&st<3.5) av+=wall*vec3(1.,.80,.50)*.30; o=mix(o,av,smoothstep(.45,1.4,fw/min(bw,fh*.6)));
    } else if(st>5.5&&abs(N.y)<.5) o*=.62+.38*sin(u*21.)*smoothstep(60.,20.,dist);
    gl_FragColor=vec4(fogged(o,vR,dist),1.); return;
  }
#endif
#ifdef NEON
  float vt=step(vI.z,.5), cl=vI.x; vec2 cv=vt>.5?vec2((vUv.x+mod(cl,8.))/8.,1.-(floor(cl/8.)+1.-vUv.y)*.3125):vec2((vUv.x+mod(cl,4.))*.25,.375-(floor(cl*.25)+1.-vUv.y)*.09375);
  vec3 m=texture2D(tSign,cv).rgb; float pk=max(m.r,max(m.g,m.b)), tube=1.; m*=m; vec2 ed=min(vUv,1.-vUv)*vec2(vt>.5?3.2:13.3,vt>.5?8.:5.)*vI.y;
  vec3 frame=vec3(.16,.165,.175)*(lamps(vR,N,.3)+.03);
  if(abs(N.z)<.5||min(ed.x,ed.y)<.07) c=frame; else { float on=vt>.5&&cl>7.5?1.:step(.02,fract(h11(cl+iVar)*7.)+step(.12,fract(uTime*1.7+iVar))); c=m*(vt>.5&&cl>7.5?1.05:2.6)*on+frame*.05+pow(pk,6.)*m*.7; }
  gl_FragColor=vec4(fogged(c,vR,dist),1.); return;
#endif
#ifdef TREE
  { float leaf=step(.99,vC.x); vec3 al, li; float up=.5-.5*N.y;
    if(leaf>.5){ vec4 m=texture2D(tSign,vUv); if(m.a<mix(.52,.30,smoothstep(15.,90.,dist))) discard; m.rgb/=max(m.a,.05); 
#ifdef LEAF
      m.rgb=mix(m.rgb*m.rgb,vec3(.060,.070,.026),smoothstep(60.,220.,dist)*.6); m.rgb*=vec3(.62,.62,.62);
#else
      m.rgb=mix(m.rgb*m.rgb,vec3(.80,.50,.56),smoothstep(60.,220.,dist)*.6);
#endif
     
      float ao=mix(.30,1.,vC.y*vC.y)*(.80+.35*vC.z), g=max(m.r,max(m.g,m.b)); al=mix(vec3(.050,.082,.030)*(.4+1.3*g),m.rgb*mix(vec3(1.),vec3(1.,.90,.94),vI.z),vI.y)*ao;
      li=vLi; }                                  // petals let light through, so it wraps
    else { float b=vn(vec2(atan(vL.x,vL.z)*5.,vL.y*2.2))*.6+vn(vec2(vL.y*14.,vL.x*9.))*.4; al=vC*(.45+1.2*b); li=lamps(vR,N,.3)+extras(vR,N)+ambient(N,s); }
    float near=smoothstep(15.,8.,abs(vR.x-8.2)-12.)*(1.-.85*zTown(s)); li=li/(1.+max(li.r-.35,0.)*.9); li+=vec3(1.,.76,.58)*near*(.035+.42*up*exp(-max(vR.y-1.6,0.)*.30));    // garden spots at the foot of each roadside tree
    li+=vec3(.010,.014,.026)*max(N.y,0.);                                                                                 // moonlight on the crowns
    gl_FragColor=vec4(fogged(al*li,vR,dist),1.); return; }
#endif
#ifdef HUE
  c=sodAt(s); gl_FragColor=vec4(fogged(c*c*vE,vR,dist),1.); return;                                                       // rings and lamps of the rainbow tunnel
#endif
#ifdef SPIN
  { float a=atan(vL.y,vL.x), r=length(vL.xy); vec3 h=.5+.5*cos(a*2.+uTime*.9+r*.05+vec3(0.,2.1,4.2)); gl_FragColor=vec4(fogged(mix(h*h,vec3(1.),.12)*vE,vR,dist*.6),1.); return; }
#endif
#ifdef SIGN
  vec3 tx=texture2D(tSign,vec2((vUv.x+vI.x)*.5,1.-(1.-vUv.y+vI.y)*.25)).rgb; float front=step(N.z,-.5);
  c=mix(vec3(.05)*(lamps(vR,N,.3)+ambient(N,s)),tx*(.62+lamps(vR,vec3(0.,1.,0.),.5)*.25),front);
#else
  c=vC*(lamps(vR,N,.15)+ambient(N,s)+extras(vR,N))*(1.-step(.01,vE)*step(.5,vE))+vC*vE*(vE<.5?.62+.38*abs(N.x):1.);
#endif
  gl_FragColor=vec4(fogged(c,vR,dist),1.);
}`;

export const CAR_VERT = /* glsl */`${COMMON}
varying vec3 vR; varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vM; uniform mat4 uCarI;
#ifdef ROLES
attribute float role; uniform vec3 uRC[ROLES], uRE[ROLES], uRM[ROLES]; varying vec3 vRC, vRE, vRM;      // a whole traffic car in one draw: each corner knows if it is paint, glass, lamp ...
#endif
void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz;
#ifdef ROLES
  int k=int(role+.5); vRC=uRC[k]; vRE=uRE[k]; vRM=uRM[k];
#endif
  vR=vec3(w.x-bend(-w.z),w.y,-w.z);
  vM=(uCarI*w).xyz; vN=mat3(modelMatrix)*normal; vUv=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const CAR_FRAG = /* glsl */`${COMMON}${LIGHT}
varying vec3 vR; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
uniform float uCab; uniform mat4 uCarI; varying vec3 vM;
uniform vec2 uScan;                                    // garage hologram: the bodywork exists behind uScan.x only (car space z), with a bright edge; y = 0 when off
// how much of a lamp in direction L (car space) reaches M through the windscreen or side glass
float through(vec3 M, vec3 L){
  if(L.y<=.02) return 0.; float t=(1.2-M.y)/L.y; float zh=M.z+L.z*t, xh=M.x+L.x*t;
  float w=smoothstep(.05,.17,zh)*smoothstep(.80,.62,abs(xh));
  float a=max(abs(L.x),1e-3), tx=(.72-sign(L.x)*M.x)/a, yh=M.y+L.y*tx, zs=M.z+L.z*tx;
  return max(w, smoothstep(.84,.90,yh)*smoothstep(1.16,1.10,yh)*smoothstep(-.62,-.5,zs)*smoothstep(.42,.3,zs)*.8);
}
// through() for two lamps of equal height at once. pane() is the part that does not depend on how far along the road they are
// (lx, ly: car-space offset to the lamps, not normalised), duo() finishes it for lamps lz ahead
void pane(vec3 M, vec2 lx, float ly, out float t, out vec2 wx, out vec2 tx, out vec2 sy){
  t=(1.2-M.y)/ly; wx=smoothstep(.80,.62,abs(M.x+lx*t));
  tx=(.72-sign(lx)*M.x)/max(abs(lx),vec2(5e-3)); vec2 yh=M.y+ly*tx; sy=smoothstep(.84,.90,yh)*smoothstep(1.16,1.10,yh)*.8;
}
vec2 duo(float z, vec2 lz, float t, vec2 wx, vec2 tx, vec2 sy){
  vec2 zs=z+lz*tx; return max(smoothstep(.05,.17,z+lz*t)*wx, smoothstep(-.62,-.5,zs)*smoothstep(.42,.3,zs)*sy);
}
float glowAt(vec3 M, vec3 N, vec3 p, float k){ vec3 l=p-M; float d=dot(l,l); return k*max(dot(N,l)*inversesqrt(d)*.75+.25,0.)/(d+.012); }
vec3 cabin(vec3 M, vec3 N, vec3 P){
  vec3 o=vec3(0.); float s=P.z+uS, tn=inT(s), b=floor(s/12.), t, ly; vec2 e=vec2(0.), lx, wx, tx, sy;
  float on=inT((b-.5)*12.)+inT((b+4.5)*12.);          // tunnel at the first and last lamp: 0 = no lamps in reach, 2 = all lit
  if(on>.5){ lx=P.x+vec2(2.9,-2.9); ly=5.95-P.y; pane(M,lx,ly,t,wx,tx,sy);
    if(wx.x+wx.y+sy.x+sy.y>0.) for(int i=-1;i<=4;i++){ float ls=(b+float(i)+.5)*12.; if(on<1.5&&inT(ls)<.5) continue;
      float lz=ls-uS-P.z; vec2 v=duo(M.z,vec2(lz),t,wx,tx,sy); if(v.x+v.y<=0.) continue;
      vec2 d=lx*lx+(ly*ly+lz*lz), q=inversesqrt(d); e+=v*max((N.x*lx+(N.y*ly+N.z*lz))*q*.85+.15,0.)*smoothstep(-.1,.7,ly*q)/(d+2.); } }
  if(tn<.5){ b=floor(s/48.); lx=P.x-vec2(7.,10.4); ly=9.4-P.y; pane(M,lx,ly,t,wx,tx,sy);
    if(wx.x+wx.y+sy.x+sy.y>0.) for(int i=0;i<=1;i++){ float ls=(b+float(i)+.5)*48.; if(inT(ls)>.5) continue;
      float lz=ls-uS-P.z; vec2 v=duo(M.z,vec2(lz),t,wx,tx,sy); if(v.x+v.y<=0.) continue;
      vec2 d=lx*lx+(ly*ly+lz*lz); v*=max((N.x*lx+(N.y*ly+N.z*lz))*inversesqrt(d)*.85+.15,0.)/(d+4.); o+=lampCol(ls)*(v.x+v.y); } }
  vec3 c=sodAt(s)*(e.x+e.y)*15.+o*22.; float zc=zCity(s);
  if(zc>.01){ b=floor(s/40.); vec3 A=neonL(P,b), B=neonL(P,b+1.); lx=-vec2(A.x,B.x); ly=A.y; vec2 lz=vec2(A.z,B.z);
    pane(M,lx,ly,t,wx,tx,sy); vec2 v=duo(M.z,lz,t,wx,tx,sy);
    if(v.x+v.y>0.){ vec2 d=lx*lx+ly*ly+lz*lz; v*=zc*60.*max((N.x*lx+N.y*ly+N.z*lz)*inversesqrt(d)*.8+.2,0.)/(d+40.);
      if(v.x>0.) c+=neonCol(mod(b,CYC/40.))*v.x; if(v.y>0.) c+=neonCol(mod(b+1.,CYC/40.))*v.y; } }
  c+=ambient(vec3(0.,1.,0.),s)*(.22+.35*smoothstep(.72,.9,M.y)*max(N.y,0.));
  float r=glowAt(M,N,vec3(.34,.42,.52),.0115)+glowAt(M,N,vec3(-.36,.42,.50),.0125), dx=sign(M.x)*.60;   // footwells
  r+=glowAt(M,N,vec3(dx,.665,.12),.0016)+glowAt(M,N,vec3(dx,.655,-.22),.0020);   // doors
  r+=glowAt(M,N,vec3(-.055,.61,-.02),.0011)+glowAt(M,N,vec3(-.42,.665,.24),.0011); c+=vec3(1.,.022,.018)*(r*5.*mix(1.,.16,smoothstep(.72,1.02,M.y)));
  c+=vec3(.40,.52,1.)*(3.2*(glowAt(M,N,vec3(.345,.82,.27),.0009)+glowAt(M,N,vec3(-.045,.77,.27),.0008)+glowAt(M,N,vec3(0.,.66,.22),.0004)));
  return c;
}
uniform float uAlpha, uMask;
#ifdef ROLES
varying vec3 vRC, vRE, vRM;
#define uColor vRC
#define uEmis vRE
#define uRough vRM.x
#define uMetal vRM.y
#define uCoat vRM.z
#else
uniform vec3 uColor, uEmis; uniform float uRough, uMetal, uCoat;
#endif
#ifdef USE_TEX
uniform sampler2D tMap;
#endif
void main(){
  if(uScan.y>.5&&uMask<.01&&vM.z>uScan.x) discard;
  vec3 N=normalize(vN), V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N;
  vec4 b=vec4(uColor,uAlpha);
#ifdef USE_TEX
  vec4 m=texture2D(tMap,vUv); b*=m; if(uAlpha>.99&&m.a<.4) discard;
#endif
  vec3 n=vec3(N.xy,-N.z), v=vec3(V.xy,-V.z), R=reflect(-v,n); float nv=clamp(dot(n,v),0.,1.);
  if(uCab>.5&&uMask<.01&&uAlpha>.99&&abs(vM.x)<.79&&vM.z<.93&&vM.z>-1.6&&vM.y<1.225-(vM.z-.10)*.5){
    vec3 Nm=normalize(mat3(uCarI)*N), Vm=mat3(uCarI)*V; vec3 q=cabin(vM,Nm,vR); float fr=1.-nv; fr*=fr; fr*=fr;
    vec3 cc=(b.rgb*(1.-uMetal*.6)+.012+(.10*fr+.05*uMetal)*(1.-uRough))*q;
    float g=(.03+.25*fr)*(1.-uRough); if(g>1e-5) g*=through(vM,reflect(-Vm,Nm));
    if(g>1e-5) cc+=envAt(vR,R,uRough*.6+.05)*g;       // most of the cabin mirrors no glass: skip the costly look outside
    gl_FragColor=vec4(cc,0.); return; }
  vec3 P=vR; float s=P.z+uS; float low=smoothstep(-.1,.7,P.y);
  vec3 li=lamps(P,n,.1)+ambient(n,s)*(.45+.55*low)+(uMask>.01?extras(P,n):vec3(0.));
  vec3 c=b.rgb*(1.-uMetal)*li;
  vec3 F0=mix(vec3(.04),b.rgb,uMetal); vec3 F=F0+(max(vec3(1.-uRough),F0)-F0)*pow(1.-nv,5.);
  float occ=R.y<0.?mix(.35,1.,low):1.;
  c+=envAt(P,R,uRough*uRough+.012)*F*occ;
  if(uCoat>0.){ float f=(.045+.955*pow(1.-nv,5.))*uCoat; c=c*(1.-f)+envAt(P,R,.006)*f*occ; }
  c+=uEmis;
  if(uScan.y>.5&&uMask<.01) c+=vec3(.25,.75,1.4)*1.6*smoothstep(.05,0.,uScan.x-vM.z);
  float a=b.a; if(uAlpha<.99){ a=clamp(b.a+pow(1.-nv,4.),0.,1.); }
  c=fogged(c,P,length(vW-cameraPosition));
  gl_FragColor=vec4(c,uAlpha<.99?a:uMask);
}`;

export const GLOW_VERT = /* glsl */`${COMMON}
attribute vec4 iP; attribute vec4 iC; varying vec2 vQ; varying vec3 vC; uniform float uStatic, uGlowScale;
void main(){
  vQ=position.xy*2.; vec3 w; float k=1.;
  if(uStatic>.5){ float d=mod(iP.z-uS+120.,CYC)-120.; w=vec3(iP.x+bend(d),iP.y,-d); } else w=iP.xyz;
  vec4 v=viewMatrix*vec4(w,1.); float z=-v.z; float sz=abs(iC.w)*uGlowScale*(1.+min(z*.006,1.4));
  v.xyz*=1.-min(.6/max(z,1.),.5); v.xy+=position.xy*sz*(1.-min(.6/max(z,1.),.5));
  vC=iC.rgb*exp(-z*.0016)*smoothstep(1.,7.,z); if(iC.w<0.) vC*=step(.5,fract(uTime*.55+iP.x*.1));
  gl_Position=projectionMatrix*v; if(z<.5||(uStatic<.5&&iC.w==0.)) gl_Position=vec4(2.,2.,2.,1.);
}`;
export const GLOW_FRAG = /* glsl */`precision highp float; varying vec2 vQ; varying vec3 vC;
void main(){ float r=length(vQ); if(r>1.) discard; float g=pow(1.-r,3.)*.35+exp(-r*r*60.)*1.6; gl_FragColor=vec4(vC*g,0.); }`;
