// Lighthouse Coast: colours of the air, sky and ground (GLSL). Plain data, no imports: shaders.js reads it.
export default {
  key: 'coast', name: 'Lighthouse Coast', a: 51300, b: 55200,
  lamp: [1, .66, .28], edge: 0, led: 0,           // the sodium lamps on the median: the only warm light out here
  amb: [.0058, .0084, .0150], moon: [.020, .029, .050],     // hard moonlight between the clouds
  fog: [.0062, .0100, .0185], fogD: .00062, env: [.014, .022, .046],   // spray in the air
  hz: [.0150, .0225, .0390], top: [.0014, .0026, .0066], stars: .8, disc: 1, tun: .9,
  // torn storm clouds driving in from the sea, silver round the moon, now and then lightning far out
  sky: `vec3 sky_coast(vec3 d, vec3 c, float sl){ if(d.y<=.0) return vec3(.0062,.0100,.0185)*.9;
    vec2 q=d.xz/(d.y+.13)*.92+vec2(uTime*.016,-uTime*.010); q.x+=vn(q*.8)*.9; float n=vn(q*1.15)*.55+vn(q*2.9+5.)*.29+vn(q*7.1+11.)*.16, k=smoothstep(.40,.70,n), m=max(dot(d,normalize(vec3(-.30,.30,-1.))),0.), far=exp(-d.y*7.);
    float rim=smoothstep(.40,.52,n)*smoothstep(.74,.55,n), g=pow(m,26.); vec3 cl=vec3(.0040,.0058,.0105)*(.6+.9*n)+vec3(.0120,.0170,.0280)*far+vec3(.150,.180,.235)*g*(.18+rim*1.5)+vec3(.018,.024,.038)*rim*(.25+pow(m,4.));
    float t=uTime/7.3, i=floor(t), f=fract(t)*7.3, az=(h11(i*3.7)-.72)*1.9; float fl=(exp(-f*9.)+.7*exp(-abs(f-.22)*22.))*step(.35,h11(i+4.)); cl+=vec3(.30,.36,.62)*fl*exp(-pow((d.x/max(-d.z,.2)-az)*3.4,2.))*exp(-d.y*8.)*(.25+n*1.1)*step(d.z,0.);
    return mix(c+vec3(.030,.038,.052)*g,cl,k*(.93-.75*smoothstep(.9975,.9992,m))); }`,
  // left of the rail the ground is open (cliff, rocks and sea are meshes in land_coast.js); right of it wet gravel and grass. The light of the lighthouse wipes over all of it.
  ground: `vec2 beamAt(vec2 w){ float dl=${51300 + 2600}.-uS; vec2 v=w-vec2(-62.+bend(dl),-dl); float th=uTime*.62, c=cos(th), z=sin(th), al=abs(v.x*c+v.y*z), cr=abs(v.x*z-v.y*c), r=5.+al*.045; return vec2(exp(-cr*cr/(r*r))/(1.+al*.006), al); }
  void ground_coast(inout vec3 alb, inout float wet, vec2 p, float grd, float dist){ if(p.x<-8.9) discard; float d=p.y+51300.-uS;
    if(grd>.5&&p.x>24.2) alb=mix(vec3(.050,.048,.045),vec3(.018,.024,.011),smoothstep(.45,.6,vn(p*.35))*step(abs(p.y-655.),900.)*(1.-smoothstep(60.,48.,abs(p.y-655.))))*(.5+.8*vn(p*4.)); 
    float b=abs(p.y-2600.)<900.?beamAt(vec2(p.x+bend(d),-d)).x:0.; alb*=1.+vec3(9.,9.5,10.)*b; }`,
};
