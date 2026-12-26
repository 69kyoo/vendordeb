import * as THREE from 'three'
import { BOUNDS } from './bounds'
import { shared } from './materials'
/** Size of the box of falling drops that goes with the camera. */
const BOX = '26.,15.,26.'
/**
 * Falling rain, worked out on the graphics card alone: every drop has a fixed place in a box that repeats without end, so walking and
 * driving pass through it. Drawn over the finished picture, because averaging frames would wipe such thin, quick streaks away.
 */
export class Rain {
  private scene = new THREE.Scene(); private mesh: THREE.Mesh; private last = new THREE.Vector3(); private m: THREE.ShaderMaterial; share = 1; /** Draws it even when it is dry, to get it compiled. */ all = false; readonly tint = new THREE.Color()
  private u = { depthT: { value: null as THREE.Texture | null }, near: { value: 0.1 }, far: { value: 1000 }, high: { value: new THREE.Vector2() }, fall: { value: new THREE.Vector3() }, slide: { value: new THREE.Vector3() }, way: { value: new THREE.Vector3() }, tint: { value: this.tint }, shadeT: shared.shadeT, rain: shared.rain }
  constructor(private max = 15000) {
    const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 1), s = new Float32Array(max * 3); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 3))
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec3 seed;uniform vec3 way,slide;uniform vec2 high;uniform sampler2D shadeT;varying float x,z,v;
void main(){vec3 B=vec3(${BOX}),o=mod(seed*B+way*(.85+.3*fract(seed.x*17.3))-cameraPosition,B)-B*.5,P=cameraPosition+o;P.y+=2.;vec2 m=vec2((P.x-(${BOUNDS.x0.toFixed(1)}))/${(BOUNDS.x1 - BOUNDS.x0).toFixed(1)},(-P.z-(${BOUNDS.y0.toFixed(1)}))/${(BOUNDS.y1 - BOUNDS.y0).toFixed(1)});
float roof=P.y<6.&&all(greaterThan(m,vec2(0.)))&&all(lessThan(m,vec2(1.)))?step(textureLod(shadeT,m,0.).r,.3):0.;vec4 a=viewMatrix*vec4(P,1.),b=viewMatrix*vec4(P+slide,1.);z=-a.z;x=position.x;
vec2 d=normalize(b.xy/max(-b.z,.05)-a.xy/max(-a.z,.05)+vec2(1e-6,1e-6));vec4 q=mix(a,b,position.y+.5);float one=2.*-q.z/(projectionMatrix[1][1]*high.y),w=max(.0022,one*.75);v=min(1.,.0022/w*1.6)*smoothstep(.5,1.6,z)*smoothstep(13.,8.,z);
q.xy+=vec2(-d.y,d.x)*x*w;gl_Position=roof>.5||a.z>-.4||b.z>-.4?vec4(2.,2.,2.,1.):projectionMatrix*q;}`,
      fragmentShader: `uniform vec3 tint;varying float x,z,v;
#ifdef DEPTH
uniform highp sampler2D depthT;uniform float near,far;uniform vec2 high;
#endif
void main(){float a=(1.-x*x)*v*.5;
#ifdef DEPTH
float q=texture2D(depthT,gl_FragCoord.xy/high).r;if(near*far/(far-q*(far-near))<z)discard;
#endif
gl_FragColor=vec4(tint,a);}` })
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.scene.add(this.mesh)
  }
  /** `wind`: metres per second east and south. */
  draw(r: THREE.WebGLRenderer, c: THREE.PerspectiveCamera, depth: THREE.Texture | null, dt: number, wind: [number, number]) {
    const U = this.u, k = shared.rain.value, still = this.last.distanceToSquared(c.position) > 16 || dt <= 0, vx = still ? 0 : (c.position.x - this.last.x) / dt, vy = still ? 0 : (c.position.y - this.last.y) / dt, vz = still ? 0 : (c.position.z - this.last.z) / dt; this.last.copy(c.position)
    U.fall.value.set(wind[0], -8.5, wind[1]); U.way.value.addScaledVector(U.fall.value, dt); const w = U.way.value; w.set(w.x % 2600, w.y % 1500, w.z % 2600); if (k <= 0.01 && !this.all) return
    // a streak is the way a drop moves past the camera within a fiftieth of a second
    U.slide.value.set(wind[0] - vx, -8.5 - vy, wind[1] - vz).multiplyScalar(-0.021).clampLength(0, 0.7); r.getDrawingBufferSize(U.high.value); U.near.value = c.near; U.far.value = c.far; U.depthT.value = depth
    if (!!depth !== 'DEPTH' in this.m.defines) { if (depth) this.m.defines.DEPTH = 1; else delete this.m.defines.DEPTH; this.m.depthTest = !depth; this.m.needsUpdate = true }
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.max(1, Math.round(this.max * this.share * k)); const was = r.autoClear, need = r.shadowMap.needsUpdate; r.autoClear = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(null); r.render(this.scene, c); r.autoClear = was; r.shadowMap.needsUpdate = need; U.depthT.value = null
  }
  dispose() { this.mesh.geometry.dispose(); this.m.dispose() }
}
