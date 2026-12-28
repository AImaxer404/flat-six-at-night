// Red Canyon: colours of the air, sky and ground (GLSL). Plain data, no imports: shaders.js reads it.
export default {
  key: 'canyon', name: 'Red Canyon', a: 38700, b: 43200,
  lamp: null, edge: 0, led: 0,           // street lights every 48 m: colour (null = none), edge 1 = on the outer edges (x -6.7 and 23.3) instead of the median, led 1 = white heads
  amb: [.010, .011, .017], moon: [.050, .064, .098],     // light from everywhere, light from the moon side (up, left, ahead)
  fog: [.0075, .0070, .0105], fogD: .00034, env: [.040, .034, .050],   // colour things fade to, how fast, and what glossy paint reflects near the horizon
  hz: [.020, .0165, .0225], top: [.0014, .0019, .0045], stars: 1.5, disc: .75, tun: .62,   // sky at the horizon and overhead, star and moon strength, grade (0 = warm olive, 1 = clean cool)
  // d = direction (y up, -z ahead), c = sky so far, with stars and moon; sl = metres since the area began
  // The Milky Way climbs out of the desert ahead and leans to the right: a soft band, a warm core low down, torn dark dust lanes, and thousands of extra stars in it
  sky: `vec3 sky_canyon(vec3 d, vec3 c, float sl){ if(d.y<0.) return vec3(.0065,.0050,.0060);
    vec3 n=vec3(.885,-.440,.150); float h=dot(d,n)+.012, w=h/.27; if(abs(w)<2.2){
      float t=atan(d.y,dot(d,vec3(.14,0.,-.99))); vec2 q=vec2(h,t)*9.; q+=(vn(q*.9+2.)-.5)*.9; float a=vn(q*vec2(1.2,.7)+3.)*.50+vn(q*2.6+7.)*.30+vn(q*6.5)*.20, r=vn(q*vec2(1.5,.8)+vec2(21.+a,4.))*.60+vn(q*3.6+a*2.+9.)*.40;
      float core=exp(-w*w*3.2), g=exp(-w*w)*.40+core*.95, rift=smoothstep(.42,.68,r+.26*exp(-pow((h+.015+(a-.5)*.09)/.040,2.))-.09)*exp(-w*w*2.2); g*=.25+1.5*a; g*=1.-.74*rift;
      vec3 k=mix(vec3(.022,.026,.050),mix(vec3(.082,.056,.052),vec3(.046,.043,.066),smoothstep(.1,.8,d.y)),core); c+=k*g*smoothstep(-.02,.16,d.y);
      vec2 p=d.xz/(d.y+.55)*230., f=fract(p)-.5; float s=h21(floor(p)); c+=vec3(.95,.92,1.)*step(1.-.10*g,s)*smoothstep(.34,.05,length(f))*(.06+.34*fract(s*913.))*smoothstep(.02,.12,d.y)*(1.-.7*rift); }
    return c; }`,
  // p = (x, metres since the area began); grd = 1 beside the road, 0 on it; alb = surface colour, wet = how much the road mirrors
  // Sand blown in from both edges and along the median. There are no lamps, so the pools of the floodlights, the motel and the petrol station are painted in as brighter road.
  ground: `void ground_canyon(inout vec3 alb, inout float wet, vec2 p, float grd, float dist){
    float e=p.x<8.75?min(p.x+7.4,7.4-p.x):min(p.x-10.2,24.-p.x), n=vn(vec2(p.x*.35,p.y*.045))*.6+vn(vec2(p.x*1.3,p.y*.31))*.4, rip=.82+.18*sin(p.y*5.+p.x*2.4+n*14.)*smoothstep(50.,10.,dist);
    float sd=max(grd,smoothstep(.10,.46,n-.22-e*.17)); alb=mix(alb*1.15,vec3(.34,.19,.105)*(.55+.6*n)*rip,sd*.92); wet*=1.-sd;
    float x=abs(p.x-8.3), z=p.y; vec3 L=vec3(0.);
    float fl=smoothstep(10.,60.,z)*smoothstep(800.,740.,z)+smoothstep(3120.,3200.,z)*smoothstep(3960.,3880.,z); if(fl>.01){ float q=(fract(z/36.)-.5)*36.; L+=vec3(3.4,1.15,.32)*fl*exp(-q*q*.006)*exp(-(17.-x)*.16); }
    float m=(z-1130.)/42.; if(abs(m)<3.) L+=vec3(3.6,.75,1.5)*exp(-m*m)*exp(-(p.x+8.)*.085); m=(z-1880.)/26.; if(abs(m)<3.) L+=vec3(5.2,4.6,3.3)*exp(-m*m)*exp(-(p.x+8.)*.10);
    alb*=1.+L; }`,
};
