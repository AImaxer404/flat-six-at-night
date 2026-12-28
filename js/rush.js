// How fast it feels from outside the car: the lens opens and the camera drops and closes in as speed builds, it is left behind when the
// car pulls and catches up under braking, specks of dust and mist rush past, and the headlights pick out the reflectors on the barriers.
import * as THREE from 'three';
import { additive } from './world.js';
import { U, COMMON } from './shaders.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// 0 standing, .45 at 120 km/h, .72 at 200, 1 at 340: most of it arrives at the speeds you really drive in traffic
export const rush = v => clamp(.74 * (1 - Math.exp(-Math.pow(v / 42, 1.6))) + .26 * clamp(v / 95, 0, 1.1), 0, 1.03);
const WIDE = 112 * Math.PI / 360;                                   // never wider than this from side to side, or the edges bend too much
// on a wide phone the whole range shrinks to fit, so the view keeps opening all the way to top speed
export const lens = (f, aspect, from, more) => { const m = Math.atan(Math.tan(WIDE) / aspect) * 360 / Math.PI; return f > from && m < from + more ? from + (f - from) * Math.max(0, m - from) / more : f; };

export function createRush(scene, calm) {
  const st = { r: 0, pull: 0, kick: 0, hit: 0, v: 0, gear: 1 }, N = 190, p = new Float32Array(N * 12), e = new Float32Array(N * 12), ix = [];
  for (let i = 0; i < N; i++) {
    const x = (Math.random() < .5 ? -1 : 1) * (1.5 + Math.random() * 6.5), y = .06 + Math.pow(Math.random(), 1.8) * 1.9, z = Math.random(), k = .35 + Math.random() * .65;
    for (let j = 0; j < 4; j++) { p.set([x, y, z], (i * 4 + j) * 3); e.set([j & 1, j & 2 ? 1 : -1, k], (i * 4 + j) * 3); } const o = i * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 3)); g.setIndex(ix);
  const u = { uGo: { value: 0 }, uLen: { value: 0 }, uAmt: { value: 0 }, uTint: { value: new THREE.Color(1, .9, .75) } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, ...additive, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 e; uniform float uGo,uLen,uAmt; varying vec3 q;
      void main(){ float z=mod(position.z*64.+uGo*(.9+e.z*.2),64.)-56.; vec4 a=viewMatrix*vec4(position.xy,z-uLen*(.5+e.z*.5)*e.x,1.), b=viewMatrix*vec4(position.xy,z-uLen*(.5+e.z*.5)*(1.-e.x),1.);
        float near=smoothstep(-.8,-4.5,a.z)*smoothstep(-.8,-4.5,b.z); vec4 A=projectionMatrix*a,B=projectionMatrix*b; vec2 d=A.xy/max(A.w,.1)-B.xy/max(B.w,.1); d*=e.x>.5?1.:-1.; d=normalize(d+vec2(1e-5)); 
        q=vec3(e.x,e.y,uAmt*e.z*near*smoothstep(-56.,-34.,z)); gl_Position=A; gl_Position.xy+=vec2(-d.y,d.x)*e.y*(.0009*A.w+min(.0028,.0016*A.w)); if(near<.01) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `precision highp float; varying vec3 q; uniform vec3 uTint; void main(){ float w=1.-q.y*q.y; gl_FragColor=vec4(uTint*w*w*q.x*(1.-q.x)*4.*q.z,0.); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.visible = false; scene.add(mesh); let go = 0;
  // reflectors: amber on the barriers every 6 m, white studs in the gaps of the lane lines every 20 m. They stay put on the road, so they flick past at true speed
  const rp = [], re = [], ri = []; const row = (x, y, gap, off, n, red) => { for (let i = 0; i < n; i++) { const o = rp.length / 3; for (let j = 0; j < 4; j++) { rp.push(x, y, i - 1); re.push(gap, off, red, j); } ri.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } };
  for (const sd of [-1, 1]) { row(sd * 7.32, .74, 6, 3, 26, 1); row(sd * 1.8, .035, 20, 14, 8, 0); row(sd * 5.72, .035, 10, 5, 16, 0); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.Float32BufferAttribute(re, 4)); rg.setIndex(ri);
  const ru = { ...U, uLen: { value: 0 }, uAmt: { value: 0 } };
  const eyes = new THREE.Mesh(rg, new THREE.ShaderMaterial({ uniforms: ru, ...additive, side: THREE.DoubleSide,
    vertexShader: `${COMMON} attribute vec4 e; uniform float uLen,uAmt; varying vec3 q; varying float k;
      vec4 at(float d){ return viewMatrix*vec4(position.x+bend(d),position.y,-d,1.); }
      void main(){ float d=(position.z+1.)*e.x-mod(uS-e.y,e.x)-4., t=inT(uS+d), f=step(1.5,e.w), sd=mod(e.w,2.)*2.-1.; if(t>.5&&abs(position.x)>7.) d=-99.;
        vec4 a=at(d-uLen*.5), b=at(d+uLen*.5); float near=smoothstep(-.7,-2.5,a.z); vec4 A=projectionMatrix*a,B=projectionMatrix*b; vec2 dr=normalize(A.xy/max(A.w,.1)-B.xy/max(B.w,.1)+vec2(1e-5,2e-5)); vec4 P=f>.5?A:B; float D=max(d,1.);
        q=vec3(f*2.-1.,sd,1.); k=uAmt*near*smoothstep(-3.,8.,d)*smoothstep(150.,70.,d)*(e.z>.5?1.:.75);
        float w=.0016*P.w+(e.z>.5?.030:.020); P.xy+=(vec2(-dr.y*projectionMatrix[0][0]/projectionMatrix[1][1],dr.x)*sd+dr*(f*2.-1.)*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.))*w; q.z=e.z; gl_Position=P; if(near<.01||d<-3.) gl_Position=vec4(2.,2.,2.,1.); }`,
    fragmentShader: `precision highp float; varying vec3 q; varying float k; void main(){ float w=(1.-q.y*q.y)*(1.-q.x*q.x*q.x*q.x); gl_FragColor=vec4(mix(vec3(1.,.93,.8),vec3(1.,.42,.07),q.z)*w*w*k,0.); }` }));
  eyes.frustumCulled = false; eyes.renderOrder = 8; eyes.visible = false; scene.add(eyes);
  return {
    st,
    step(dt, G, on) {                                               // call once a frame, before the camera moves
      const acc = clamp((G.v - st.v) / Math.max(dt, .004), -30, 14); st.v = G.v; st.r = damp(st.r, rush(G.v), 5, dt);
      const m = G.mode === 'play' ? 1 : .4;
      st.pull = damp(st.pull, clamp(acc * (acc > 0 ? .085 : .045), -.75, .8) * m, acc > 0 ? 3.2 : 5, dt);
      if (G.gear > st.gear && G.thr > .5) st.hit = 1; st.gear = G.gear; st.hit = damp(st.hit, 0, 7, dt); st.kick = damp(st.kick, st.hit, 20, dt);
      go = (go + G.v * dt) % 3200; u.uGo.value = go; u.uLen.value = .1 + G.v * .02; u.uAmt.value = clamp((G.v - 24) / 60, 0, 1) * (calm() ? .1 : .34) * (G.lights === false ? .6 : 1); mesh.visible = on && u.uAmt.value > .01;
      ru.uLen.value = .06 + G.v * .017; ru.uAmt.value = (G.lights ? 2.6 : .5) / (1 + G.v * .004); eyes.visible = on;
    },
  };
}
