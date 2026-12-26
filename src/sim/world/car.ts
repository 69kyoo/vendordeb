import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { FRONT, REAR, TRACK, WHEEL, type Car } from '../car'
import type { CollisionWorld } from '../collision'
import { MIRROR_LAYER } from '../mirror'
import type { Player } from '../player'
import { BODY_LAYER } from '../shadow'
/** Dull parts share one material and differ only in colour. */
const DULL: Record<string, string> = { black: '#0b0b0c', trim: '#111112', gap: '#020202', rubber: '#0c0c0d', plate: '#c9c9c4', seat: '#101011', caliper: '#c08a10', amber: '#b85a08' }
const Z = new THREE.Vector3(0, 0, 1)
/** The picture of the car: painted body, four turning wheels, lights, exhaust flames and the soft dark patch below. */
export class CarModel {
  readonly group = new THREE.Group(); private body = new THREE.Group(); private near: THREE.Mesh[] = []; private far: THREE.Mesh[] = []; private wheels: THREE.InstancedMesh[] = []; private calipers!: THREE.InstancedMesh; private flames: THREE.Mesh; private blob: THREE.Mesh
  private tail = new THREE.MeshStandardMaterial({ color: '#5a0404', roughness: 0.15, emissive: '#ff1a0a', emissiveIntensity: 0.6 }); private lamp = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff1dc', emissiveIntensity: 5 })
  private heat = { value: 0 }; private clock = { value: 0 }; /** For motion blur: the box that moves with the car. */ readonly box = { now: new THREE.Matrix4(), last: new THREE.Matrix4(), lo: new THREE.Vector3(-3.1, 0.035, -1.2), hi: new THREE.Vector3(2.35, 1.5, 1.2) }
  readonly materials: THREE.Material[] = []
  static async load(manager: THREE.LoadingManager) { return new CarModel((await new GLTFLoader(manager).loadAsync('models/car.glb')).scene) }
  private constructor(src: THREE.Group) {
    const D = THREE.DoubleSide, dull = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: D }), M: Record<string, THREE.Material> = {
      paint: new THREE.MeshPhysicalMaterial({ color: '#8f0d0b', metalness: 0.62, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.75, side: D }), glass: new THREE.MeshPhysicalMaterial({ color: '#07090a', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.72, ior: 1.52, specularIntensity: 1 }),
      rim: new THREE.MeshStandardMaterial({ color: '#8d9095', metalness: 1, roughness: 0.27, side: D }), steel: new THREE.MeshStandardMaterial({ color: '#bcbcc0', metalness: 1, roughness: 0.3, side: D }), disc: new THREE.MeshStandardMaterial({ color: '#8a8a8c', metalness: 1, roughness: 0.4, side: D }), chrome: new THREE.MeshStandardMaterial({ color: '#dcdce0', metalness: 1, roughness: 0.07, side: D }),
      lens: new THREE.MeshPhysicalMaterial({ color: '#aab2ba', metalness: 0.5, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.02 }), head: this.lamp, tail: this.tail, dull }
    const parts = (name: string) => {
      const o = src.getObjectByName(name); if (!o) throw new Error(`car.glb: ${name}`); const by = new Map<string, THREE.BufferGeometry[]>()
      o.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; const n = (m.material as THREE.Material).name.replace(/\.\d+$/, ''), g = m.geometry.clone(), key = DULL[n] ? 'dull' : n; if (DULL[n]) { const c = new THREE.Color(DULL[n]), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)) } by.set(key, [...(by.get(key) ?? []), g]) })
      return [...by].map(([k, l]) => [mergeGeometries(l)!, M[k]] as const)
    }
    for (const [name, list] of [['body', this.near], ['body_far', this.far]] as const) for (const [g, m] of parts(name)) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = m !== M.glass; if (m === M.glass) { o.castShadow = true; o.renderOrder = 1 } list.push(o); this.body.add(o) }
    for (const [g, m] of parts('wheel')) { const o = new THREE.InstancedMesh(g, m, 4); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.wheels.push(o); this.group.add(o) }
    { const [g, m] = parts('caliper')[0]; this.calipers = new THREE.InstancedMesh(g, m, 4); this.calipers.frustumCulled = false; this.group.add(this.calipers) }
    // flames: two crossed sheets behind each pipe, many times brighter than white
    const sheet = new THREE.PlaneGeometry(0.95, 0.24, 10, 1).translate(-0.475, 0, 0), F: THREE.BufferGeometry[] = []; for (const z of [-0.56, 0.56]) for (const a of [0, Math.PI / 2]) F.push(sheet.clone().rotateX(a).translate(-2.2, 0.325, z))
    this.flames = new THREE.Mesh(mergeGeometries(F)!, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: D, uniforms: { heat: this.heat, time: this.clock }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float heat,time;varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float x=1.-vUv.x,y=abs(vUv.y-.5)*2.,len=heat*(.6+.4*n(vec2(time*23.,1.)));float t=x/max(len,.01),k=n(vec2(x*7.+time*30.,vUv.y*5.))*.6+n(vec2(x*17.+time*55.,vUv.y*9.))*.4;
float w=(.42*(1.-t*.75))*(.65+.7*k),a=smoothstep(w,w*.25,y)*smoothstep(1.,.35,t)*step(t,1.);vec3 c=mix(vec3(.35,.55,1.)*1.1,vec3(1.,.42,.09),smoothstep(.02,.35,t));gl_FragColor=vec4(c*a*heat*(26.-14.*t),1.);}` })); this.flames.frustumCulled = false; this.flames.renderOrder = 3; this.body.add(this.flames)
    // the ground right below sees next to no sky
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.9).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;void main(){vec2 d=abs(p)-vec2(1.95,.62);float q=length(max(d,0.))+min(max(d.x,d.y),0.);gl_FragColor=vec4(vec3(0.),.8*(1.-smoothstep(-.35,.62,q)));}' })); this.blob.renderOrder = 1; this.blob.position.y = 0.012
    this.group.add(this.body, this.blob); this.materials = [...Object.values(M), this.flames.material as THREE.Material, this.blob.material as THREE.Material]; this.layers(false)
  }
  private driven = false; private wide = false
  /** A driven car casts its shadow into the small map that moves along, a parked one into the city's. */
  layers(driven = this.driven, wide = this.wide) {
    this.driven = driven; this.wide = wide; const L = driven ? BODY_LAYER : 0; for (const o of [...this.near, ...this.wheels, this.calipers]) o.layers.set(L); for (const o of this.far) { o.layers.set(MIRROR_LAYER); if (wide) o.layers.enable(L) } for (const o of this.wheels) o.layers.enable(MIRROR_LAYER); this.flames.layers.set(L); this.flames.layers.enable(MIRROR_LAYER)
    for (const o of [...this.near, this.calipers]) o.visible = !wide; this.blob.visible = true
  }
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private r = new THREE.Quaternion(); private v = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1); private e = new THREE.Euler()
  update(c: Car, eye: THREE.Vector3, time: number, dt: number) {
    const G = this.group, wide = Math.hypot(eye.x - c.pos[0], eye.z + c.pos[1]) > 55; if (wide !== this.wide) this.layers(this.driven, wide)
    G.position.set(c.pos[0], 0, -c.pos[1]); G.rotation.y = c.yaw + Math.PI / 2; this.body.position.y = c.level; this.body.rotation.set(c.lean, 0, c.pitch, 'YZX'); this.blob.position.y = c.level + 0.012
    ;[[FRONT, 1], [FRONT, -1], [REAR, 1], [REAR, -1]].forEach(([x, s], i) => {
      this.v.set(x, c.wheels[i] + WHEEL, -s * TRACK); this.q.setFromEuler(this.e.set(0, (i < 2 ? c.steer : 0) + (s > 0 ? 0 : Math.PI), 0)); this.calipers.setMatrixAt(i, this.m.compose(this.v, this.q, this.one)); this.q.multiply(this.r.setFromAxisAngle(Z, -c.roll * s)); this.m.compose(this.v, this.q, this.one); for (const w of this.wheels) w.setMatrixAt(i, this.m)
    }); for (const w of [...this.wheels, this.calipers]) w.instanceMatrix.needsUpdate = true
    this.heat.value += ((c.boosting ? 1 : 0) - this.heat.value) * (1 - Math.exp(-(c.boosting ? 14 : 9) * dt)); this.flames.visible = this.heat.value > 0.02; this.clock.value = time % 100; this.tail.emissiveIntensity = this.driven ? (c.braking ? 9 : 1.6) : 0.25; this.lamp.emissiveIntensity = this.driven ? 11 : 0.4
    G.updateMatrixWorld()
  }
  /** Before drawing: remembers where the car was in the last picture. */
  track() { this.box.last.copy(this.box.now); this.box.now.copy(this.group.matrixWorld); return this.box }
  get burning() { return this.heat.value }
}
export type Seat = 'chase' | 'far' | 'hood'
export const SEATS: Seat[] = ['chase', 'far', 'hood']
/** The camera behind the car. The mouse turns it; left alone it swings back behind the boot. */
export class Chase {
  seat: Seat = 'chase'; private k = 1; private at = new THREE.Vector3(); private o = new THREE.Vector3(); private high = NaN; fov = 0
  constructor(private world: CollisionWorld, private ground: (x: number, y: number) => number) {}
  cycle() { this.seat = SEATS[(SEATS.indexOf(this.seat) + 1) % SEATS.length]; this.k = 1 }
  reset() { this.k = 1; this.high = NaN }
  update(cam: THREE.PerspectiveCamera, P: Player, c: Car, dt: number) {
    const e = (k: number) => 1 - Math.exp(-k * dt); this.fov += (Math.min(16, Math.max(0, Math.abs(c.u) - 8) * 0.34) + (c.boosting ? 6 : 0) - this.fov) * e(3)
    if (P.idle > 1.1 && c.speed > 1.2) { const back = c.u < -1.5 ? 0 : 0, d = c.yaw + back - P.yaw; P.look(P.yaw + (d - Math.PI * 2 * Math.round(d / (Math.PI * 2))) * e(4.2), P.pitch + (-0.1 - P.pitch) * e(2)) }
    if (this.seat === 'hood') { const [x, y] = c.at(0.62, 0); cam.position.set(x, c.level + 1.2 + Math.sin(c.pitch) * 0.6, -y); const d = P.yaw - c.yaw; cam.rotation.set(P.pitch * 0.9 + 0.05 + c.pitch, c.yaw + d, c.lean * -0.6, 'YXZ'); return }
    const far = this.seat === 'far', back = (far ? 8.2 : 5.7) + Math.min(1.1, Math.abs(c.u) * 0.03), pitch = Math.min(0.5, P.pitch), cp = Math.cos(pitch), s = Math.sin(P.yaw), q = Math.cos(P.yaw), [x, y] = c.pos; this.high = Number.isNaN(this.high) ? c.level : this.high + (c.level - this.high) * e(6)
    this.at.set(x, this.high + (far ? 1.35 : 1.12), -y); this.o.set(s * cp * back, -Math.sin(pitch) * back + (far ? 0.5 : 0.2), q * cp * back); const l = Math.hypot(this.o.x, this.o.z), k = l > 0.01 ? Math.min(1, Math.max(0.3, (this.world.sight(x, y, this.o.x / l, -this.o.z / l, l + 0.4) - 0.4) / l)) : 1
    this.k = k < this.k ? k : this.k + (k - this.k) * e(3); cam.position.copy(this.at).addScaledVector(this.o, this.k); cam.position.y = Math.max(cam.position.y, this.ground(cam.position.x, -cam.position.z) + 0.35); cam.rotation.set(pitch, P.yaw, 0, 'YXZ')
  }
}
