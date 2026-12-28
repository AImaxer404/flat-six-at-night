// Airport: colours of the air, sky and ground (GLSL). Plain data, no imports: shaders.js reads it.
export default {
  key: 'airport', name: 'Airport', a: 43200, b: 47400,
  lamp: [1.9, 2.08, 2.25], edge: 0, led: 1,           // street lights every 48 m: colour (null = none), edge 1 = on the outer edges (x -6.7 and 23.3) instead of the median, led 1 = white heads
  amb: [.0150, .0180, .0270], moon: [.022, .030, .048],     // light from everywhere, light from the moon side (up, left, ahead)
  fog: [.0150, .0175, .0270], fogD: .00060, env: [.040, .050, .078],   // colour things fade to, how fast, and what glossy paint reflects near the horizon
  hz: [.030, .034, .052], top: [.0016, .0030, .0086], stars: .5, disc: .8, tun: .82,   // sky at the horizon and overhead, star and moon strength, grade (0 = warm olive, 1 = clean cool)
  // d = direction (y up, -z ahead), c = sky so far, with stars and moon; sl = metres since the area began
  // The airfield's light glows on the haze along the horizon and on thin streaks of cloud
  sky: `vec3 sky_airport(vec3 d, vec3 c, float sl){ if(d.y<0.) return vec3(.0150,.0175,.0270); float az=.55+.45*dot(normalize(d.xz+vec2(1e-4)),normalize(vec2(-.45,-1.))); vec3 g=mix(vec3(.105,.070,.042),vec3(.040,.056,.092),.45+.55*d.x);
    c+=g*az*exp(-d.y*13.); if(d.y>.015){ vec2 q=d.xz/(d.y+.12)*vec2(.55,1.5)+vec2(uTime*.006,2.); q.y+=vn(q*.8)*.9; float n=vn(q*1.3)*.55+vn(q*3.1+5.)*.30+vn(q*7.3+9.)*.15; c=mix(c,vec3(.007,.011,.022)+g*az*(.30+.5*n)*exp(-d.y*3.4),smoothstep(.46,.80,n)*.62*smoothstep(.015,.12,d.y)); } return c; }`,
  // The landing path (u = metres still to go to the touchdown point 1250 m into the area), the light of the apron masts, then the ground itself:
  // p = (x, metres since the area began); grd = 1 beside the road, 0 on it; alb = surface colour, wet = how much the road mirrors
  ground: `vec3 path_airport(float u){ return vec3(-95.+.42*(sqrt(u*u+22500.)-150.)*step(0.,u),max(u,0.)*.055*smoothstep(0.,90.,u),1250.+u); }
  float roll_airport(float k){ return 1700.-mod(uTime*72.+k*900.,2700.); }
  float zone_airport(vec3 P){ float z=P.z; return P.x<8.?smoothstep(1800.,1880.,z)*smoothstep(3580.,3500.,z):smoothstep(150.,230.,z)*smoothstep(1190.,1120.,z)+smoothstep(2210.,2290.,z)*smoothstep(3630.,3560.,z); }
  vec3 apron_airport(vec3 P, vec3 N){ float w=zone_airport(P); if(w<.01) return vec3(0.); vec3 c=vec3(0.); float b=floor(P.z/90.), f=fract(P.z/90.);
    for(int i=0;i<2;i++){ vec3 L=vec3(P.x<8.?-19.5:36.5,23.,(b+(i==0?.5:(f>.5?1.5:-.5)))*90.)-P; float d=dot(L,L); c+=vec3(1.,.95,.86)*(max(dot(N,L*inversesqrt(d)),0.)*.88+.12)/(d+260.); }
    return (c*820.+vec3(.075,.074,.070)*(.6-.4*N.y))*w; }
  void ground_airport(inout vec3 alb, inout float wet, vec2 p, float grd, float dist){
    float x=p.x, z=p.y, aa=max(fwidth(x),.02), az=max(fwidth(z),.02); vec3 L=vec3(0.);
    if(grd>.5&&(x<-8.6||x>25.2)){
      float n=vn(p*.12)*.6+vn(p*.9)*.4; vec3 g=mix(vec3(.050,.074,.026),vec3(.105,.115,.050),n)*(.8+.35*step(.5,fract(z/16.)))*(.75+.5*vn(p*4.)*smoothstep(70.,20.,dist));
      float rw=step(100.,z)*step(z,1412.), r=smoothstep(23.6+aa,23.6-aa,abs(x+95.))*rw, tw=smoothstep(10.+aa,10.-aa,abs(x+35.))*step(60.,z)*step(z,1130.), cx=smoothstep(9.+az,9.-az,abs(mod(z,340.)-170.))*step(-73.,x)*step(x,-44.)*step(z,1100.)*step(100.,z);
      float ap=x<0.?smoothstep(-23.+aa,-23.-aa,x)*step(1850.,z)*step(z,3540.):smoothstep(40.-aa,40.+aa,x)*(step(190.,z)*step(z,1150.)+step(2250.,z)*step(z,3600.));
      vec3 tar=vec3(.050,.052,.056)*(.75+.5*n); vec2 sl=abs(fract(p/7.5)-.5); vec3 slab=vec3(.23,.225,.21)*(.62+.35*h21(floor(p/7.5))+.35*n)*(1.-.45*smoothstep(.485,.497,max(sl.x,sl.y))*smoothstep(160.,40.,dist)); slab*=1.-.5*smoothstep(.66,.86,vn(p*vec2(.16,.10)+9.));
      g=mix(g,tar,max(tw,cx)); g=mix(g,vec3(.62,.42,.05),max(smoothstep(.16+aa,.16,abs(x+35.))*tw,smoothstep(.16+aa,.16,abs(abs(x+35.)-9.2))*tw));
      if(r>0.){ float q=x+95., m=smoothstep(.45+aa,.45,abs(abs(q)-22.))+smoothstep(.45+aa,.45,abs(q))*step(mod(z,50.),30.)+step(1376.,z)*step(z,1406.)*step(.5,fract(q/3.6))*step(abs(q),20.)+step(1090.,z)*step(z,1135.)*step(abs(abs(q)-9.),3.); g=mix(g,mix(tar*.8*(1.-.45*exp(-q*q*.02)),vec3(.55),clamp(m,0.,1.)*.8),r); }
      g=mix(g,slab,ap); if(ap>.5){ float gz=mod(z-1920.,46.)-23.; g=mix(g,vec3(.62,.42,.05),smoothstep(.12+az,.12,abs(abs(gz)-23.))*step(x,-34.)*step(-84.,x)); g=mix(g,vec3(.62,.42,.05),smoothstep(.14+aa,.14,abs(x+(x<0.?30.:-46.)))); }
      if(z<1140.&&dist<420.&&x<0.){ float q=(fract((z-70.)/15.+.5)-.5)*15.; vec2 a=vec2(abs(x+35.)-10.4,q); L+=vec3(3.,16.,90.)*exp(-dot(a,a)*.22)*step(60.,z)+vec3(3.,34.,8.)*tw*exp(-(x+35.)*(x+35.)*.5-q*q*.30); }      // the coloured lamps shine on the ground around them
      if(z<1430.&&x<-60.){ float q=(fract((z-110.)/30.+.5)-.5)*30., e=abs(x+95.)-23.; L+=vec3(60.,46.,26.)*exp(-(e*e+q*q)*.07)+vec3(26.,20.,12.)*r*exp(-(x+95.)*(x+95.)*.05); }
      alb=g; if(x<-13.||x>30.) L+=apron_airport(vec3(x,0.,z),vec3(0.,1.,0.))*smoothstep(13.,22.,abs(x-8.3)-4.)/vec3(.038,.047,.073); }
    if(abs(z-1240.)<22.&&x>-9.5&&x<26.) L+=vec3(9.,8.,6.)*smoothstep(22.,14.,abs(z-1240.));                      // lamps under the taxiway bridge
    if(z>1500.&&z<1760.) for(int i=0;i<3;i++){ float u=roll_airport(float(i)); if(u>260.&&u<620.){ vec3 q=path_airport(u-75.); vec2 e=(p-q.xz)/vec2(26.,40.); L+=vec3(26.,24.,19.)*exp(-dot(e,e)); } }   // an airliner's landing lights sweep over the road
    alb*=1.+L; }`,
};
