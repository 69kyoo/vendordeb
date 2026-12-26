import * as THREE from 'three'
import type { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
/** What the passes after drawing need to know. Everything here may change from frame to frame. */
export interface Look {
  /** Ground fog per metre, and the steps taken through it (0: none). */ mist: number; steps: number
  sun: THREE.DirectionalLight; dir: THREE.Vector3; /** Colour of the haze in the shade. */ haze: THREE.Color
  /** Length of the smear as a share of the way moved in a 60th of a second. */ blur: number
  /** Light that spills over from things brighter than white. */ bloom: number
  /** Smoke and light in the air, laid over the fog. */ air?: { draw(r: THREE.WebGLRenderer, c: THREE.PerspectiveCamera, depth: THREE.Texture | null): void }
  /** Colours of the finished picture; `lo` and `hi` as shown on the screen. */ grade?: { lo: THREE.Color; hi: THREE.Color; contrast: number; rich: number }
  /** The one large thing that moves on its own: where it is, where it was, and its box. */ mover?: { now: THREE.Matrix4; last: THREE.Matrix4; lo: THREE.Vector3; hi: THREE.Vector3 }
}
const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
/** Shared by every pass that has to tell the car from the street: a point inside the car's box moves with the car. */
export const MOVER = /* glsl */ `
uniform mat4 moveI,moveB;uniform vec3 moveLo,moveHi;uniform float moveOn;
bool vdRides(vec4 clip){if(moveOn<.5)return false;vec4 l=moveI*clip;vec3 p=l.xyz/l.w;return all(greaterThan(p,moveLo))&&all(lessThan(p,moveHi));}`
export const moverUniforms = () => ({ moveI: { value: new THREE.Matrix4() }, moveB: { value: new THREE.Matrix4() }, moveLo: { value: new THREE.Vector3() }, moveHi: { value: new THREE.Vector3() }, moveOn: { value: 0 } })
/** `inv`: clip space of now to the world; `past`: world to the clip space of the last frame. */
export function setMover(u: ReturnType<typeof moverUniforms>, m: Look['mover'], inv: THREE.Matrix4, past: THREE.Matrix4) {
  u.moveOn.value = +!!m; if (!m) return; u.moveI.value.copy(m.now).invert().multiply(inv); u.moveB.value.multiplyMatrices(past, m.last).multiply(u.moveI.value); u.moveLo.value.copy(m.lo); u.moveHi.value.copy(m.hi)
}
const FOG = /* glsl */ `
precision highp sampler2DShadow;uniform sampler2D depthT;uniform sampler2DShadow shadowT;uniform mat4 shadowM,rays;uniform vec3 eye,dir,sun,haze,ahead;uniform float mist,phase,near,far,lit;uniform vec2 low;varying vec2 vUv;
float hash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
const float H=7.;
void main(){
 float d=texelFetch(depthT,ivec2(vUv*low),0).r,z=near*far/(far-d*(far-near));vec4 q=rays*vec4(vUv*2.-1.,1.,1.);vec3 w=normalize(q.xyz/q.w);float t=d>=1.?1500.:z/max(dot(w,ahead),.05),reach=min(t,130.);
 float c=dot(w,dir),g=.62,ph=(1.-g*g)/(12.566*pow(1.+g*g-2.*g*c,1.5))+.05,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+phase),T=1.,was=0.;vec3 L=vec3(0.);
 for(int i=0;i<STEPS;i++){
  float s=(float(i)+1.)/float(STEPS),b=reach*s*s,x=mix(was,b,j),dx=b-was;was=b;vec3 p=eye+w*x;float y=max(p.y,0.),k=mist*exp(-y/H)*(.35+1.3*noise(p*vec3(.07,.16,.07)));
  vec4 h=shadowM*vec4(p,1.);float sh=all(greaterThan(h.xyz,vec3(0.)))&&all(lessThan(h.xyz,vec3(1.)))?texture(shadowT,vec3(h.xy,h.z-.0006)):1.;sh=mix(1.,sh,lit);
  float a=1.-exp(-k*dx);L+=T*a*(sun*ph*sh+haze);T*=1.-a;}
 if(t>reach){float y0=max(eye.y+w.y*reach,0.),y1=max(eye.y+w.y*t,0.),o=abs(w.y)<1e-3?(t-reach)*exp(-y0/H):H*abs(exp(-y0/H)-exp(-y1/H))/abs(w.y),a=1.-exp(-mist*o);L+=T*a*(sun*ph*.75+haze);T*=1.-a;}
 gl_FragColor=vec4(L,T);}`
/** Puts the half-size fog over the picture; of the four nearest fog points those at the same depth count. */
const LAY = /* glsl */ `
uniform sampler2D fogT,depthT;uniform vec2 low,small;uniform float near,far;varying vec2 vUv;
float z(vec2 u){float d=texelFetch(depthT,ivec2(clamp(u,0.,.99999)*low),0).r;return near*far/(far-d*(far-near));}
void main(){float me=z(vUv),sum=0.;vec2 p=vUv*small-.5,b=floor(p),f=p-b;vec4 c=vec4(0.);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1),u=(b+o+.5)/small,k=mix(1.-f,f,o);float w=(k.x*k.y+.001)/(.001+abs(z(u)-me)/me);c+=texture2D(fogT,u)*w;sum+=w;}gl_FragColor=c/sum;}`
/** How far every point has moved on the screen, whether it belongs to the car, and its distance. */
const MOVE = /* glsl */ `
uniform sampler2D depthT;uniform mat4 back;uniform float near,far;varying vec2 vUv;${MOVER}
void main(){float d=texture2D(depthT,vUv).r;vec4 p=vec4(vec3(vUv,d)*2.-1.,1.);bool r=vdRides(p);vec4 h=(r?moveB:back)*p;gl_FragColor=vec4(vUv-(h.xy/h.w*.5+.5),float(r),near*far/(far-d*(far-near)));}`
const SMEAR = /* glsl */ `
uniform sampler2D tDiffuse,moveT;uniform vec2 high;uniform float amount,phase;varying vec2 vUv;
void main(){vec4 m=texture2D(moveT,vUv);vec3 c=texture2D(tDiffuse,vUv).rgb;vec2 v=m.xy*amount;float l=length(v*high);if(l<.75){gl_FragColor=vec4(c,1.);return;}v*=min(1.,.045*high.x/l);
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+phase)-.5,sum=1.;vec3 s=c;
 for(int i=0;i<10;i++){vec2 u=vUv+v*((float(i)+.5+j)/10.-.5);if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))continue;vec4 n=texture2D(moveT,u);
  // neither the car nor anything standing still in front may leak into the moving street
  float w=(1.-abs(n.z-m.z))*clamp(.2+length(n.xy*amount*high)/l,0.,1.);s+=min(texture2D(tDiffuse,u).rgb,vec3(40.))*w;sum+=w;}
 gl_FragColor=vec4(s/sum,1.);}`
/** Only light that is several times brighter than white passes. */
const PICK = /* glsl */ `
uniform sampler2D tDiffuse;uniform vec2 step_;uniform float exposure;varying vec2 vUv;
vec3 p(vec2 o){vec3 c=min(max(texture2D(tDiffuse,vUv+o*step_).rgb,0.),vec3(90.));float l=max(c.r,max(c.g,c.b))*exposure;return c*max(l-3.2,0.)/max(l,1e-4)/(1.+l*.05);}
void main(){gl_FragColor=vec4((p(vec2(-.5,-.5))+p(vec2(.5,-.5))+p(vec2(-.5,.5))+p(vec2(.5,.5)))*.25,1.);}`
const DOWN = /* glsl */ `uniform sampler2D tDiffuse;uniform vec2 step_;varying vec2 vUv;vec3 p(float x,float y){return texture2D(tDiffuse,vUv+vec2(x,y)*step_).rgb;}void main(){gl_FragColor=vec4(p(0.,0.)*.5+(p(-1.,-1.)+p(1.,-1.)+p(-1.,1.)+p(1.,1.))*.125,1.);}`
const UP = /* glsl */ `uniform sampler2D tDiffuse;uniform vec2 step_;varying vec2 vUv;vec3 p(float x,float y){return texture2D(tDiffuse,vUv+vec2(x,y)*step_).rgb;}void main(){gl_FragColor=vec4((p(0.,0.)*4.+(p(-1.,0.)+p(1.,0.)+p(0.,-1.)+p(0.,1.))*2.+p(-1.,-1.)+p(1.,-1.)+p(-1.,1.)+p(1.,1.))/16.,1.);}`
const LEVELS = 6
/** Fog, motion blur and bloom, each in its own passes, so that each can be left out and timed alone. */
export class Post {
  private fog: THREE.ShaderMaterial; private lay: THREE.ShaderMaterial; private move: THREE.ShaderMaterial; private smear: THREE.ShaderMaterial; private pick: THREE.ShaderMaterial; private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial
  private fogRT: THREE.WebGLRenderTarget; private moveRT: THREE.WebGLRenderTarget; private smearRT: THREE.WebGLRenderTarget; private bloomRT: THREE.WebGLRenderTarget[]; private low = new THREE.Vector2(1, 1); private high = new THREE.Vector2(1, 1); private small = new THREE.Vector2(1, 1); private rays = new THREE.Matrix4(); private phase = 0; private black = new THREE.DataTexture(new Uint8Array(4), 1, 1)
  constructor(private quad: FullScreenQuad) {
    const m = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, p: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...p }), v = <T>(value: T) => ({ value }), cam = () => ({ near: v(0.1), far: v(1000) })
    this.fog = m(FOG, { depthT: v(null), shadowT: v(null), shadowM: v(new THREE.Matrix4()), rays: v(this.rays), eye: v(new THREE.Vector3()), dir: v(new THREE.Vector3()), sun: v(new THREE.Color()), haze: v(new THREE.Color()), ahead: v(new THREE.Vector3()), mist: v(0), phase: v(0), lit: v(1), low: v(this.low), ...cam() }, { defines: { STEPS: 12 } })
    this.lay = m(LAY, { fogT: v(null), depthT: v(null), low: v(this.low), small: v(this.small), ...cam() }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })
    this.move = m(MOVE, { depthT: v(null), back: v(new THREE.Matrix4()), ...cam(), ...moverUniforms() }); this.smear = m(SMEAR, { tDiffuse: v(null), moveT: v(null), high: v(this.high), amount: v(0), phase: v(0) })
    const s = () => ({ tDiffuse: v(null), step_: v(new THREE.Vector2()) }); this.pick = m(PICK, { ...s(), exposure: v(1) }); this.down = m(DOWN, s()); this.up = m(UP, s(), { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })
    const t = (type: THREE.TextureDataType = THREE.HalfFloatType, filter: THREE.MagnificationTextureFilter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false, minFilter: filter, magFilter: filter }); this.fogRT = t(); this.moveRT = t(THREE.HalfFloatType, THREE.NearestFilter); this.smearRT = t(); this.bloomRT = Array.from({ length: LEVELS }, () => t()); this.black.needsUpdate = true
  }
  setSize(high: THREE.Vector2, low: THREE.Vector2) {
    this.high.copy(high); this.low.copy(low); this.small.set(Math.max(1, Math.ceil(low.x / 2)), Math.max(1, Math.ceil(low.y / 2))); this.fogRT.setSize(this.small.x, this.small.y); this.moveRT.setSize(low.x, low.y); this.smearRT.setSize(high.x, high.y)
    this.bloomRT.forEach((t, i) => t.setSize(Math.max(1, high.x >> (i + 1)), Math.max(1, high.y >> (i + 1))))
  }
  private pass(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) { this.quad.material = m; const c = r.autoClear; r.autoClear = false; r.setRenderTarget(to); this.quad.render(r); r.autoClear = c }
  /** Lays the fog over `to`. The next steps average its noise away. */
  mist(r: THREE.WebGLRenderer, c: THREE.PerspectiveCamera, k: Look, depth: THREE.Texture, to: THREE.WebGLRenderTarget) {
    const map = k.sun.shadow.map?.depthTexture; if (!k.steps || k.mist <= 0 || !map) return
    const F = this.fog, U = F.uniforms; if (F.defines.STEPS !== k.steps) { F.defines.STEPS = k.steps; F.needsUpdate = true } this.phase = (this.phase + 0.618034) % 1
    // the ray only needs the camera's turn, not its place far from the origin
    this.rays.copy(c.matrixWorld).setPosition(0, 0, 0).multiply(c.projectionMatrixInverse); U.eye.value.setFromMatrixPosition(c.matrixWorld); c.getWorldDirection(U.ahead.value); U.dir.value.copy(k.dir); U.sun.value.copy(k.sun.color).multiplyScalar(k.sun.intensity); U.haze.value.copy(k.haze); U.mist.value = k.mist; U.phase.value = this.phase
    U.depthT.value = depth; U.shadowT.value = map; U.shadowM.value.copy(k.sun.shadow.matrix); U.lit.value = k.sun.shadow.intensity; const L = this.lay.uniforms; L.depthT.value = depth; L.fogT.value = this.fogRT.texture; for (const u of [U, L]) { u.near.value = c.near; u.far.value = c.far }
    this.pass(r, F, this.fogRT); this.pass(r, this.lay, to)
  }
  /** Returns the smeared picture, or the one it was given when nothing moves. */
  blur(r: THREE.WebGLRenderer, c: THREE.PerspectiveCamera, k: Look, depth: THREE.Texture, from: THREE.Texture, back: THREE.Matrix4, inv: THREE.Matrix4, past: THREE.Matrix4, dt: number) {
    if (k.blur <= 0 || dt <= 0) return from; const M = this.move.uniforms, S = this.smear.uniforms; M.depthT.value = depth; M.back.value.copy(back); M.near.value = c.near; M.far.value = c.far; setMover(M as unknown as ReturnType<typeof moverUniforms>, k.mover, inv, past)
    S.tDiffuse.value = from; S.moveT.value = this.moveRT.texture; S.amount.value = Math.min(2, (k.blur / 60) / dt); S.phase.value = this.phase = (this.phase + 0.618034) % 1; this.pass(r, this.move, this.moveRT); this.pass(r, this.smear, this.smearRT); return this.smearRT.texture
  }
  /** Light around whatever is brighter than white. */
  bloom(r: THREE.WebGLRenderer, k: Look, from: THREE.Texture) {
    if (k.bloom <= 0) return this.black; const B = this.bloomRT, run = (m: THREE.ShaderMaterial, t: THREE.Texture, w: number, h: number, to: THREE.WebGLRenderTarget) => { m.uniforms.tDiffuse.value = t; m.uniforms.step_.value.set(1 / w, 1 / h); this.pass(r, m, to) }
    this.pick.uniforms.exposure.value = r.toneMappingExposure; run(this.pick, from, B[0].width, B[0].height, B[0]); for (let i = 1; i < LEVELS; i++) run(this.down, B[i - 1].texture, B[i - 1].width, B[i - 1].height, B[i]); for (let i = LEVELS - 1; i > 0; i--) run(this.up, B[i].texture, B[i].width, B[i].height, B[i - 1]); return B[0].texture
  }
  dispose() { for (const m of [this.fog, this.lay, this.move, this.smear, this.pick, this.down, this.up]) m.dispose(); for (const t of [this.fogRT, this.moveRT, this.smearRT, ...this.bloomRT]) t.dispose(); this.black.dispose() }
}
