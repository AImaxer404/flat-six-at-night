// Palm Bay: condo towers with real balcony slabs, pastel art-deco blocks by the road, cranes and the far city.
import * as THREE from 'three';
import { U, PALM, within, COMMON, LIGHT, PROP_VERT } from './shaders.js';

const F = 3.3, G0 = 4.4, BAY = 3.4;                          // storey height, height of the street level, window width

// Surface kinds (vE): 0 plain, 1 flats behind glass, 2 glass balustrade + slab edge, 3 solid balustrade, 4 underside of a balcony, 5 deco windows, 6 car park arches, 7 shops, 8 uplit wall, 9 uplit ivy,
// 10 crown wall, 11 flats with the balconies painted on (far away), 12 line light, 13 crown line, 14 ribbon windows, 15 wall beside a line light, 16/17 signs, 18 curtain wall, 20+ lamps.
// vUv = metres along the wall, metres to the nearest line light. vI = seed, paint, line light colour + share of lit rooms.
const VERT = PROP_VERT.replace('varying vec3 vL;\nvoid main', 'varying vec3 vL; varying float vF;\nvoid main').replace('vR=q;', 'q.y=max(q.y,0.); vL.y=q.y-iP.y; vF=iP.w; vR=q;');
const HEAD = /* glsl */`${COMMON}${LIGHT}
varying vec3 vR; varying vec3 vN; varying vec3 vW; varying vec3 vC; varying float vE; varying vec2 vUv; varying vec3 vI; varying vec3 vL; varying float vF;
uniform sampler2D tC, tC2, tSign;
vec3 haze(vec3 c, vec3 P, float dist){ return mix(c,vec3(.0050,.0056,.0100),1.-exp(-dist*.00085)); }
// colour and strength of the light in a flat
vec3 flat_(vec2 un, vec2 id, float share){
  float a=h21(un), on=step(1.-share,a)*step(.24,h21(id+.7)), h=h21(un*1.3+4.1), b=h21(un+17.3); vec3 c=h<.60?vec3(1.,.50,.18):(h<.86?vec3(1.,.72,.42):(h<.95?vec3(.66,.86,1.):vec3(.12,.32,1.)*(.8+.2*sin(uTime*2.3+a*90.))));
  return c*on*(.10+1.75*b*b*b*b)*(.65+.5*h21(id+2.9));
}
vec3 paint(float k){ return k<.5?vec3(.50,.50,.50):(k<1.5?vec3(.44,.40,.35):(k<2.5?vec3(.62,.33,.34):(k<3.5?vec3(.33,.55,.47):(k<4.5?vec3(.62,.53,.38):(k<5.5?vec3(.66,.42,.29):(k<6.5?vec3(.32,.45,.58):vec3(.17,.175,.19))))))); }
vec3 lineCol(float k){ return k<.5?vec3(0.):(k<1.5?vec3(.035,.20,1.):(k<2.5?vec3(.85,.93,1.):(k<3.5?vec3(1.,.05,.03):(k<4.5?vec3(1.,.09,.42):(k<5.5?vec3(.05,.85,.90):(k<6.5?vec3(1.,.46,.10):vec3(.42,.14,1.))))))); }
// a shop: colour of its light, and whether it is open
vec4 shop_(vec2 id){ float h=h21(id), k=h21(id+6.), b=h21(id+8.); vec3 c=k<.62?vec3(1.,.64,.32):(k<.85?vec3(1.,.86,.66):vec3(.62,.86,1.)); float on=step(.38,h); return vec4(c*on*(.55+1.5*b*b),on); }
`;
const FRAG = /* glsl */`${HEAD}
vec3 room(vec2 p, vec2 sz, float dp, vec3 d, vec2 id, float shop, vec3 ti){
  vec3 iv=1./max(abs(d),vec3(1e-3)); float tx=(d.x>0.?sz.x-p.x:p.x)*iv.x, ty=(d.y>0.?sz.y-p.y:p.y)*iv.y, tz=dp*iv.z, t=min(min(tx,ty),tz); vec3 q=vec3(p,0.)+d*t; float k=h21(id*1.3+9.1), deep=1.-.5*q.z/dp;
  if(t==ty){ if(d.y>0.){ vec2 l=vec2(abs(fract(q.x/1.7+k)-.5)*1.7,abs(fract(q.z/1.9+.3)-.5)*1.9); return ti*(.62*deep+7.*smoothstep(.13,.07,length(l))+.5*exp(-dot(l,l)*5.)); } return ti*.3*deep; }
  if(t==tz){ if(shop>.5){ vec2 g=q.xy/vec2(.26,.50), c=floor(g), f=fract(g); float a=h21(c+id*5.), b=h21(c*1.7+id); vec3 it=a<.2?vec3(.52,.30,.26):(a<.4?vec3(.30,.36,.42):(a<.6?vec3(.58,.46,.28):vec3(.66,.62,.56))); return ti*mix(vec3(.42),it*.7,step(.12,f.x)*step(f.y,.3+.5*b)*step(q.y,2.3)*step(.25,h21(vec2(floor(q.x/1.3),id.x))))*(.12+1.25*exp(-pow((fract(q.x/1.7+k)-.5)*3.4,2.))*smoothstep(.2,2.4,q.y)); }
    float ff=step(q.y,.7+1.3*h21(vec2(floor(q.x/.9),id.x+id.y*3.))); return ti*(.62-.42*ff); }
  return ti*(.55*deep);
}
void main(){
  float st=floor(vE+.5), dist=length(vW-cameraPosition), s=vR.z+uS;
  if(st>19.5){ gl_FragColor=vec4(haze(vC*(vE-20.),vR,dist),1.); return; }
  vec3 N=normalize(vN), Vd=normalize(vW-cameraPosition), wn=vec3(N.xy,-N.z); if(dot(wn,Vd)>0.){ wn=-wn; N=-N; }
  float sd=h11(vI.x*37.1), hs=floor(sd*400.), u=vUv.x, y=vL.y, share=fract(vI.z), kl=floor(vI.z+.001), near=step(abs(vR.x-8.),62.);
  vec3 LC=lineCol(kl);
  if(st>15.5&&st<17.5){                                                                                                // signs
    float vt=step(st,16.5), cl=vI.x; vec2 cv=vt>.5?vec2((u+cl)*.125,.5+vUv.y*.5):vec2((u+mod(cl,2.))*.5,.5-(floor(cl*.5)+1.-vUv.y)*.125); vec3 m=texture2D(tSign,cv).rgb; m*=m; vec3 o=abs(N.z)>.5?m*(2.4+.0*u)+.004:vec3(.10)*lamps(vR,N,.3)+.004;
    gl_FragColor=vec4(haze(o,vR,dist),1.); return; }
  vec2 wp=vec2(u,y); vec3 tA=texture2D(tC,wp*.19+sd*7.).rgb, tB=texture2D(tC2,wp*.041+sd*3.).rgb, wall=vC*paint(vI.y)*(.55+tA*.9)*(.55+tB*1.25);
  if(near>.5) wall*=1.-.30*smoothstep(.5,.95,vn(vec2(u*1.7+sd*50.,y*.10)));                                              // rain marks
  // light on the outside: the street below, the glow of the city, a little blue from the sky
  float road=max(-N.x*sign(vR.x-8.),0.), patch_=.25+.95*smoothstep(.25,.8,vn(vec2(s*.045,sign(vR.x))));
  vec3 li=ambient(N,s)+vec3(.0230,.0340,.0620)*(.70-.45*N.x*sign(vR.x)*step(0.,-N.x*sign(vR.x))+.25*max(-N.z,0.))+vec3(.100,.080,.072)*exp(-max(vR.y,0.)/38.)*(.55+.45*road+.6*max(-N.y,0.));
  if(near>.5) li+=lamps(vR,N,.4)*1.2+extras(vR,N)+vec3(.95,.92,.92)*patch_*.34*exp(-max(vR.y,0.)*.15)*(.30+.9*road+.30*max(-N.z,0.));
  float ld=max(vUv.y,0.); vec3 wash=LC*(1.1*exp(-ld*1.5)+.11*exp(-ld*.40));
  vec3 o=wall*li;
  if(st<.5||st>2.5&&st<3.5){ if(st>.5){ float by=mod(y+.22,${F.toFixed(2)}); o*=by<.24?1.25:.85; } }
  else if(st>3.5&&st<4.5){ float fl=floor((y+.5)/${F.toFixed(2)})-1., bi=floor(u/${BAY.toFixed(2)}); vec2 un=vec2(floor(bi/3.),fl)+hs; vec3 m=flat_(un,vec2(bi,fl)+hs,share); o=wall*(li*.8+m*2.1); }   // lit from the room below it
  else if(st>9.5&&st<10.5||st>12.5&&st<13.5){ vec3 rc=step(.52,h11(vI.x*91.7+.3))*vec3(1.,.035,.022); if(st>12.) o+=rc*3.2; else o+=wall*rc*(1.7*exp(-ld*.42)+.10); }
  else if(st>11.5&&st<12.5) o=kl<.5?o:mix(LC,vec3(dot(LC,vec3(.33))),.18)*3.4;
  else if(st>14.5) { if(st<15.5) o+=wall*wash; }
  vec3 dd=vec3(dot(Vd,vec3(wn.z,0.,-wn.x))*vF,Vd.y,max(-dot(Vd,wn),.03)); float fu=fwidth(u), fy=fwidth(y), fw=max(fu,fy);
  vec3 R=reflect(Vd,wn); float fr=.045+.80*pow(1.-clamp(dd.z,0.,1.),4.); vec2 rc2=floor(vec2(atan(R.x,-R.z)*46.,R.y*60.));
  vec3 rfl=mix(vec3(.022,.018,.019),vec3(.0055,.0085,.0190),smoothstep(-.02,.30,R.y))+vec3(1.,.72,.42)*.16*step(.90,h21(rc2))*smoothstep(.26,.02,abs(R.y))*smoothstep(.030,.004,fw*.02);   // the sky and the city opposite
  bool glass=false;
  if(st>.5&&st<1.5||st>10.5&&st<11.5||st>1.5&&st<2.5){                                                                  // flats
    float bw=${BAY.toFixed(2)}, fh=${F.toFixed(2)}, fl=floor(y/fh), by=y-fl*fh; if(st>1.5&&st<2.5&&by>2.) { fl+=1.; by-=fh; }
    float bi=floor(u/bw), bx=u-bi*bw; vec2 un=vec2(floor(bi/3.),fl)+hs, id=vec2(bi,fl)+hs; vec3 m=flat_(un,id,share); float pier=step(h11(bi*3.7+hs),.20), aa=clamp(fw,.012,.8);
    if(st>1.5&&st<2.5){ vec3 g=m*.34+rfl*fr*1.1+vec3(.004,.005,.007); float rail=smoothstep(1.02-aa,1.02+aa*.2,by)*step(aa,.3), ed=smoothstep(.02+aa,.02-aa,by), post=smoothstep(.04+fu,.02,abs(fract(u/1.13)-.5)*1.13)*smoothstep(.25,.05,fu); o=mix(mix(g,wall*li*.7,max(rail,post*.6)),wall*(li*1.7+m*.12),ed); }
    else {
      float in_=smoothstep(.09-aa,.09+aa,bx)*smoothstep(bw-.09+aa,bw-.09-aa,bx)*smoothstep(2.92+aa,2.92-aa,by)*(1.-pier), sh=h21(id*2.1+7.); vec3 v=vec3(.0035,.004,.006);
      if(m.r+m.b>.002){ vec3 far=m*(.62+.25*smoothstep(1.2,2.9,by)), rm=far; if(dist<240.) rm=mix(room(vec2(bx,by),vec2(bw,2.95),5.,dd,id,0.,m*1.15),far,smoothstep(140.,240.,dist));
        float cl=sh<.30?1.:(sh<.62?step(bx,bw*(sh-.30)*2.6):0.); rm=mix(rm,m*(.52+.16*sin(u*19.)*smoothstep(.2,.05,fu))*(.75+.12*by),cl*.88); v+=rm; }                 // curtains, drawn or half open
      v=v*(1.-fr)+rfl*fr; float mu=smoothstep(.05+fu,.03,abs(bx-bw*.5))*smoothstep(.5,.1,fu); v*=1.-.7*mu; o=mix(wall*li*.62+m*.02,v,in_);
      if(st>10.){ float bal=smoothstep(1.12+aa,1.12-aa,by), sl=smoothstep(.10+aa,.10-aa,by)+smoothstep(3.18-aa,3.18+aa,by); o=mix(o,m*.36+rfl*fr*.6+wall*li*.18,bal*.9); o=mix(o,wall*(li*1.2+m*.3),clamp(sl,0.,1.)); }
      o=mix(o,wall*li*.35+vec3(1.,.68,.38)*share*.055+rfl*fr*.4,smoothstep(.45,1.3,fw/bw));
    }
  } else if(st>17.5&&st<18.5){                                                                                         // curtain wall office
    float bw=1.7, fh=${F.toFixed(2)}, fl=floor(y/fh), by=y-fl*fh, bi=floor(u/bw), bx=u-bi*bw, aa=clamp(fw,.012,.8); vec2 id=vec2(floor(bi/5.),fl)+hs; float on=step(1.-share*.8,h21(id))*step(.2,h21(vec2(fl,sd*71.)));
    vec3 m=mix(vec3(1.,.86,.66),vec3(.80,.92,1.),step(.6,h21(vec2(fl,hs))))*on*(.06+.20*h21(id+3.)), v=vec3(.003,.004,.006); if(on>.5) v+=dist<200.?mix(room(vec2(mod(u,bw*5.),by),vec2(bw*5.,fh),8.,dd,id,0.,m),m*.7,smoothstep(120.,200.,dist)):m*.7;
    v=v*(1.-fr)+rfl*fr*1.4; float fm=max(smoothstep(.05+fu,.03,min(bx,bw-bx)),smoothstep(.36+aa,.36-aa,by)); o=mix(v,wall*li*.35+rfl*fr*.5+m*.05,fm*smoothstep(1.4,.5,fw)); 
  } else if(st>4.5&&st<5.5||st>13.5&&st<14.5){                                                                         // stucco with windows, ribbon windows
    float rb=step(10.,st), bw=mix(3.,1.6,rb), fh=${F.toFixed(2)}, yy=y-${G0.toFixed(2)}, fl=floor(yy/fh), by=yy-fl*fh, bi=floor(u/bw), bx=u-bi*bw, aa=clamp(fw,.012,.7); vec2 id=vec2(bi,fl)+hs, un=vec2(floor(bi/(1.+4.*rb)),fl)+hs; vec4 op=rb>.5?vec4(.04,.95,bw-.04,2.55):vec4(.55,.70,2.45,2.45);
    float in_=smoothstep(op.x-aa,op.x+aa,bx)*smoothstep(op.z+aa,op.z-aa,bx)*smoothstep(op.y-aa,op.y+aa,by)*smoothstep(op.w+aa,op.w-aa,by)*step(0.,yy); vec3 m=flat_(un,id+rb*.5,share)*.9, W=wall*(li+wash)*(1.-.35*smoothstep(.30,.0,abs(by-2.75))*(1.-rb)), v=vec3(.004); vec2 q=vec2(bx,by)+dd.xy*(.16/dd.z);
    if(q.x<op.x||q.x>op.z||q.y>op.w||q.y<op.y) v=W*(q.y>op.w?.25:.7)+m*.25; else { float sh=h21(id*2.1+7.); if(m.r+m.b>.002){ vec3 rm=dist<130.?room(vec2(clamp(bx,.01,bw-.01),by),vec2(bw,fh),4.2,dd,id,0.,m*1.2):m*.7; if(sh<.4||q.y>op.w-(op.w-op.y)*(sh-.4)) rm=mix(rm,m*.8,.85)*(.88+.12*sin(q.y*70.)*smoothstep(.04,.01,fw)); v+=rm; }
      v=v*(1.-fr)+rfl*fr; if(rb<.5){ float mu=max(smoothstep(.05,.03,abs(q.x-1.5)),smoothstep(.04,.025,abs(q.y-1.75))); v=mix(v,wall*li*.6,mu*smoothstep(.1,.03,fw)); } }
    o=mix(W,v,in_); o=mix(o,mix(W,vec3(1.,.7,.4)*share*.08,.35),smoothstep(.45,1.2,fw/bw));
  } else if(st>5.5&&st<6.5){                                                                                           // car park: arches with a deck behind them
    float bw=3.3, fh=3.3, fl=floor(y/fh), by=y-fl*fh, bi=floor(u/bw), bx=u-bi*bw-bw*.5, aa=clamp(fw,.012,.7), hw=1.22; vec2 sec=vec2(floor(u/9.9),fl)+hs;
    #define ARCH(p) max((p).y<1.62?abs((p).x)-hw:length(((p)-vec2(0.,1.62))*vec2(1.,1.08))-hw,.80-(p).y)
    float d=ARCH(vec2(bx,by)), in_=smoothstep(aa*.6,-aa*.6,d), h=h21(sec), pw=h<.24?.10:(h<.55?1.3:3.); vec3 lt=(h21(sec+3.)<.72?vec3(.78,.93,1.):vec3(1.,.70,.36))*pw, W=wall*li*.42;
    vec2 q=vec2(bx,by)+dd.xy*(.42/dd.z); vec3 v; float dq=ARCH(q);
    if(dq>0.) v=W*.35+wall*lt*.16*smoothstep(1.2,2.8,q.y);                                                               // the thick side of the opening
    else { float ty=(dd.y>0.?3.02-q.y:q.y)/max(abs(dd.y),1e-3), z=min(ty,12./dd.z), dz=z*dd.z, ux=u+dd.x*(.42/dd.z+z), hy=q.y+dd.y*z;
      float lx=abs(fract(ux/4.95)-.5)*4.95, lz=abs(fract((dz+1.2)/4.2)-.5)*4.2, tube=smoothstep(.85,.75,lx)*smoothstep(.13,.07,lz);
      if(z<12./dd.z-.001) v=dd.y>0.?lt*(.030+.20*exp(-(lx*lx*.35+lz*lz*1.1))+3.*tube)*(1.-.35*step(.86,fract(ux/3.3))):lt*.05;                                            // ceiling with its tubes and beams, or the floor
      else v=lt*(.035+.17*smoothstep(.3,3.,hy)*exp(-lx*lx*.3))*(1.-.5*step(.6,fract(ux/7.3))*step(hy,2.2));             // the wall at the back
      float cx=u+dd.x*(2.2/dd.z), cy=q.y+dd.y*(1.8/dd.z); if(abs(fract(cx/6.6)-.5)>.455) v*=.22;                                                                      // columns
      cx=u+dd.x*(1.4/dd.z); cy=q.y+dd.y*(1./dd.z); float cr=h21(vec2(floor(cx/2.7),fl+hs)), w=abs(fract(cx/2.7)-.5)*2.7; if(cr>.45&&w<.92-.32*smoothstep(.95,1.45,cy)&&cy<1.45) v=lt*.012+vec3(.5,.02,.01)*.10*step(abs(w-.70),.12)*step(abs(cy-.86),.05); }
    v+=rfl*.02; o=mix(W+wall*lt*.05*exp(-max(d,0.)*5.),v,in_); o=mix(o,W*.6+lt*.05,smoothstep(.45,1.2,fw/bw));
  } else if(st>6.5&&st<7.5){                                                                                           // shops
    float sw=5.6, bi=floor(u/sw), bx=u-bi*sw, aa=clamp(fw,.012,.6); vec2 id=vec2(bi,3.)+hs; vec4 L=shop_(id); float h=h21(id), k=h21(id+4.); vec3 W=wall*(li*.75+L.rgb*.06*exp(-abs(y-3.0)*2.));
    float in_=smoothstep(.45-aa,.45+aa,bx)*smoothstep(sw-.45+aa,sw-.45-aa,bx)*smoothstep(.45-aa,.45+aa,y)*smoothstep(2.9+aa,2.9-aa,y); vec3 v;
    if(h<.22) v=wall*li*(.35+.35*abs(fract(y*6.)-.5)*2.*smoothstep(.12,.03,fw))*step(.12,y);                              // shutter down
    else { vec2 q=vec2(bx,y)+dd.xy*(.22/dd.z); if(q.x<.45||q.x>sw-.45||q.y>2.9||q.y<.45) v=W*.45; else {
        v=vec3(.004); if(L.a>.5){ v=room(vec2(clamp(q.x,.05,sw-.05),min(q.y,3.)),vec2(sw,3.05),6.5,dd,id,1.,L.rgb); vec2 g=vec2(u+dd.x*(1.1/dd.z),y+dd.y*(1.1/dd.z)); float hh=h21(vec2(floor(g.x/.95),hs)), gx=abs(fract(g.x/.95)-.5)*.95; if(hh>.45&&g.y<.75+1.05*fract(hh*7.)&&gx<.17+.12*step(g.y,1.35)) v*=.13; }   // things standing in the window
        v=v*(1.-fr)+rfl*fr; } float mu=max(smoothstep(.055+fu*.5,.035,abs(fract((bx-.45)/(sw-.9)*4.+.5)-.5)*(sw-.9)/4.),smoothstep(.05+fy*.5,.03,abs(y-2.35))); v=mix(v,vec3(.006)+W*.12,mu*smoothstep(.35,.08,fw)); }
    o=mix(W,v,in_); vec3 fc=mix(lineCol(4.+floor(h21(id+1.)*4.)),vec3(1.,.8,.6),.45); float ft=L.a*smoothstep(.12,.04,fw);
    if(k>.90) o+=fc*1.6*ft*smoothstep(.07,.03,abs(y-3.62+.10*sin(u*7.)))*step(1.6,bx)*step(bx,sw-1.6);
    else if(k>.42){ float c=floor(u/.30), hc=h21(vec2(c,hs)), f=fract(u/.30), wd=1.5+k; float le=step(.12,hc)*max(smoothstep(.12,.06,abs(f-.32-.2*step(.6,hc))),step(abs(f-.5),.32)*smoothstep(.05,.02,abs(y-3.48-.30*step(.5,fract(hc*9.))))); o=mix(o,vec3(.01),.7*step(3.28,y)*step(y,3.96)*step(abs(bx-sw*.5),wd+.25)); o+=fc*1.5*ft*le*step(3.46,y)*step(y,3.80)*step(abs(bx-sw*.5),wd); }                    // small lit lettering
  } else if(st>7.5&&st<9.5){                                                                                           // spots at the foot of the wall
    float sp=5., qx=(fract(u/sp)-.5)*sp, w=.35+y*.24, k=exp(-qx*qx/(w*w))/(.55+y*.22)*smoothstep(-.1,.5,y); vec3 W=wall; if(st>8.5){ float lf=vn(wp*5.)*.5+vn(wp*13.)*.5; float iv=smoothstep(.30,.42,vn(vec2(u*.9+sd*9.,y*.10))*.45+vn(wp*2.3)*.18+.42-y*.028); W=mix(wall,vec3(.075,.095,.036)*(.15+1.9*lf*lf),iv); }
    vec3 uc=vec3(1.,.72,.42); o=W*(li+uc*k*.75+wash); o+=uc*3.*smoothstep(.11,.05,length(vec2(qx,y-.35)));
  }
  gl_FragColor=vec4(haze(o,vR,dist),1.);
}`;
// light from the shop windows on the pavement: vUv.y = metres from the wall
const SPILL = /* glsl */`${HEAD}
void main(){ float dist=length(vW-cameraPosition), hs=floor(h11(vI.x*37.1)*400.), x=vUv.x/5.6, bi=floor(x), f=fract(x), d=vUv.y; vec2 id=vec2(bi,3.)+hs; float e=.10+d*.07;
  vec3 c=shop_(id).rgb*smoothstep(0.,e,f)*smoothstep(1.,1.-e,f)*exp(-d*.75)*smoothstep(3.4,2.2,d)*(.7+.6*vn(vec2(vUv.x,d)*3.)); gl_FragColor=vec4(c*.10*exp(-dist*.003),0.); }`;
