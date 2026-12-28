// Torii Forest: colours of the air, sky and ground (GLSL). Plain data, no imports: shaders.js reads it.
export default {
  key: 'shrine', name: 'Torii Forest', a: 33600, b: 37500,
  lamp: [1.35, .70, .27], edge: 1, led: 0,           // street lights every 48 m: colour (null = none), edge 1 = on the outer edges (x -6.7 and 23.3) instead of the median, led 1 = white heads
  amb: [.0075, .0072, .0095], moon: [.008, .012, .022],     // light from everywhere, light from the moon side (up, left, ahead)
  fog: [.0105, .0085, .0088], fogD: .0004, env: [.046, .026, .017],   // colour things fade to, how fast, and what glossy paint reflects near the horizon
  hz: [.0125, .0125, .0200], top: [.0010, .0016, .0040], stars: 1, disc: 1, tun: .45,   // sky at the horizon and overhead, star and moon strength, grade (0 = warm olive, 1 = clean cool)
  // d = direction (y up, -z ahead), c = sky so far, with stars and moon; sl = metres since the area began
  sky: `vec3 sky_shrine(vec3 d, vec3 c, float sl){
  if(d.y<0.) return c; float a=atan(d.x,-d.z)*4.+sl*.0002, h=.035+.050*vn(vec2(a,2.))+.022*vn(vec2(a*3.7,5.))+.010*vn(vec2(a*31.,7.));                            // wooded hills far off, a thin veil of cloud round the moon
  vec2 q=d.xz/(d.y+.20)*1.3+vec2(uTime*.006,0.); float n=vn(q*1.4)*.6+vn(q*3.9+4.)*.4; vec3 m=normalize(vec3(-.30,.30,-1.)); c+=vec3(.052,.050,.046)*exp(-length(d-m)*5.5)*smoothstep(.35,.80,n);
  return mix(c,vec3(.0042,.0052,.0080)+vec3(.007)*smoothstep(.05,.0,d.y),smoothstep(h+.003,h-.003,d.y)); }`,
  // p = (x, metres since the area began); grd = 1 beside the road, 0 on it; alb = surface colour, wet = how much the road mirrors
  ground: `void ground_shrine(inout vec3 alb, inout float wet, vec2 p, float grd, float dist){
  float x=p.x, n=vn(p*vec2(1.7,.9)), sn=smoothstep(260.,0.,p.y); if(grd>.5){ alb=mix(vec3(.034,.046,.014)*(.4+1.1*n),vec3(.55,.60,.70),sn*smoothstep(.30,.60,n)); return; }
  float ed=abs(x)<8.?abs(x)/7.4:abs(x-17.1)/6.7; wet*=1.18; alb*=.9;                                                    // damp road; fallen leaves along the edges, the last snow at the start
  vec2 c=vec2(x,p.y)*vec2(9.,7.), f=fract(c)-.5; float h=h21(floor(c)), lf=step(1.-.42*smoothstep(.62,1.05,ed),h)*step(abs(f.x*cos(h*40.)+f.y*sin(h*40.)),.16)*step(length(f),.42); lf=mix(lf,.10*smoothstep(.62,1.05,ed),smoothstep(16.,50.,dist));
  alb=mix(alb,mix(vec3(.24,.15,.030),vec3(.30,.055,.020),step(.5,fract(h*17.))),lf*.85); float k=sn*smoothstep(.74,1.04,ed+(n-.5)*.5)*.8; alb=mix(alb,vec3(.55,.60,.70),k); wet*=1.-.8*k; }`,
};
