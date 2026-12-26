import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { MOVER, moverUniforms, Post, setMover, type Look } from './post'
/** Brings the middle greys of the ACES curve to where the game had them. */
export const TONE = 0.92
/** Halton sequence: spreads the sample points evenly over a pixel. */
export function halton(i: number, base: number) { let f = 1, r = 0; while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base) } return r }
/** Where the camera looks through each small pixel in frame i, -0.5 to 0.5. */
export const jitter = (i: number): [number, number] => [halton((i % 18) + 1, 2) - 0.5, halton((i % 18) + 1, 3) - 0.5]
/** Moves the picture by a fraction of a pixel. The caller puts the old matrix back after drawing. */
export function shift(c: THREE.PerspectiveCamera, x: number, y: number, w: number, h: number) { const e = c.projectionMatrix.elements; e[8] -= (2 * x) / w; e[9] -= (2 * y) / h; c.projectionMatrixInverse.copy(c.projectionMatrix).invert() }
/** From the clip space of this frame to that of the last one. Worked out in double precision, because the city is hundreds of metres wide. */
export function reprojection(now: THREE.PerspectiveCamera, last: THREE.Matrix4, out = new THREE.Matrix4()) { return out.multiplyMatrices(now.projectionMatrix, now.matrixWorldInverse).invert().premultiply(last) }
const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const RESOLVE = /* glsl */ `
uniform sampler2D now,past,depthT;uniform vec2 low,high,jit;uniform mat4 back;uniform float reset,near,far;varying vec2 vUv;${MOVER}
vec3 enc(vec3 c){c=min(max(c,0.),vec3(60.));c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 dec(vec3 y){float t=y.x-y.z;vec3 c=max(vec3(t+y.y,y.x+y.z,t-y.y),0.);return c/max(1.-max(c.r,max(c.g,c.b)),.012);}
vec3 old(vec2 uv){ // sharp bicubic look-up with five taps
 vec2 p=uv*high,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(c-1.)/high,t3=(c+2.)/high,t12=(c+w2/w12)/high;
 vec4 r=vec4(texture2D(past,vec2(t12.x,t0.y)).rgb,1.)*(w12.x*w0.y)+vec4(texture2D(past,vec2(t0.x,t12.y)).rgb,1.)*(w0.x*w12.y)+vec4(texture2D(past,t12).rgb,1.)*(w12.x*w12.y)+vec4(texture2D(past,vec2(t3.x,t12.y)).rgb,1.)*(w3.x*w12.y)+vec4(texture2D(past,vec2(t12.x,t3.y)).rgb,1.)*(w12.x*w3.y);
 return max(r.rgb/r.a,0.);}
void main(){
 vec2 p=(vUv+jit/low)*low,c=floor(p);float k=high.x/low.x,sum=0.,best=0.,dz=1.;vec3 col=vec3(0.),m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 q=clamp(ivec2(c)+ivec2(x,y),ivec2(0),ivec2(low)-1);vec3 s=enc(texelFetch(now,q,0).rgb);vec2 d=c+vec2(x,y)+.5-p;float w=exp(-2.2*dot(d,d)*mix(k*k,1.,reset));
  col+=s*w;sum+=w;best=max(best,w);m1+=s;m2+=s*s;lo=min(lo,s);hi=max(hi,s);dz=min(dz,texelFetch(depthT,q,0).r);}
 col/=sum;m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,0.));
 vec4 at=vec4(vec3(vUv,dz)*2.-1.,1.),h=(vdRides(at)?moveB:back)*at;vec2 uv=h.xy/h.w*.5+.5;float z=near*far/(far-dz*(far-near)),v=length((uv-vUv)*high);
 if(reset>.5||h.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){gl_FragColor=vec4(dec(col),1.);return;}
 // what the last frames saw must fit in between the neighbours of now, otherwise it was covered or has moved
 vec3 was=enc(old(uv)),a=max(lo,m1-1.35*sd),b=min(hi,m1+1.35*sd),e=max((b-a)*.5,1e-4),g=was-(a+b)*.5;vec3 u=abs(g/e);float o=max(u.x,max(u.y,u.z));if(o>1.)was=(a+b)*.5+g/o;
 float w=.025+.11*best;w+=min(.06,v*.0025);if(z<2.4)w=max(w,.22);
 gl_FragColor=vec4(dec(mix(was,col,w)),1.);}`