// The rest of the city, far off: plain boxes that glitter.
const FAR = /* glsl */`${HEAD}
void main(){
  float dist=length(vW-cameraPosition), sd=h11(vI.x*7.13+vI.y*3.7+vI.z), W=abs(vN.x)>.5?vI.z:vI.x, u=(abs(vN.x)>.5?vL.z:vL.x)+W*.5, y=vL.y, hs=floor(sd*600.), st=h11(sd*917.), bw=st<.4?2.6:3.6, fh=3.4, fw=max(fwidth(u),fwidth(y));
  vec2 g=vec2(u/bw,y/fh), id=floor(g)+hs, f=fract(g); vec3 c=vec3(.0050,.0056,.0095)*(.6+.8*sd)+vec3(.018,.012,.008)*exp(-y*.05);
  float share=.16+.26*h11(sd*31.), row=h21(vec2(floor(g.y),hs)), on=step(1.-(row>.88?.8:share),h21(id)), b=h21(id.yx+3.), h=h21(id+9.); vec3 wc=h<.62?vec3(1.,.64,.32):(h<.86?vec3(1.,.86,.64):vec3(.62,.80,1.));
  float w=smoothstep(.08,.2,f.x)*smoothstep(.92,.8,f.x)*smoothstep(.22,.34,f.y)*smoothstep(.88,.78,f.y); vec3 l=mix(wc*on*w*(.05+.60*b*b),vec3(1.,.72,.44)*share*.10,smoothstep(.35,1.1,fw/bw));
  if(st>.80&&vI.y>60.) l+=lineCol(st>.93?3.:1.)*smoothstep(1.2+fw,.6,min(u,W-u))*.8; if(st<.14&&vI.y>50.) l+=lineCol(st<.05?3.:2.)*smoothstep(vI.y-2.4-fw,vI.y-2.,y)*.8;
  c+=l*step(abs(vN.y),.5); gl_FragColor=vec4(haze(c,vR,dist),1.);
}`;

