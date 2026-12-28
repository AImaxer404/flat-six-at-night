// Festival Mile: colours of the air, sky and ground (GLSL). Plain data, no imports: shaders.js reads it.
export default {
  key: 'fest', name: 'Festival Mile', a: 47400, b: 51300,
  lamp: [1, .58, .24], edge: 1, led: 0,           // the lanterns on the arms of the street posts
  amb: [.021, .0135, .0095], moon: [.007, .008, .014],     // thousands of small bulbs fill the street with a low warm light
  fog: [.019, .0115, .0115], fogD: .0007, env: [.060, .032, .020],   // smoke of the food stalls and the fireworks
  hz: [.046, .0215, .0205], top: [.0020, .0016, .0044], stars: .35, disc: .7, tun: .42,
  // smoke drifting low over the roofs, lit from below by the street
  sky: `vec3 sky_fest(vec3 d, vec3 c, float sl){ float y=max(d.y,0.); if(y>.62) return c; vec2 q=vec2(d.x/(abs(d.z)+.2)*2.6+uTime*.008,y*7.); float n=vn(q)*.6+vn(q*2.7+3.)*.4;
    return c+(vec3(.050,.021,.014)*exp(-y*7.)+vec3(.012,.004,.013)*exp(-y*3.))*n*step(0.,d.y); }`,
  // worn stone slabs with the light of the stalls on them; under the arches the tarmac takes their colour
  ground: `vec3 festHue(float k){ k=mod(k,3.); return k<.5?vec3(1.,.62,.22):(k<1.5?vec3(1.,.12,.50):vec3(.08,.86,.74)); }
  void ground_fest(inout vec3 alb, inout float wet, vec2 p, float grd, float dist){
    float sl=p.y, ls=p.x<8.?-11.9:28.7, pal=smoothstep(1960.,1990.,sl)*smoothstep(2610.,2580.,sl)*step(p.x,0.);
    if(grd>.5){ vec2 g=p*vec2(1.1,.8), f=abs(fract(g)-.5); float j=smoothstep(.5,.46,max(f.x,f.y)), e=exp(-abs(p.x-ls)*.42);
      alb=vec3(.115,.098,.082)*(.55+.6*h21(floor(g)))*mix(1.,.5+.5*j,smoothstep(70.,15.,dist))*(.6+.7*vn(p*.9)); alb*=1.+(4.5*e*(.55+.9*vn(vec2(sl*.45,2.))))*(1.-pal)*vec3(1.,.72,.45);
      alb*=mix(1.,.30,smoothstep(16.,24.,abs(p.x-8.))*(1.-pal)); alb+=vec3(.55,.30,.10)*pal*smoothstep(-16.,-40.,p.x)*(.35+.65*smoothstep(260.,40.,abs(sl-2300.)))*(.5+.8*vn(p*.21)); wet=1.; }
    else { float t=smoothstep(1300.,1330.,sl)*smoothstep(1910.,1880.,sl); alb*=1.+.9*t*vec3(1.,.70,.38);                    // the tunnel of light, the coloured arches, the gallery
      if(sl>680.&&sl<1270.){ float k=(sl-700.)/70., r=(fract(k+.5)-.5)*70.; alb*=1.+festHue(floor(k+.5))*3.2*exp(-r*r*.020); }
      if(sl>3060.&&sl<3700.){ float k=(sl-3080.)/208.; alb*=1.+1.9*mix(festHue(floor(k)),festHue(floor(k)+1.),smoothstep(.86,1.,fract(k))); } } }`,
};