/** Sharpens where there is room for it, then tone mapping and a grain finer than one colour step against banding. */
const FINISH = /* glsl */ `
precision highp float;uniform sampler2D tDiffuse,bloomT;uniform vec2 high;uniform float sharp,bloom,contrast,rich;uniform vec3 lo,hi;varying vec2 vUv;
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
vec3 glow;
vec3 at(vec2 o){return sRGBTransferOETF(vec4(CustomToneMapping(texture2D(tDiffuse,vUv+o/high).rgb+glow),1.)).rgb;}
void main(){glow=bloom>0.?texture2D(bloomT,vUv).rgb*bloom:vec3(0.);vec3 e=at(vec2(0.)),a=at(vec2(0.,1.)),b=at(vec2(-1.,0.)),c=at(vec2(1.,0.)),d=at(vec2(0.,-1.)),least=min(e,min(min(a,b),min(c,d))),most=max(e,max(max(a,b),max(c,d)));
 vec3 w=sqrt(clamp(min(least,1.-most)/max(most,1e-3),0.,1.))*-mix(.125,.2,sharp);vec3 r=clamp((e+(a+b+c+d)*w)/(1.+4.*w),0.,1.);
 // the hour's own colours: shadows and lights each get a cast, pure black and white stay what they are
 float l=dot(r,vec3(.3,.59,.11));r+=(lo-.5)*.42*(1.-l)*(1.-l)*smoothstep(0.,.22,l)+(hi-.5)*.42*l*smoothstep(1.,.75,l);r=mix(vec3(dot(r,vec3(.3,.59,.11))),r,rich);r=clamp(r,0.,1.);r=mix(r,r*r*(3.-2.*r),contrast);
 float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));gl_FragColor=vec4(clamp(r,0.,1.)+(n-.5)/255.,1.);}`
/**
 * Draws the city with fewer pixels and builds the full picture from the last frames. Every frame looks through slightly other
 * points, so that a still view gathers more detail than one large frame has, edges included.
 */