export function buildTowers({ scene, add, Kit, props, glow, steel, tC, tC2 }) {
  let seed = 90210; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[rnd() * a.length | 0];
  const sc = document.createElement('canvas'); sc.width = sc.height = 1024;
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...U, tC: { value: tC }, tC2: { value: tC2 }, tSign: { value: signs(sc) } } });
  // drawn front to back: low blocks, then towers, then the horizon, so hidden walls are never shaded
  const later = (g, o) => { g.traverse(m => { if (m.isMesh) m.renderOrder = o; }); return g; }, one = { main: [], refl: [] };
  const wh = [1, 1, 1], dim = [.55, .55, .56], roofc = [.42, .42, .43];

  // ---------- footprints: closed loops of points with normals, walked left to right as seen from outside ----------
  const lap = P => { let u = 0; P.push({ ...P[0] }); P.forEach((p, i) => { if (i) u += Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z); p.u = u; }); return P; };
  const poly = (V, step = 1e9, arc = 4) => { const P = [], n = V.length, nor = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    for (let i = 0; i < n; i++) { const a = V[(i + n - 1) % n], v = V[i], b = V[(i + 1) % n], n0 = nor(a, v), n1 = nor(v, b), r = v[2] || 0, c = n0[0] * n1[0] + n0[1] * n1[1], t = r * Math.tan(Math.acos(Math.min(1, c)) / 2), dx = -n0[1] * -1, dz = -n0[0];
      const sx = v[0] - dx * t, sz = v[1] - dz * t, cx = sx - n0[0] * r, cz = sz - n0[1] * r, m = r ? arc : 1;
      for (let k = 0; k <= m; k++) { const nx = n0[0] + (n1[0] - n0[0]) * k / m, nz = n0[1] + (n1[1] - n0[1]) * k / m, l = Math.hypot(nx, nz); P.push({ x: cx + nx / l * r, z: cz + nz / l * r, nx: nx / l, nz: nz / l }); }
      const w = V[(i + 1) % n], c2 = nor(w, V[(i + 2) % n]), t1 = (w[2] || 0) * Math.tan(Math.acos(Math.min(1, n1[0] * c2[0] + n1[1] * c2[1])) / 2), L = Math.hypot(w[0] - v[0], w[1] - v[1]) - t - t1, q = Math.floor(L / step), p = P.at(-1); for (let k = 1; k < q; k++) P.push({ x: p.x + n1[1] * L * k / q, z: p.z - n1[0] * L * k / q, nx: n1[0], nz: n1[1] }); }
    return lap(P); };
  const bow = (x0, a, b, back, m = 14) => { const P = []; for (let i = 0; i <= m; i++) { const t = (i / m - .5) * Math.PI, nx = Math.cos(t) / a, nz = -Math.sin(t) / b, l = Math.hypot(nx, nz); P.push({ x: x0 + a * Math.cos(t), z: -b * Math.sin(t), nx: nx / l, nz: nz / l }); }
    for (const [x, z, nx, nz] of [[x0, -b, 0, -1], [back, -b, 0, -1], [back, -b, -1, 0], [back, b, -1, 0], [back, b, 0, 1], [x0, b, 0, 1]]) P.push({ x, z, nx, nz }); return lap(P); };
  const vert = (k, x, y, z, nx, ny, nz, u, v, st, col) => { k.p.push(x, y, z); k.n.push(nx, ny, nz); k.u.push(u, v); k.e.push(st); k.c.push(...col); };
  // wall along a loop; lamp = height of a line light along it
  const wall = (k, L, y0, y1, st, col = wh, off = 0, lamp) => { const O = typeof off === 'function' ? off : () => off, o = k.p.length / 3; for (const p of L) for (const y of [y0, y1]) vert(k, p.x + p.nx * O(p), y, p.z + p.nz * O(p), p.nx, 0, p.nz, p.u, lamp === undefined ? 99 : Math.abs(lamp - y), st, col);
    for (let i = 0; i < L.length - 1; i++) { if (O(L[i]) <= 0 && L[i + 1].u - L[i].u < .01) continue; const a = o + i * 2; k.i.push(a, a + 2, a + 3, a, a + 3, a + 1); } return k; };
  const flat = (k, L, y, a, b, st, col, down) => { const o = k.p.length / 3; L.forEach((p, i) => { for (const d of [a, typeof b === 'function' ? b(p) : b]) vert(k, p.x + p.nx * d, y, p.z + p.nz * d, 0, down ? -1 : 1, 0, p.u, 99, st, col); }); for (let i = 0; i < L.length - 1; i++) { const q = o + i * 2; k.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } return k; };
  // balcony: underside, slab edge and balustrade (tops are never seen from the road)
  const balcony = (k, L, y, d, st, col = wh) => { const f = typeof d === 'function' ? d : () => d, D = L.map(f), o = k.p.length / 3;
    L.forEach((p, i) => { const x = p.x + p.nx * D[i], z = p.z + p.nz * D[i]; vert(k, p.x, y - .2, p.z, 0, -1, 0, p.u, 99, 4, col); vert(k, x, y - .2, z, 0, -1, 0, p.u, 99, 4, col); vert(k, x, y - .2, z, p.nx, 0, p.nz, p.u, 99, st, col); vert(k, x, y + 1.08, z, p.nx, 0, p.nz, p.u, 99, st, col); });
    for (let i = 0; i < L.length - 1; i++) { if (D[i] < .15 && D[i + 1] < .15) continue; const a = o + i * 4; k.i.push(a, a + 1, a + 5, a, a + 5, a + 4, a + 2, a + 6, a + 7, a + 2, a + 7, a + 3); } return k; };
  const at = (L, u) => { let i = 1; while (i < L.length - 1 && L[i].u < u) i++; const a = L[i - 1], b = L[i], t = (u - a.u) / Math.max(b.u - a.u, 1e-4), m = q => a[q] + (b[q] - a[q]) * t; return { x: m('x'), z: m('z'), nx: m('nx'), nz: m('nz') }; };
  const panel = (k, a, b, y0, y1, st, col, da = 99, db = 99) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, o = k.p.length / 3; for (const [p, u, d] of [[a, 0, da], [b, l, db]]) for (const y of [y0, y1]) vert(k, p[0], y, p[1], nx, 0, nz, u, d, st, col); k.i.push(o, o + 2, o + 3, o, o + 3, o + 1); return k; };
  const divide = (k, L, d, y0, y1, every = 3) => { const w = BAY * every; for (let u = w; u < L.at(-1).u - 1; u += w) { const p = at(L, u); if (p.nx < -.4) continue; panel(k, [p.x, p.z], [p.x + p.nx * d, p.z + p.nz * d], y0, y1, 0, wh); } return k; };
  // blank lift wall on the end that faces the driver, with a light strip up both edges (or the middle)
  const blade = (k, x0, x1, z0, z1, H, mid) => { panel(k, [x1, z1], [x1, z0], 0, H, 15, wh, 0, z1 - z0); panel(k, [x0, z0], [x0, z1], 0, H, 15, wh, z1 - z0, 0); panel(k, [x1, z0], [x0, z0], 0, H, 0, wh); const m = (x0 + x1) / 2, h = (x1 - x0) / 2;
    if (mid) { panel(k, [x0, z1], [m, z1], 0, H, 15, wh, h, 0); panel(k, [m, z1], [x1, z1], 0, H, 15, wh, 0, h); k.box(m, H / 2, z1 + .1, .34, H - 2, .2, wh, 12); } else { panel(k, [x0, z1], [m, z1], 0, H, 15, wh, 0, h); panel(k, [m, z1], [x1, z1], 0, H, 15, wh, h, 0); for (const x of [x0, x1]) k.box(x, H / 2, z1, .34, H - 1, .34, wh, 12); } return k; };
  const plant = (k, H, x = 0, z = 0, m = 9) => k.box(x, H + 2.4, z, 9, 4.8, 11, roofc).box(x + 1, H + 5.6, z - 2, 4.5, 2.2, 5, dim).box(x - 2, H + 4 + m / 2, z + 2, .28, m, .28, dim).box(x - 2, H + 4 + m, z + 2, .5, .5, .5, [1, .08, .05], 23);
  const crown = (k, L, H, h, inset) => { wall(k, L, H, H + h, 10, wh, -inset, H); wall(k, L, H + h, H + h + .5, 13, wh, -inset + .05); return wall(k, L, H - .1, H + .35, 13, wh, .3); };

  // ---------- the towers ----------
  const LA = poly([[12, 15, 6], [12, -15, 6], [-12, -15, 3], [-12, 15, 3]]), LB = bow(1, 12, 17, -11), LD = poly([[10, 18, .3], [10, -18, .3], [6, -22, .3], [-6, -22, .3], [-10, -18, .3], [-10, 18, .3], [-6, 22, .3], [6, 22, .3]], BAY, 1), LE = poly([[11, 11, 5], [11, -11, 5], [-11, -11, 5], [-11, 11, 5]], 2.2, 5), LF = poly([[14, 13, 1], [14, -13, 1], [-12, -13, 1], [-12, 13, 1]], 1e9, 2);
  const C1 = poly([[12, 5, .4], [12, -21, .4], [0, -21, .4], [0, 5, .4]], 1e9, 1), C2 = poly([[1, 21, .4], [1, -3, .4], [-12, -3, .4], [-12, 21, .4]], 1e9, 1), T = {
    round: n => far => { const k = new Kit(), H = n * F; wall(k, LA, 0, H, far ? 11 : 1); if (!far) { for (let f = 1; f <= n; f++) balcony(k, LA, f * F, 1.9, 2); divide(k, LA, 1.85, F, H); } blade(k, -5, .5, 13, 17.4, H + 7); wall(k, LA, H, H + 1.3, 0, dim); wall(k, LA, H, H + 5, far ? 11 : 1, wh, -4.5); wall(k, LA, H + 4.6, H + 5.3, 0, wh, -2.6); return plant(k, H + 4, -1, -3, 8); },
    bow: n => far => { const k = new Kit(), H = n * F; wall(k, LB, 0, H, far ? 11 : 1); if (!far) for (let f = 1; f <= n; f++) balcony(k, LB, f * F, p => p.nx > -.5 ? 1.0 + .9 * Math.max(p.nx, 0) : 0, 3); for (const z of [17.8, -17.8]) k.box(-1.5, H / 2 + 2, z, 1.6, H + 4, 1.8, wh).box(-.55, H / 2 + 2, z + .85, .34, H + 2, .34, wh, 12); crown(k, LB, H, 7, 1.2); return plant(k, H + 6, -2, 0, 14); },
    twin: n => far => { const k = new Kit(), H = n * F, h = (n - 8) * F, v = far ? 11 : 1; wall(k, C1, 0, H, v); wall(k, C2, 0, h, v); if (!far) { for (let f = 1; f <= n; f++) { balcony(k, C1, f * F, p => p.nx > .5 ? 2 : p.nx < -.5 ? 0 : 1.1, 2); if (f <= n - 8) balcony(k, C2, f * F, p => p.nx > .5 ? 1 : p.nx < -.5 ? 0 : 1.6, 2); } divide(k, C1, 1.9, F, H, 2); } k.box(-1, H / 2 + 3, 1, 5, H + 6, 9, wh); blade(k, 8, 13.4, 2, 7.2, H + 3.5, 1); wall(k, C1, H, H + 1.2, 0); wall(k, C2, h, h + 1.2, 0); k.box(-7, h + 2.2, 10, 6, 4.4, 8, roofc); return plant(k, H + 1, 5, -10, 9); },
    slab: n => far => { const k = new Kit(), H = n * F; wall(k, LD, 0, H, far ? 11 : 1); if (!far) for (let f = 1; f <= n; f++) balcony(k, LD, f * F, p => p.nx < -.3 ? 0 : (Math.floor(p.u / 10.2 + .01) + f) % 2 ? 1.9 : .9, f % 2 ? 2 : 3); for (const z of [9, -9]) k.box(10.4, H / 2 + 1, z, 2.6, H + 2, .5, wh); blade(k, -3, 3, 20, 24, H + 5, 1); crown(k, LD, H, 3.6, 2.5); return plant(k, H + 1, -1, 4, 9); },
    wave: n => far => { const k = new Kit(), H = n * F, P = LE.at(-1).u; wall(k, LE, 0, H, far ? 11 : 1); if (!far) for (let f = 1; f <= n; f++) balcony(k, LE, f * F, p => 1.45 + 1.05 * Math.sin(p.u / P * 6.2832 * 4 + f * .33), 3); wall(k, LE, H, H + 6, far ? 11 : 1, wh, -3); crown(k, LE, H + 6, 3, 3.5); return plant(k, H + 7, 0, 0, 16); },
    glass: n => far => { const k = new Kit(), H = n * F; wall(k, LF, 0, H, 18, dim); for (const [x, z] of [[14.1, 13.1], [14.1, -13.1], [-12.1, 13.1]]) k.box(x, H / 2 + 2, z, .4, H + 4, .4, wh, 12); if (!far) for (let z = -10.2; z <= 10.2; z += 3.4) k.box(14.3, H / 2, z, .6, H, .14, dim); wall(k, LF, H, H + 4, 15, wh, 0, H); return plant(k, H, 0, 0, 12); },
  };
  const tall = { round: 5.3, bow: 7, twin: 6, slab: 5, wave: 9.5, glass: 4 }, mast = { round: 16, bow: 24, twin: 14, slab: 14, wave: 27, glass: 16 }, rad = { round: 19, bow: 20, twin: 23, slab: 23, wave: 15, glass: 18 }, mx = { round: -3, bow: -4, twin: 3, slab: -3, wave: -2, glass: -2 }, mz = { round: -1, bow: 2, twin: -8, slab: 6, wave: 2, glass: 2 };
  const kinds = [['round', 38], ['bow', 45], ['twin', 42], ['slab', 33], ['wave', 46], ['glass', 40]], tp = kinds.map(() => []), tv = kinds.map(() => []), used = [], free = (x, s, r) => used.every(q => Math.hypot(q[0] - x, q[1] - s) > q[2] + r) && ![2400, 22180].some(o => Math.abs(s - o) < r + 16 && x > -64 - r && x < 80 + r);
  const sites = [[-70, 2205, 24], [92, 2830, 26], [-78, 22705, 26]]; sites.forEach(q => used.push(q));
  for (const [a, b] of PALM) for (const sd of [-1, 1]) for (let s = a + (sd < 0 ? 45 : 70), bag = []; s < b - 40;) {                       // clusters with open sky between them
    const n = 2 + (rnd() * 3.4 | 0); for (let i = 0; i < n && s < b - 40; i++) { if (!bag.length) bag = [0, 1, 2, 3, 4, 0, 2, 3, 1, 5].sort(() => rnd() - .5); const t = bag.pop(), [name, fl] = kinds[t], r = rad[name];
      for (let q = 0; q < 6; q++) { const x = (sd < 0 ? -48 : 64) + sd * (r * .7 + rnd() * rnd() * 70 + (i % 2) * 14), z = s + (rnd() - .5) * 14; if (!free(x, z, r)) continue; used.push([x, z, r]); const low = Math.floor(rnd() * rnd() * (fl - 20)), c = rnd();
        tp[t].push([x, -low * F, z, -sd]); tv[t].push([rnd(), rnd() < .55 ? 0 : rnd() < .5 ? 1 : 7, (c < .40 ? 1 : c < .47 ? 2 : 0) + .22 + rnd() * .17]); glow(x - sd * mx[name], (fl - low) * F + mast[name], z - mz[name], 2.4, .10, .05, -6); break; }
      s += 22 + rnd() * 24; } s += 48 + rnd() * 80; }
  kinds.forEach(([n, f], i) => tp[i].length && add(later(T[n](f)(0).row([T[n](f)(1)], mat, tp[i], tv[i], { main: [240], refl: [30] }, 30), 2)));

  // ---------- low blocks along the pavement (front = +x, the end that faces the driver = +z) ----------
  const low = (W, D, n, st, { r = 0, r2 = 0, ground = 7, brow = 0, lamp = 1 } = {}) => { const k = new Kit(), H = (n - 1) * F + G0, L = poly([[W / 2, D / 2, r], [W / 2, -D / 2, r2], [-W / 2, -D / 2], [-W / 2, D / 2]], 1e9, 6); k.H = H; k.L = L; k.D = D; k.W = W;
    wall(k, L, 0, G0, ground); wall(k, L, G0, H, st, wh, 0, lamp ? H + 1 : undefined); wall(k, L, H, H + 1.1, 15, wh, .12, H + 1); wall(k, L, H + 1, H + 1.16, 12, wh, .22); wall(k, L, G0 - .35, G0 + .05, 0, wh, .5); flat(k, L, G0 - .35, 0, .5, 0, wh, 1);
    if (brow) for (let f = 0; f < n - 1; f++) { const y = G0 + f * F + 2.6; flat(k, L, y, 0, brow, 0, wh, 1); wall(k, L, y, y + .16, 0, wh, brow); } return k.box(-W * .18, H + 1.5, -D * .2, 3.4, 3, 4.4, roofc).box(-1, H + .9, D * .22, 2, 1.6, 1.6, dim).box(1.4, H + .8, D * .05, 1.5, 1.3, 1.3, dim); };
  const NB = {
    deco() { const k = low(14, 26, 5, 5, { r: 5, r2: 2, brow: .7 }), H = k.H; for (const q of [-1.5, -.5, .5, 1.5]) k.box(7.5, H / 2 + 3.4, q * 1.05 - 2, 1.6 - Math.abs(q) * .3, H - G0 + 5 - Math.abs(q) * 1.6, .34, wh); k.box(7.1, H / 2 + 3, -2, .9, H - G0 + 3.6, 4.4, wh); for (const z of [-.05, -3.95]) k.box(7.65, H / 2 + 3, z, .12, H - G0 + 3, .12, wh, 12); return k.box(8.3, G0 - .1, -2, 3.2, .25, 7, wh).box(8.3, G0 - .25, -2, 2.6, .06, 6, [1, .82, .55], 22.2); },
    deco3() { const k = low(13, 21, 3, 5, { r: 3.5, r2: 3.5, brow: .6 }), H = k.H; k.box(3.5, H + 1.6, 0, 7.4, 3.2, 6, wh).box(4, H + 3.8, 0, 6.6, 1.4, 3.8, wh); for (const y of [H + 3.2, H + 4.5]) k.box(y > H + 4 ? 7.35 : 7.25, y, 0, .12, .12, y > H + 4 ? 3.8 : 6, wh, 12); for (const y of [H - 1, H - 1.35, H - 1.7]) wall(k, k.L, y, y + .14, 0, dim, .08); return k; },
    cream() { const k = low(14, 24, 7, 5, { r: 1, brow: 0 }), H = k.H; for (let z = -9; z <= 9; z += 3) k.box(7.25, (H + G0) / 2, z, .5, H - G0, .4, wh); k.box(5, H / 2 + 2.5, 10.2, 6.4, H + 5, 5.4, wh); for (const x of [2.1, 7.9]) k.box(x, H / 2 + 4, 12.95, .13, H - 2, .13, wh, 12); return k.box(5, H + 5.2, 10.2, 7, .3, 6, wh); },
    flats() { const k = low(15, 28, 8, 1, { r: 4, r2: 4, lamp: 0 }); k.i.length = 0; const n = new Kit(), H = 8 * F, L = k.L; wall(n, L, F, H, 1); wall(n, L, 0, F, 7); for (let f = 1; f <= 8; f++) balcony(n, L, f * F, p => p.nx < -.5 ? 0 : 1.6, f === 8 ? 3 : 2); divide(n, L, 1.55, F, H, 2); n.H = H; n.D = 28; n.W = 15; n.L = L; wall(n, L, H + 1.04, H + 1.18, 12, wh, p => p.nx < -.5 ? .02 : 1.64); return n.box(-2, H + 2, -4, 6, 4, 7, roofc); },
    park() { const k = new Kit(), D = 39.6, W = 19.8, H = 5 * F, L = poly([[W / 2, D / 2], [W / 2, -D / 2], [-W / 2, -D / 2], [-W / 2, D / 2]]); wall(k, L, 0, H, 6); wall(k, L, H, H + 1.1, 15, wh, .1, H + 1); wall(k, L, H + 1, H + 1.16, 12, wh, .2); for (let f = 1; f <= 5; f++) { wall(k, L, f * F - .14, f * F + .14, 0, wh, .14); flat(k, L, f * F - .14, 0, .14, 0, wh, 1); } k.box(W / 2 - 2, H / 2 + 2.4, D / 2 + 1.2, 4.6, H + 4.8, 2.6, wh); k.H = H; k.D = D + 5; k.W = W; return k; },
    office() { const k = low(16, 30, 6, 14, { r: 3 }); for (let f = 0; f <= 5; f++) wall(k, k.L, G0 + f * F - .1, G0 + f * F + .62, 0, wh, .22); return k; },
    blank() { const k = new Kit(), D = 24, W = 15, H = 15, L = poly([[W / 2, D / 2], [W / 2, -D / 2], [-W / 2, -D / 2], [-W / 2, D / 2]]); wall(k, L, 0, H, 9, wh, 0, H); wall(k, L, H, H + .16, 12, wh, .1); k.box(0, H + 1.6, 2, 6, 3.2, 8, roofc); k.H = H; k.D = D; k.W = W; return k; },
    wash() { const k = low(13, 20, 4, 5, { r: 0 }), H = k.H; panel(k, [-6.6, 10.15], [6.6, 10.15], 0, H + 1.5, 8, wh, 99, 99); panel(k, [6.62, 10.15], [6.62, 4], 0, H + 1.5, 8, wh, 99, 99); return k; },
    shops() { return low(12, 28, 2, 14, { r: 2.5, r2: 0 }); },
  };
  const nk = Object.keys(NB).map(n => [n, NB[n]()]), np = nk.map(() => []), nv = nk.map(() => []), S = [], Sv = [], R = [], Rv = []; let vi = 0, ri = 0;
  for (const [a, b] of PALM) for (const sd of [-1, 1]) for (let s = a + 24, bag = []; s < b - 24;) {
    if (!bag.length) bag = nk.map((_, i) => i).filter(i => nk[i][0] !== 'park' || rnd() < .6).sort(() => rnd() - .5); const t = bag.pop(), [name, k] = nk[t], D = k.D, z = s + D / 2, ov = [2400, 22180].find(o => Math.abs(z - o) < D / 2 + 15); if (ov) { s = ov + 15.5; bag.push(t); continue; } if (s + D > b - 8) break;
    const x = (sd < 0 ? -23.5 : 39.5) + sd * (k.W / 2 + rnd() * rnd() * 7), c = rnd(), fx = x - sd * k.W / 2; np[t].push([x, 0, z, -sd]); nv[t].push([rnd(), name === 'park' ? pick([0, 1, 4, 4]) : name === 'office' ? pick([0, 1, 7]) : pick([2, 3, 4, 5, 5, 2, 0, 6]), (c < .5 && name !== 'blank' ? pick([4, 5, 6, 1, 2, 5, 4, 7]) : 0) + .30 + rnd() * .22]);
    if (name !== 'park' && name !== 'flats' && name !== 'shops' && rnd() < .45) { S.push([fx - sd * 1.05, Math.min(k.H * .62, 11), s + .5 + rnd() * 5, 1]); Sv.push([vi++ % 8, 0, 0]); }
    if (k.H < 24 && rnd() < .36) { R.push([x, k.H + 3.3, s + 3, 1]); Rv.push([ri++ % 8, 0, 0]); }
    s += D + (rnd() < .4 ? 16 + rnd() * 26 : 3 + rnd() * 7); }
  nk.forEach(([, k], i) => np[i].length && add(k.row([], mat, np[i], nv[i], one, 25)));
  const spill = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SPILL, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...U, tC: { value: tC }, tC2: { value: tC2 }, tSign: { value: null } } });
  nk.forEach(([name, k], i) => { if (!np[i].length || !k.L || name === 'blank') return; const g = new Kit(), L = k.L; L.forEach(p => { for (const d of [.06, 3.4]) vert(g, p.x + p.nx * d, .24, p.z + p.nz * d, 0, 1, 0, p.u, d, 0, wh); }); for (let q = 0; q < L.length - 1; q++) if (L[q].nx > -.5 && L[q + 1].nx > -.5 && (L[q].nx > .1 || L[q].nz > .5)) g.i.push(q * 2, q * 2 + 1, q * 2 + 3, q * 2, q * 2 + 3, q * 2 + 2); add(g.row([new Kit().bar([0, -9, 0], [0, -9, .1], .01, wh)], spill, np[i], nv[i], { main: [190], refl: [0] }, 25)); });
  add(new Kit().box(0, 0, 0, 1.55, 6.2, .3, wh, 16).row([], mat, S, Sv, one)); add(new Kit().box(0, 0, 0, 1.7, 6.35, .2, [.05, .05, .055]).box(-1, 1.8, 0, 1, .1, .1, steel).box(1, 1.8, 0, 1, .1, .1, steel).box(-1, -1.8, 0, 1, .1, .1, steel).box(1, -1.8, 0, 1, .1, .1, steel).row([], props, S, null, one));
  add(new Kit().box(0, 0, 0, 10, 2.5, .2, wh, 17).row([], mat, R, Rv, one)); { const k = new Kit(); for (const x of [-4.4, -1.5, 1.5, 4.4]) k.box(x, -1.2, -.25, .14, 5, .14, steel).bar([x, .6, -.3], [x, -3.2, -2.2], .1, steel); for (const y of [-1.35, 1.35]) k.box(0, y, -.2, 10.2, .12, .12, steel); add(k.row([], props, R, null, one)); }

  // ---------- cranes over half-built floors ----------
  const crane = (H, lod) => { const k = new Kit(), y = [.46, .34, .09], e = .05, q = lod ? 6 : 3, w = .9; for (const a of [-w, w]) for (const b of [-w, w]) k.box(a, H / 2, b, .26, H, .26, y, e); for (let h = 0, i = 0; h < H - q; h += q, i++) for (const [a, b] of [[[-w, w], [w, w]], [[w, w], [w, -w]], [[w, -w], [-w, -w]], [[-w, -w], [-w, w]]]) { const c = i % 2 ? a : b, d = i % 2 ? b : a; k.bar([c[0], h, c[1]], [d[0], h + q, d[1]], .15, y, e); }
    k.box(0, H + 1, 0, 2.6, 2, 2.6, y, e).box(1.9, H + .8, 1.2, 1.5, 2.1, 1.6, [.5, .5, .5]); const J = 46, T = H + 9; k.box(0, H + 5, 0, .5, 9, .5, y, e); for (const z of [-.7, .7]) k.box(J / 2 - 7, H + 2.2, z, J + 14, .22, .22, y, e); k.box(J / 2, H + 3.7, 0, J, .22, .22, y, e); for (let x = 0, i = 0; x < J; x += q * .7, i++) for (const z of [-.7, .7]) k.bar([x, i % 2 ? H + 3.7 : H + 2.2, i % 2 ? 0 : z], [Math.min(J, x + q * .7), i % 2 ? H + 2.2 : H + 3.7, i % 2 ? z : 0], .12, y, e);
    if (!lod) for (let x = 4; x < J; x += 7) k.box(x, H + 2, 0, .35, .22, .35, [.9, .95, 1], 7); return k.bar([0, T, 0], [J * .66, H + 3.7, 0], .12, y, e).bar([0, T, 0], [-13, H + 2.3, 0], .12, y, e).box(-12.5, H + 1, 0, 3, 2.6, 1.7, [.36, .35, .33]).bar([J * .55, H + 2.2, 0], [J * .55, H - 17, 0], .09, [.1, .1, .1]).box(J * .55, H - 17.5, 0, .7, 1.1, .7, y, e).box(J, H + 4.1, 0, .4, .5, .4, [1, .06, .04], 6).box(0, T + .3, 0, .45, .5, .45, [1, .06, .04], 6).box(-14, H + 2.7, 0, .4, .5, .4, [1, .06, .04], 6); };
  const shell = n => { const k = new Kit(), c = [.7, .69, .66]; for (let f = 1; f <= n; f++) { k.box(0, f * 3.5, 0, 22, .32, 28, c); if (f < n || n < 3) for (const x of [-10, 0, 10]) for (const z of [-13, -4.4, 4.4, 13]) k.box(x, f * 3.5 + 1.75, z, .6, 3.5, .6, c); if (f % 3 === 1) k.box((f * 7) % 17 - 8, f * 3.5 - .3, 13.4 - (f * 5) % 9, 1.1, .12, .2, [.95, .97, 1], 27); } for (const x of [-10, 0, 10]) for (const z of [-13, -4.4, 4.4, 13]) k.box(x, 1.7, z, .6, 3.5, .6, c); return k.box(-4, n * 1.75 + 3, -2, 6, n * 3.5 + 6, 7, c); };
  const CH = 88; add(shell(17).inst(sites.map(q => [q[0], 0, q[1], q[0] < 0 ? 1 : -1]), mat, sites.map(() => [rnd(), 0, .2]))); const cp = sites.map(q => [q[0] + (q[0] < 0 ? 14 : -14), 0, q[1] - 8, q[0] < 0 ? 1 : -1]); add(crane(CH).row([crane(CH, 1)], props, cp, null, { main: [260], refl: [0] }));
  for (const [x, , s, f] of cp) for (const [a, h] of [[46, 4.2], [0, 9.5], [-14, 2.8]]) glow(x + a * f, CH + h, s, 2.4, .10, .05, -5);

  // ---------- the rest of the city on the horizon ----------
  const bp = [], bv = []; for (const [a, b] of PALM) for (const sd of [-1, 1]) for (let s = a + 20; s < b + 60; s += 6.5) { const f = rnd(), x = 150 + f * 300, h = 14 + rnd() * 22 + (rnd() < .4 ? rnd() * rnd() * (70 + 90 * f) : 0) + 34 * Math.max(0, Math.sin(s * .011 + sd)); if (s > b && a < 3000) continue; bp.push([8 + sd * x, 0, s + rnd() * 6, 1]); bv.push([14 + rnd() * 22, h, 14 + rnd() * 22]); if (h > 95 && rnd() < .6) glow(bp.at(-1)[0], h + 1, bp.at(-1)[2], 1.8, .07, .04, -5); }
  add(later(new Kit().add(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), wh).inst(bp, new THREE.ShaderMaterial({ defines: { BUILDING: 1 }, vertexShader: VERT, fragmentShader: FAR, side: THREE.DoubleSide, uniforms: { ...U, tC: { value: tC }, tC2: { value: tC2 }, tSign: { value: null } } }), bv), 3));
}

