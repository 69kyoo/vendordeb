import * as THREE from 'three'
import type { Car } from './car'
import { rng } from './geo'
import { shared } from './materials'
import { Drip, Puffs } from './puffs'
import type { CityData, P2 } from './types'
import type { Lamp } from './world/map'
/** Fades whatever hangs in the air where it meets the street or a wall. Without a depth picture the graphics card cuts it off instead. */
const SOFT = /* glsl */ `
#ifdef DEPTH
uniform highp sampler2D depthT;uniform float near,far;
float vdSoft(float z,float d){float q=texelFetch(depthT,ivec2(gl_FragCoord.xy),0).r;return clamp((near*far/(far-q*(far-near))-z)/d,0.,1.);}
#else
float vdSoft(float z,float d){return 1.;}
#endif
`, END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
const SMOKE_V = /* glsl */ `
attribute vec4 a,b;varying vec2 p;varying vec4 k;varying float z;
void main(){k=b;p=position.xy;vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec2 q=p;
if(b.w>1.){U=vec3(0.,1.,0.);q.y=p.y+1.;}vec4 m=viewMatrix*vec4(a.xyz+(R*q.x+U*q.y)*a.w,1.);z=-m.z;gl_Position=b.y>0.?projectionMatrix*m:vec4(2.,2.,2.,1.);}`
const SMOKE_F = /* glsl */ `
uniform vec3 light;varying vec2 p;varying vec4 k;varying float z;${SOFT}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float a=0.,g=1.;
if(k.w>1.){vec2 q=vec2(p.x,p.y+1.);for(int i=0;i<5;i++){float e=h(vec2(k.z*91.,float(i))),x=(float(i)-2.)*.42+(e-.5)*.3,y=k.x*(3.2+e*1.6)*(1.-k.x);a+=smoothstep(.13,.04,length(q-vec2(x*k.x,y)));}a=min(a,1.)*k.y;g=1.6;}
else{float c=cos(k.x),s=sin(k.x);vec2 q=mat2(c,s,-s,c)*p+k.z*37.;float f=n(q*1.7)*.6+n(q*4.1+3.)*.28+n(q*9.)*.12;a=k.y*smoothstep(1.,.15,length(p)+(f-.5)*1.1)*vdSoft(z,.45)*smoothstep(.35,1.3,z);g=k.w*(.75+.5*f);}
if(a<.004)discard;gl_FragColor=vec4(light*g,a);${END}}`
/** Kind 0: halo around a lamp, 1: cone below it, 2: beam of a headlight, whose place is given in the car's own frame. */
const GLOW_V = /* glsl */ `
attribute vec4 a;attribute float h;uniform mat4 car;uniform float beam,lamps;varying vec4 q;varying float z,s;
void main(){vec3 o=a.xyz,A=vec3(0.,-1.,0.),P;float y=position.y*.5+.5;q=vec4(position.x,y,a.w,1.);s=lamps;
if(a.w>1.5){o=(car*vec4(a.xyz,1.)).xyz;A=normalize((car*vec4(1.,-.03,0.,0.)).xyz);s=beam;}
float d=distance(cameraPosition,o);s*=smoothstep(210.,120.,d);
if(a.w<.5){q.y=position.y;P=o+(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*h;}
else{P=o+A*h*y;float w=a.w>1.5?.1+2.1*y:.1+.34*h*y;/* width goes along, or the two triangles would disagree inside */q.x*=w;q.w=w;P+=normalize(cross(A,P-cameraPosition)+vec3(1e-5))*position.x*w;}
vec4 m=viewMatrix*vec4(P,1.);z=-m.z;gl_Position=s>.001?projectionMatrix*m:vec4(2.,2.,2.,1.);}`
const GLOW_F = /* glsl */ `
uniform float damp;varying vec4 q;varying float z,s;${SOFT}
void main(){float a;vec3 c=vec3(1.,.66,.34);if(q.z<.5){float d=length(q.xy);a=(exp(-d*d*9.)*.5+exp(-d*d*70.)*.9)*smoothstep(1.,.7,d)*vdSoft(z,.8)*(.55+.45*damp);}
else{float e=max(0.,1.-abs(q.x/q.w));a=e*sqrt(e)*pow(1.-q.y,1.35)*smoothstep(0.,.03,q.y)*vdSoft(z,q.z>1.5?.6:1.6)*smoothstep(.4,3.,z);if(q.z>1.5){c=vec3(1.,.93,.82);a*=damp*.42;}else a*=damp>0.?.1+.12*damp:0.;}
gl_FragColor=vec4(c*a*s,1.);${END}}`
/** Everything that hangs in the air: exhaust, tyre smoke, steam from the drains, splashes of rain, and light made visible by haze. */
export class Air {
  readonly puffs: Puffs; private scene = new THREE.Scene(); private smoke: THREE.Mesh; private glow: THREE.Mesh; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private drains: P2[] = []
  private depth = { depthT: { value: null as THREE.Texture | null }, near: { value: 0.1 }, far: { value: 1000 } }; /** Light that falls on smoke. */ readonly light = new THREE.Color(); private damp = { value: 0 }; private car = { value: new THREE.Matrix4() }
  private pipe = new Drip(); private tyre = new Drip(); private spray = new Drip(); private steam = new Drip(); private drops = new Drip(); /** Share of the pieces that are really made. */ share = 1
  /** Draws every kind once, so that nothing has to be compiled during play. */ all = false
  constructor(city: Pick<CityData, 'roads'>, lamps: Lamp[], private ground: (x: number, y: number) => number, private open: (x: number, y: number) => boolean, max = 900) {
    this.puffs = new Puffs(max); const quad = () => { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2); g.index = p.index; g.setAttribute('position', p.attributes.position); return g }, m = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...uniforms, ...this.depth }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending })
    const g = quad(); this.A = new THREE.InstancedBufferAttribute(this.puffs.a, 4); this.B = new THREE.InstancedBufferAttribute(this.puffs.b, 4); for (const q of [this.A, this.B]) q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', this.A); g.setAttribute('b', this.B); this.smoke = new THREE.Mesh(g, m(SMOKE_V, SMOKE_F, { light: { value: this.light } }, THREE.NormalBlending))
    const a: number[] = [], h: number[] = []; for (const z of [-0.65, 0.65]) { a.push(1.98, 0.64, z, 2); h.push(17) } for (const l of lamps) for (const [x, y, z] of l.heads) { a.push(x, y, z, 0); h.push(l.down ? 1.25 : 0.95); if (l.down) { a.push(x, y, z, 1); h.push(y + 0.15) } }
    const e = quad(); e.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); e.setAttribute('h', new THREE.InstancedBufferAttribute(new Float32Array(h), 1)); e.instanceCount = h.length; this.glow = new THREE.Mesh(e, m(GLOW_V, GLOW_F, { beam: shared.beam, lamps: shared.lamps, damp: this.damp, car: this.car }, THREE.AdditiveBlending)); this.glow.renderOrder = 1
    for (const o of [this.smoke, this.glow]) { o.frustumCulled = false; this.scene.add(o) }
    // a few drains that steam, spread over the carriageways
    const r = rng(77); for (const w of city.roads) for (let i = 0; i + 1 < w.l.length; i++) { const [p, q] = [w.l[i], w.l[i + 1]], t = r(), d: P2 = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; if (this.drains.length < 40 && this.drains.every((o) => Math.hypot(o[0] - d[0], o[1] - d[1]) > 75)) this.drains.push(d) }
  }
  /** `eye` is where the camera is; `haze` tells how clearly light shows in the air. */
  update(dt: number, o: { eye: THREE.Vector3; car: Car; driving: boolean; gas: number; box?: THREE.Matrix4; haze: number; wind: [number, number] }) {
    this.damp.value = o.haze; if (o.box) this.car.value.copy(o.box); if (dt <= 0) return; const { car: c, eye } = o, P = this.puffs, r = Math.random, k = this.share, wet = shared.wet.value, rain = shared.rain.value
    if (o.driving) {
      const s = Math.sin(c.yaw), q = Math.cos(c.yaw), back = (f: number): [number, number] => [-s * c.u * f, -q * c.u * f], floor = c.level
      for (let i = this.pipe.take((9 + 22 * o.gas) * k, dt); i > 0; i--) { const [x, y] = c.at(-2.28, r() < 0.5 ? 0.56 : -0.56), v = back(0.72), w = 0.7 + o.gas; P.add({ x, y: floor + 0.33, z: -y, vx: v[0] + s * w + (r() - 0.5) * 0.3, vy: 0.12 + r() * 0.2, vz: v[1] + q * w + (r() - 0.5) * 0.3, size: 0.07, grow: 0.42, alpha: 0.13 + 0.1 * o.gas, life: 1 + r() * 0.7, grey: 0.75 }) }
      const slide = c.slip > 0.2 && c.speed > 3 ? c.slip : 0, on = (n: number, f: () => void) => { for (let i = n; i > 0; i--) f() }, side = () => (r() < 0.5 ? 0.8 : -0.8)
      on(this.tyre.take(slide * (90 - 45 * Math.min(1, wet)) * k, dt), () => { const [x, y] = c.at(-1.45, side()), v = back(0.3); P.add({ x: x + (r() - 0.5) * 0.2, y: floor + 0.15, z: -y + (r() - 0.5) * 0.2, vx: v[0] + (r() - 0.5) * 1.6, vy: 0.4 + r() * 0.7, vz: v[1] + (r() - 0.5) * 1.6, size: 0.22, grow: 1.25, alpha: 0.5, life: 1.3 + r() * 1.3, grey: 0.92 }) })
      on(this.spray.take(Math.min(1, wet + rain) * Math.max(0, c.speed - 9) * 3.2 * k, dt), () => { const [x, y] = c.at(-1.5, side()), v = back(0.55); P.add({ x, y: floor + 0.12, z: -y, vx: v[0] + (r() - 0.5) * 1.4, vy: 0.7 + r() * 1.1, vz: v[1] + (r() - 0.5) * 1.4, size: 0.16, grow: 1.1, alpha: 0.12, life: 0.5 + r() * 0.4, grey: 1 }) })
    }
    const near = this.drains.filter((d) => Math.hypot(d[0] - eye.x, d[1] + eye.z) < 90); if (near.length && eye.y < 40) for (let i = this.steam.take(near.length * 5 * k, dt); i > 0; i--) { const d = near[Math.floor(r() * near.length)]; P.add({ x: d[0] + (r() - 0.5) * 0.45, y: 0, z: -d[1] + (r() - 0.5) * 0.45, vx: (r() - 0.5) * 0.2, vy: 0.65 + r() * 0.5, vz: (r() - 0.5) * 0.2, size: 0.24, grow: 0.42, alpha: 0.36, life: 2.4 + r() * 1.8, grey: 1 }) }
    if (rain > 0.02 && eye.y < 14) for (let i = this.drops.take(rain * 620 * k, dt); i > 0; i--) { const a = r() * 6.283, d = 0.8 + Math.sqrt(r()) * 13, x = eye.x + Math.cos(a) * d, y = -eye.z + Math.sin(a) * d; if (this.open(x, y)) P.add({ x, y: this.ground(x, y) + 0.004, z: -y, vx: 0, vy: 0, vz: 0, size: 0.035 + r() * 0.03, grow: 0, alpha: 0.75, life: 0.2 + r() * 0.1, grey: 2 }) }
    P.update(dt, o.wind)
  }
  /** Lays it over the picture. `depth`: distances of the finished city, or null when the target still has them itself. */
  draw(r: THREE.WebGLRenderer, c: THREE.PerspectiveCamera, depth: THREE.Texture | null) {
    const lit = shared.lamps.value > 0 || (shared.beam.value > 0 && this.damp.value > 0.01), n = this.puffs.used; this.smoke.visible = n > 0 || this.all; this.glow.visible = lit || this.all; if (!this.smoke.visible && !this.glow.visible) return
    for (const o of [this.smoke, this.glow]) { const m = o.material as THREE.ShaderMaterial; if (!!depth !== 'DEPTH' in m.defines) { if (depth) m.defines.DEPTH = 1; else delete m.defines.DEPTH; m.depthTest = !depth; m.needsUpdate = true } }
    this.depth.depthT.value = depth; this.depth.near.value = c.near; this.depth.far.value = c.far; (this.smoke.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.max(1, n); if (n) for (const q of [this.A, this.B]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * 4); q.needsUpdate = true }
    const was = r.autoClear, need = r.shadowMap.needsUpdate; r.autoClear = false; r.shadowMap.needsUpdate = false; r.render(this.scene, c); r.autoClear = was; r.shadowMap.needsUpdate = need; this.depth.depthT.value = null
  }
  dispose() { for (const o of [this.smoke, this.glow]) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } }
}