export class Temporal {
  private quad = new FullScreenQuad(); private a: THREE.WebGLRenderTarget; private b: THREE.WebGLRenderTarget; private raw: THREE.WebGLRenderTarget; private i = 0; private fresh = true
  private last = new THREE.Matrix4(); private keep = new THREE.Matrix4(); private keepInv = new THREE.Matrix4(); private at = new THREE.Vector3(); private low = new THREE.Vector2(1, 1); private high = new THREE.Vector2(1, 1)
  private resolve = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: RESOLVE, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { now: { value: null }, past: { value: null }, depthT: { value: null }, low: { value: this.low }, high: { value: this.high }, jit: { value: new THREE.Vector2() }, back: { value: new THREE.Matrix4() }, reset: { value: 1 }, near: { value: 0.1 }, far: { value: 1000 }, ...moverUniforms() } })
  private finish = new THREE.RawShaderMaterial({ vertexShader: `precision highp float;attribute vec3 position;attribute vec2 uv;${VERT}`, fragmentShader: FINISH, depthTest: false, depthWrite: false, uniforms: { tDiffuse: { value: null }, high: { value: this.high }, sharp: { value: 0.55 }, bloomT: { value: null }, bloom: { value: 0 }, contrast: { value: 0 }, rich: { value: 1 }, lo: { value: new THREE.Color(0.5, 0.5, 0.5) }, hi: { value: new THREE.Color(0.5, 0.5, 0.5) }, toneMappingExposure: { value: 1 } } })
  readonly post = new Post(this.quad); private inv = new THREE.Matrix4(); private past = new THREE.Matrix4()
  /** `pass` draws the scene with its ambient occlusion and offers the depth it was drawn with. */
  constructor(private pass: any) {
    const t = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }); this.a = t(); this.b = t(); this.raw = t(); this.raw.texture.minFilter = this.raw.texture.magFilter = THREE.NearestFilter; pass.renderToScreen = false
  }
  /** Size of the finished picture in pixels and the share of it that is really drawn. */
  setSize(w: number, h: number, share: number) {
    const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h)); if (W !== this.high.x || H !== this.high.y) this.cut() // the finished picture keeps its past when only the share changes
    this.high.set(W, H); this.low.set(Math.max(1, Math.round(w * share)), Math.max(1, Math.round(h * share)))
    for (const t of [this.a, this.b]) t.setSize(this.high.x, this.high.y); this.raw.setSize(this.low.x, this.low.y); this.pass.setSize(this.low.x, this.low.y); this.post.setSize(this.high, this.low)
  }
  /** Distances of the last picture, for what is laid over it. */ get depth(): THREE.Texture { return this.pass.beautyRenderTarget.depthTexture }
  /** Forgets the past: after a jump, a new size or another time of day. */
  cut() { this.fresh = true }
  render(r: THREE.WebGLRenderer, c: THREE.PerspectiveCamera, dt: number, look: Look) {
    const P = c.projectionMatrix, R = this.resolve.uniforms, [x, y] = jitter(this.i++); c.updateMatrixWorld()
    if (c.position.distanceToSquared(this.at) > 9) this.fresh = true
    this.at.copy(c.position); const still = this.fresh; this.past.copy(this.last); reprojection(c, this.last, R.back.value); this.inv.multiplyMatrices(P, c.matrixWorldInverse).invert(); setMover(R as unknown as ReturnType<typeof moverUniforms>, look.mover, this.inv, this.past); this.last.multiplyMatrices(P, c.matrixWorldInverse); this.keep.copy(P); this.keepInv.copy(c.projectionMatrixInverse)
    shift(c, x, y, this.low.x, this.low.y); try { this.pass.render(r, this.raw, this.raw, dt, false) } finally { P.copy(this.keep); c.projectionMatrixInverse.copy(this.keepInv) }
    const depth = this.pass.beautyRenderTarget.depthTexture; this.post.mist(r, c, look, depth, this.raw); if (look.air) { r.setRenderTarget(this.raw); look.air.draw(r, c, depth) }
    R.now.value = this.raw.texture; R.past.value = this.a.texture; R.depthT.value = this.pass.beautyRenderTarget.depthTexture; R.jit.value.set(x, y); R.reset.value = +this.fresh; R.near.value = c.near; R.far.value = c.far; this.fresh = false
    this.quad.material = this.resolve; r.setRenderTarget(this.b); this.quad.render(r); [this.a, this.b] = [this.b, this.a]
    const F = this.finish.uniforms, sharp = still ? this.a.texture : this.post.blur(r, c, look, depth, this.a.texture, R.back.value, this.inv, this.past, dt); F.bloomT.value = this.post.bloom(r, look, sharp); F.bloom.value = look.bloom; if (look.grade) { const G = look.grade; F.lo.value.copy(G.lo); F.hi.value.copy(G.hi); F.contrast.value = G.contrast; F.rich.value = G.rich } F.tDiffuse.value = sharp; F.toneMappingExposure.value = r.toneMappingExposure; this.quad.material = this.finish; r.setRenderTarget(null); this.quad.render(r)
  }
  dispose() { this.post.dispose(); this.a.dispose(); this.b.dispose(); this.raw.dispose(); this.resolve.dispose(); this.finish.dispose(); this.quad.dispose(); this.pass.dispose?.() }
}
/**
 * Keeps the game at 60 frames by drawing fewer pixels when it falls behind, and more again when there is time. If fewer pixels do not
 * help (a 50 Hz screen, a slow processor), it goes back to the sharper picture and leaves it for a while.
 */
export class Pace {
  scale = 1; private slow = 0; private good = 0; private wait = 0; private before = 0; private cap = 1
  constructor(private min = 0.72, private step = 0.07) {}
  reset() { this.scale = this.cap = 1; this.slow = this.good = this.wait = this.before = 0 }
  /** Call once a second. Returns true when `scale` has changed. */
  tell(fps: number): boolean {
    if (this.before) { const gain = fps / this.before; this.before = 0; if (gain < 1.03 && fps < 55) { this.scale = Math.min(1, this.scale + this.step); this.wait = 60; this.slow = 0; return true } }
    if (this.wait > 0) { this.wait--; return false }
    if (fps < 55) { this.good = 0; if (++this.slow < 2 || this.scale <= this.min) return false; this.slow = 0; this.before = fps; this.cap = this.scale - this.step; this.scale = Math.max(this.min, this.cap); return true }
    this.slow = 0; if (fps < 58 || this.scale >= 1) return false
    if (++this.good < (this.scale + this.step > this.cap + 1e-6 ? 45 : 10)) return false // it was too much once already
    this.good = 0; this.scale = Math.min(1, this.scale + this.step); return true
  }
}
/** ACES film curve, always the last step: the sun and its glints roll off softly instead of clipping. three.js already lifts the exposure by 1/0.6. */
export function patchTone() {
  const C = THREE.ShaderChunk as Record<string, string>, none = 'vec3 CustomToneMapping( vec3 color ) { return color; }'; if (!C.tonemapping_pars_fragment.includes(none)) return
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(none, `vec3 CustomToneMapping( vec3 color ) { return ACESFilmicToneMapping( color * ${TONE} ); }`)
}
