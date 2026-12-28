// Snow Pass: colours of the air, sky and ground (GLSL). Plain data, no imports: shaders.js reads it.
export default {
  key: 'snow', name: 'Snow Pass', a: 29100, b: 33600,
  lamp: [.62, .80, 1], edge: 0, led: 1,           // street lights every 48 m: colour (null = none), edge 1 = on the outer edges (x -6.7 and 23.3) instead of the median, led 1 = white heads
  amb: [.011, .016, .028], moon: [.030, .044, .076],     // light from everywhere, light from the moon side (up, left, ahead)
  fog: [.0085, .0135, .0265], fogD: -.0009, env: [.012, .022, .038],   // colour things fade to, how fast (less than 0: clearer air than elsewhere), and what glossy paint reflects near the horizon
  hz: [.0130, .0215, .0420], top: [.0012, .0024, .0072], stars: 1.6, disc: 1, tun: 1,   // sky at the horizon and overhead, star and moon strength, grade (0 = warm olive, 1 = clean cool)
  // d = direction (y up, -z ahead), c = sky so far, with stars and moon; sl = metres since the area began
  sky: `float rdg(float x,float y){ return 1.-abs(2.*vn(vec2(x,y))-1.); }
vec3 sky_snow(vec3 d, vec3 c, float sl){
  if(d.y<-.02) return c; float a=atan(d.x,-d.z), t=uTime;
  if(d.y>.02){ vec3 g=vec3(0.);                                              // northern lights: two folded curtains, green at the hem, violet above
    for(int i=0;i<2;i++){ float f=float(i), w=a*(1.5+.6*f)+f*4.3+t*.010; w+=.20*(vn(vec2(w*2.6,t*.05+f*7.))-.5);
      float e=d.y-(.105+.085*f+.050*sin(w*2.7+t*.05)+.085*vn(vec2(w*2.1,t*.03+f*9.))); if(e<-.02) continue;
      float u=w+e*.10, ray=.42+.95*vn(vec2(u*11.+2.*vn(vec2(w*4.,t*.13)),t*.12+f))*(.55+.6*vn(vec2(u*43.,t*.30+5.)));     // soft rays, brighter where the curtain folds
      g+=mix(vec3(.07,.95,.42),vec3(.40,.13,.80),smoothstep(.02,.19,e))*smoothstep(-.016,.022,e)*exp(-e*(12.-3.*f))*ray*smoothstep(.30,.72,vn(vec2(w*1.7+3.1,t*.018+f*3.)))*(.21-.05*f); }
    c+=g; }
  float r=a*3.1+sl*.00012, k=rdg(r,3.), h=.030+.085*k*k+.030*rdg(r*2.9,8.)+.011*rdg(r*8.7,5.)+.004*rdg(r*31.,2.);      // a white range on the horizon
  if(d.y<h){ float q=h-d.y, l=vn(vec2(r*13.+q*38.,q*52.))*.6+vn(vec2(r*41.-q*70.,q*110.))*.4; vec3 m=mix(vec3(.0085,.0150,.0330),vec3(.0520,.0700,.1080),smoothstep(.42,.62,l+.10*sin(r*9.)))*mix(1.,.45,smoothstep(.0,.09,q)); c=mix(m,vec3(.0110,.0180,.0360),smoothstep(.055,.0,d.y)*.8); }
  return c; }`,
  // p = (x, metres since the area began); grd = 1 beside the road, 0 on it; alb = surface colour, wet = how much the road mirrors
  ground: `void ground_snow(inout vec3 alb, inout float wet, vec2 p, float grd, float dist){
  float x=p.x; if(grd>.5){ alb=vec3(.60,.66,.76)*(.62+.5*vn(p*vec2(1.6,.8))); return; }
  float ed=abs(x)<8.?abs(x)/7.4:abs(x-17.1)/6.7, n=vn(vec2(x*1.2,p.y*.09))*.6+vn(vec2(x*4.6,p.y*.8))*.4, end=smoothstep(4500.,4150.,p.y);
  float k=smoothstep(.70,1.02,ed+(n-.5)*.52)*.9, lx=abs(fract((x+5.4)/3.6)-.5);                                        // thick at the edges
  k=max(k,smoothstep(.56,.86,n)*smoothstep(.34,.50,lx)*.34);   // a little left between the wheel tracks
  float w=vn(vec2(x*.50-uTime*1.5+p.y*.045,p.y*.030+x*.16)); k=max(k,smoothstep(.60,.86,w)*vn(vec2(x*2.2-uTime*5.,p.y*.55))*.34);   // powder snaking across in the wind
  k*=end; alb=mix(alb*.86,vec3(.60,.66,.76),k); wet*=1.-.8*k; }`,
};
