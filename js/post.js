// HDR scene -> per-pixel motion blur -> bloom -> film grade
import * as THREE from 'three';
const VS = `varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 v;\n' + fs, uniforms: u, depthTest: false, depthWrite: false });
const T = () => ({ value: null });

export class Post {
  constructor(r, samples) {
    this.r = r; this.samples = samples; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(tri); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    this.blur = mk(`uniform sampler2D tC,tD; uniform mat4 uInv,uPrev; uniform float uDs,uDc,uK,uMax; uniform vec2 uRes;
      float h(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){ vec4 c=texture2D(tC,v); if(c.a<.02||uK<=0.){ gl_FragColor=vec4(min(c.rgb,vec3(60.)),1.); return; }
        float z=texture2D(tD,v).x; vec4 p=uInv*vec4(v*2.-1.,min(z,.99995)*2.-1.,1.); p/=p.w;
        vec4 q=uPrev*vec4(p.x+uDc*c.a,p.y,p.z-uDs*c.a,1.); vec2 pv=q.xy/q.w*.5+.5; vec2 vel=(v-pv)*uK; if(q.w<.05) vel=vec2(0.);
        float l=length(vel*vec2(uRes.x/uRes.y,1.)); vel*=min(1.,uMax/max(l,1e-5)); if(l<.0008){ gl_FragColor=vec4(min(c.rgb,vec3(60.)),1.); return; }
        vec3 a=min(c.rgb,vec3(60.)); float w=1., j=h(gl_FragCoord.xy)-.5, n=min(12.,ceil(3.+l*uRes.y*1.2));   // short smears need fewer steps
        for(float i=0.;i<n;i++){ vec4 s=texture2D(tC,v+vel*((i+.5+j)/n-.5)); float k=step(.02,s.a); a+=min(s.rgb,vec3(60.))*k; w+=k; }
        gl_FragColor=vec4(a/w,1.); }`, { tC: T(), tD: T(), uInv: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() }, uDs: { value: 0 }, uDc: { value: 0 }, uK: { value: 1 }, uMax: { value: .075 }, uRes: { value: new THREE.Vector2() } });
    this.down = mk(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o){ vec3 c=texture2D(t,v+o*px).rgb; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.35,2.2,l); c=c/(1.+l*.03);} return c; }
      void main(){ gl_FragColor=vec4((g(vec2(0))*4.+g(vec2(1,1))+g(vec2(-1,1))+g(vec2(1,-1))+g(vec2(-1,-1)))/8.,1.); }`, { t: T(), px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = mk(`uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0); c+=texture2D(t,v+px*vec2(-1,-1)).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb+texture2D(t,v+px*vec2(1,1)).rgb;
      c+=2.*(texture2D(t,v+px*vec2(0,-1)).rgb+texture2D(t,v+px*vec2(0,1)).rgb+texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(-1,0)).rgb)+4.*texture2D(t,v).rgb; gl_FragColor=vec4(texture2D(b,v).rgb+c/16.*k,1.); }`, { t: T(), b: T(), px: { value: new THREE.Vector2() }, k: { value: .85 } });
    this.final = mk(`uniform sampler2D t,b; uniform float uTime,uAsp,uExp,uHit,uTun,uFade; uniform vec2 px;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 d=v-.5; float r2=dot(d*vec2(uAsp,1.)/max(uAsp*.62,1.),d*vec2(uAsp,1.)/max(uAsp*.62,1.));
        vec2 ca=d*(.0009+uHit*.012)*(.3+r2*1.6); vec3 c=vec3(texture2D(t,v+ca).r,texture2D(t,v).g,texture2D(t,v-ca).b);
        vec3 n=texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb; c=max(c+clamp((c*4.-n)*.09,-.12,.12),0.);
        c+=texture2D(b,v).rgb*.085; c*=uExp; c*=1.-smoothstep(.12,1.15,r2)*.62; c=aces(c);
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(vec3(l),c,1.04);                                   // the reel's sodium grade: olive mids, crushed blacks
        c=mix(c,c*mix(vec3(1.05,1.0,.70),vec3(1.03,1.,1.04),uTun)+vec3(.004,.0035,.0)*(1.-uTun),.85); c=mix(c,c*c*(3.-2.*c),.22); c=max(c-.004,0.);
        c=pow(c,vec3(1./2.2)); c+=(h(gl_FragCoord.xy+fract(uTime)*91.7)-.5)*mix(.045,.02,l);
        gl_FragColor=vec4(c*uFade,1.); }`, { t: T(), b: T(), uTime: { value: 0 }, uAsp: { value: 1 }, uExp: { value: 1 }, uHit: { value: 0 }, uTun: { value: 0 }, uFade: { value: 1 }, px: { value: new THREE.Vector2() } });
  }
  resize(w, h) {
    if (this.scene && w === this.w && h === this.h) return;            // new buffers cost a visible hitch
    this.dispose(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; this.w = w; this.h = h;
    this.scene = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.samples }); this.scene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.mb = new THREE.WebGLRenderTarget(w, h, o); this.D = []; this.Up = []; let a = w, b = h;
    for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.D.push(new THREE.WebGLRenderTarget(a, b, o)); if (i < 5) this.Up.push(new THREE.WebGLRenderTarget(a, b, o)); }
    this.refl = new THREE.WebGLRenderTarget(Math.max(64, w * .42 | 0), Math.max(64, h * .42 | 0), { ...o, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: true });
  }
  dispose() { if (!this.scene) return; this.scene.depthTexture.dispose(); [this.scene, this.mb, this.refl, ...this.D, ...this.Up].forEach(t => t.dispose()); }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  run(motion, time) {
    const b = this.blur.uniforms, d = this.down.uniforms, u = this.up.uniforms, f = this.final.uniforms;
    b.tC.value = this.scene.texture; b.tD.value = this.scene.depthTexture; b.uRes.value.set(this.w, this.h); b.uInv.value.copy(motion.inv); b.uPrev.value.copy(motion.prev); b.uDs.value = motion.ds; b.uDc.value = motion.dc; b.uK.value = motion.k; b.uMax.value = motion.max || .075; this.pass(this.blur, this.mb);
    let src = this.mb; this.D.forEach((t, i) => { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; this.pass(this.down, t); src = t; });
    for (let i = 4; i >= 0; i--) { u.t.value = src.texture; u.b.value = this.D[i].texture; u.px.value.set(1 / src.width, 1 / src.height); this.pass(this.up, this.Up[i]); src = this.Up[i]; }
    f.t.value = this.mb.texture; f.b.value = src.texture; f.uTime.value = time; f.uAsp.value = this.w / this.h; f.px.value.set(1 / this.w, 1 / this.h); this.pass(this.final, null);
  }
}