function signs(c) {                                          // top half: 8 upright signs (128x512), lower half: 8 long ones (512x128)
  const x = c.getContext('2d'), L = '"Saira Semi Condensed","Avenir Next Condensed","Arial Narrow",sans-serif', hue = ['#ff3d7a', '#28d6e6', '#ffa133', '#4d7dff', '#ff5a3c', '#7dffc8', '#c06bff', '#fff0d0']; x.fillStyle = '#050507'; x.fillRect(0, 0, 1024, 1024); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  const tube = (t, X, Y, f, col, mw) => { x.font = f; for (const [w, k, bl, al] of [[10, col, 26, .35], [6, col, 10, .85], [2.2, '#fff', 3, .95]]) { x.strokeStyle = k; x.lineWidth = w; x.shadowColor = col; x.shadowBlur = bl; x.globalAlpha = al; x.strokeText(t, X, Y, mw); } x.globalAlpha = 1; x.shadowBlur = 0; };
  ['CORAL', 'NIRMAL', 'SOLANA', 'TIDE', 'HOTEL', 'MIRAVEL', 'LUMEN', 'BAR'].forEach((t, i) => { const X = i * 128, n = t.length, h = 440 / n, col = hue[i]; if (i % 3 === 1) { x.fillStyle = col; x.globalAlpha = .20; x.fillRect(X + 6, 6, 116, 500); x.globalAlpha = 1; } x.strokeStyle = col; x.lineWidth = 4; x.shadowColor = col; x.shadowBlur = 14; x.strokeRect(X + 12, 14, 104, 484); x.shadowBlur = 0; [...t].forEach((ch, k) => tube(ch, X + 64, 38 + h * (k + .5), `700 ${Math.min(92, h * .95)}px ${L}`, col, 84)); });
  ['THE CORAL', 'HOTEL NIRMAL', 'SOLANA', 'TIDE CLUB', 'MIRAVEL', 'LUMEN PIER', 'CASA NIRVA', 'PALM BAY'].forEach((t, i) => { const X = i % 2 * 512, Y = 512 + (i >> 1) * 128, col = hue[(i * 3 + 7) % 8]; x.save(); x.beginPath(); x.rect(X, Y, 512, 128); x.clip(); if (i % 3 === 0) { x.fillStyle = '#fff4e2'; x.shadowColor = '#ffcf8a'; x.shadowBlur = 16; x.font = `700 88px ${L}`; x.fillText(t, X + 256, Y + 68, 470); x.shadowBlur = 0; } else tube(t, X + 256, Y + 68, `700 88px ${L}`, col, 460); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
