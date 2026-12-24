import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GAITS, cycleLength, type Player } from './player'
import { BODY_LAYER } from './shadow'
const CLIPS = ['idle', 'walk', 'jog', 'run', 'sprint', 'sit'] as const
type Clip = (typeof CLIPS)[number]
const SPEED: Record<string, number> = { walk: GAITS[1][0], jog: GAITS[2][0], run: GAITS[3][0], sprint: GAITS[4][0] }, CYCLE: Record<string, number> = { idle: GAITS[1][1], walk: GAITS[1][1], jog: GAITS[2][1], run: GAITS[3][1], sprint: GAITS[4][1], sit: 1 }
const Y = new THREE.Vector3(0, 1, 0)
const v = () => new THREE.Vector3(), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
interface Leg { thigh: THREE.Bone; calf: THREE.Bone; foot: THREE.Bone; lift: number; side: number }
/**
 * The walker's own body: a rigged, motion-captured character (Microsoft Rocketbox, MIT).
 * Gaits are blended in step with the distance walked; knees, crouching, jumps and kerbs are solved on top with two-bone IK.
 */
export class Body {
  readonly group = new THREE.Group(); private mixer: THREE.AnimationMixer; private act = {} as Record<Clip, THREE.AnimationAction>; private w: Record<Clip, number> = { idle: 1, walk: 0, jog: 0, run: 0, sprint: 0, sit: 0 }
  private bones: Record<string, THREE.Bone> = {}; private legs: Leg[] = []; private yaw = NaN; private hip = 0; private shift = new THREE.Vector2(); private air = 0; private t = 0; private turning = false
  private q1 = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private q3 = new THREE.Quaternion(); private tmp = [v(), v(), v(), v(), v(), v(), v(), v()]
  private constructor(scene: THREE.Group, clips: THREE.AnimationClip[], readonly materials: THREE.Material[], private ground: (x: number, y: number) => number) {
    const inner = scene; inner.scale.setScalar(0.01); this.group.add(inner); this.group.rotation.order = 'YXZ'
    inner.traverse((o) => { if ((o as THREE.Bone).isBone) this.bones[o.name.replace('Bip01_', '')] = o as THREE.Bone })
    this.mixer = new THREE.AnimationMixer(inner); for (const n of CLIPS) { const a = (this.act[n] = this.mixer.clipAction(clips.find((c) => c.name === n)!)); a.timeScale = 0; a.enabled = true; a.setEffectiveWeight(n === 'idle' ? 1 : 0); a.play() }
    for (const [s, side] of [['L', 1], ['R', -1]] as const) this.legs.push({ thigh: this.bones[`${s}_Thigh`], calf: this.bones[`${s}_Calf`], foot: this.bones[`${s}_Foot`], lift: 0, side })
  }
  static async load(manager: THREE.LoadingManager, ground: (x: number, y: number) => number) {
    const T = new THREE.TextureLoader(manager), [g, map, nor] = await Promise.all([new GLTFLoader(manager).loadAsync('models/body.glb'), T.loadAsync('models/body_diff.jpg'), T.loadAsync('models/body_nor.jpg')])
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = nor.anisotropy = 8
    const cloth = new THREE.MeshPhysicalMaterial({ map, normalMap: nor, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.86, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#8a8478') }), ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    g.scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; const head = m.name === 'head'; m.material = head ? ghost : cloth; m.castShadow = true; m.receiveShadow = !head; m.frustumCulled = false; m.layers.set(BODY_LAYER) })
    return new Body(g.scene as unknown as THREE.Group, g.animations, [cloth, ghost], ground)
  }
  /** Rotates a bone around a world-space axis. */
  private turn(b: THREE.Object3D, axis: THREE.Vector3, a: number) { this.q3.setFromAxisAngle(axis, a); this.world(b, this.q3) }
  private world(b: THREE.Object3D, q: THREE.Quaternion) { b.parent!.getWorldQuaternion(this.q2); this.q1.copy(this.q2).invert().multiply(q).multiply(this.q2); b.quaternion.premultiply(this.q1); b.updateMatrixWorld(true) }
  private at(b: THREE.Object3D, o: THREE.Vector3) { return o.setFromMatrixPosition(b.matrixWorld) }
  update(p: Player, dt: number) {
    const B = this.bones, vel = p.vel, sp = p.speed, s = Math.sin(p.yaw), c = Math.cos(p.yaw), fwd = -s * vel.x + c * vel.y, rgt = c * vel.x + s * vel.y; this.t += dt
    // the body follows the view; standing still it only turns once the head has turned far enough
    if (Number.isNaN(this.yaw)) this.yaw = p.yaw
    const goal = p.seat ? p.seat.yaw : p.yaw, off = wrap(goal - this.yaw), walking = sp > 0.3 || p.sit > 0; if (walking || Math.abs(off) > 0.75) this.turning = true; else if (Math.abs(off) < 0.03) this.turning = false
    const down = Math.max(0, -p.pitch); if (this.turning || down > 0.5) this.yaw += off * damp(walking ? 16 : down > 0.5 ? 14 : 7, dt); const left = wrap(goal - this.yaw); if (Math.abs(left) > 1) this.yaw = goal - Math.sign(left)
    // hips point where the feet go: sideways steps turn them, walking backwards plays the gait in reverse
    let dir = sp > 0.25 ? Math.atan2(rgt, fwd) : 0; if (Math.abs(dir) > 1.75) dir = wrap(dir + Math.PI); dir = Math.max(-1.15, Math.min(1.15, dir)); this.hip += (dir - this.hip) * damp(10, dt)
    // blend weights by speed
    const want: Record<Clip, number> = { idle: 0, walk: 0, jog: 0, run: 0, sprint: 0, sit: 0 }, order: Clip[] = ['walk', 'jog', 'run', 'sprint'], g = p.crouch > 0.3 ? Math.min(sp, SPEED.walk) : sp
    if (p.seat || p.sit > 0.5) want.sit = 1; else if (g < 0.9) { want.walk = g / 0.9; want.idle = 1 - want.walk } else if (g <= SPEED.walk) want.walk = 1; else for (let i = 1; i < 4; i++) if (g <= SPEED[order[i]] || i === 3) { const k = Math.min(1, (g - SPEED[order[i - 1]]) / (SPEED[order[i]] - SPEED[order[i - 1]])); want[order[i - 1]] = 1 - k; want[order[i]] = k; break }
    const e = damp(want.sit ? 6 : 12, dt); let cyc = 0, sum = 0; for (const n of CLIPS) { this.w[n] += (want[n] - this.w[n]) * e; const a = this.act[n], D = a.getClip().duration, u = p.phase - Math.floor(p.phase); a.setEffectiveWeight(this.w[n]); a.time = n === 'idle' || n === 'sit' ? (this.t % D) : u * D; if (n !== 'sit') { cyc += CYCLE[n] * this.w[n]; sum += this.w[n] } }
    this.mixer.update(0)
    const G = this.group; G.position.set(p.pos[0], p.level, -p.pos[1]); G.rotation.set(0, this.yaw + Math.PI - this.hip, 0); G.updateMatrixWorld(true)
    const F = this.tmp[6].set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), R = this.tmp[7].set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)) // facing and right in world space
    // remember where the recorded step puts the ankles
    const hips = this.at(B.Pelvis, v()), ank = this.legs.map((l) => this.at(l.foot, v())), rotF = this.legs.map((l) => l.foot.getWorldQuaternion(new THREE.Quaternion()))
    // upper body
    if (Math.abs(this.hip) > 0.01) { this.turn(B.Spine1, Y, -this.hip * 0.55); this.turn(B.Spine2, Y, -this.hip * 0.4) }
    const bend = (0.62 - 0.95 * p.slide) * p.crouch + 0.1 * Math.min(1.2, down) + Math.max(0, p.dip) * 1.1; if (bend > 0.002) for (const n of ['Spine1', 'Spine2']) this.turn(B[n], R, -bend * 0.5)
    if (p.crouch > 0.01) { this.turn(B.L_UpperArm, R, bend * 0.9 + 0.38 * p.crouch); this.turn(B.R_UpperArm, R, bend * 0.9 + 0.3 * p.crouch) } // arms hang in front of a bent torso
    this.air += ((p.grounded || p.airTime < 0.05 ? 0 : 1) - this.air) * damp(p.grounded ? 16 : 11, dt)
    if (this.air > 0.01) { this.turn(B.L_UpperArm, F, -0.42 * this.air); this.turn(B.R_UpperArm, F, 0.42 * this.air) }
    // lower the hips for crouching and landing, then put the feet back with IK
    const drop = 0.47 * p.crouch + 0.2 * p.slide + Math.max(0, p.dip) * 0.95; if (drop > 0.001) { B.Pelvis.parent!.position.y -= drop * 100; B.Pelvis.parent!.updateMatrixWorld(true) }
    const seated = this.w.sit, stride = sum > 0.05 && sp > 0.2 ? Math.min(1.16, (cycleLength(sp) * (1 - p.crouch * 0.3)) / (cyc / sum)) : 1
    this.legs.forEach((l, i) => {
      const t = ank[i]; t.x = hips.x + (t.x - hips.x) * stride; t.z = hips.z + (t.z - hips.z) * stride
      const gh = p.grounded && seated < 0.3 ? Math.max(-0.16, Math.min(0.2, this.ground(t.x, -t.z) - p.level)) : 0; l.lift += (gh - l.lift) * damp(18, dt); t.y += l.lift
      if (this.air > 0.01) { const up = l.side > 0 ? 0.3 : 0.17, f = l.side > 0 ? 0.2 : -0.16; t.y += (up - Math.max(0, t.y - G.position.y - 0.12) * 0.7) * this.air; t.addScaledVector(F, f * this.air) }
      if (p.crouch > 0.01) t.addScaledVector(R, -l.side * 0.05 * p.crouch).addScaledVector(F, l.side * 0.09 * p.crouch * (1 - Math.min(1, sp)))
      if (p.slide > 0.01) { const o = l.side > 0 ? 0.74 : 0.4; this.tmp[5].set(hips.x, G.position.y + (l.side > 0 ? 0.13 : 0.1), hips.z).addScaledVector(F, o).addScaledVector(R, -l.side * 0.11); t.lerp(this.tmp[5], p.slide) }
      if (seated < 0.5) this.solve(l, t, F, rotF[i])
    })
    // keep the neck under the eyes without copying every sway of the recording
    const neck = this.at(B.Neck, this.tmp[0]), gap = 0.1 + 0.085 * Math.min(1.3, down) + 0.05 * p.crouch, nx = p.pos[0] + F.x * -gap - neck.x, nz = -p.pos[1] + F.z * -gap - neck.z, k = dt ? damp(9, dt) : 1; this.shift.x += (nx - this.shift.x) * k; this.shift.y += (nz - this.shift.y) * k
    G.position.x += this.shift.x; G.position.z += this.shift.y; if (p.sit > 0) G.position.y += 0.02 * p.sit; G.updateMatrixWorld(true)
  }
  /** Two-bone IK: thigh and calf reach the ankle target, the knee bends towards `F`. */
  private solve(l: Leg, target: THREE.Vector3, F: THREE.Vector3, footRot: THREE.Quaternion) {
    const [, H, K, A, D, P] = this.tmp; this.at(l.thigh, H); this.at(l.calf, K); this.at(l.foot, A); if (A.distanceToSquared(target) < 1e-7) return
    const a = H.distanceTo(K), b = K.distanceTo(A); D.copy(target).sub(H); const len = Math.min(a + b - 0.002, Math.max(0.12, D.length())); D.normalize()
    P.copy(K).sub(H).addScaledVector(F, 0.12); P.addScaledVector(D, -P.dot(D)).normalize(); const x = (a * a - b * b + len * len) / (2 * len), y = Math.sqrt(Math.max(0, a * a - x * x))
    const nk = v().copy(H).addScaledVector(D, x).addScaledVector(P, y), na = v().copy(H).addScaledVector(D, len)
    this.q3.setFromUnitVectors(K.sub(H).normalize(), v().copy(nk).sub(H).normalize()); this.world(l.thigh, this.q3); this.at(l.calf, K); this.at(l.foot, A); this.q3.setFromUnitVectors(A.sub(K).normalize(), na.sub(K).normalize()); this.world(l.calf, this.q3)
    l.calf.getWorldQuaternion(this.q2); l.foot.quaternion.copy(this.q2.invert().multiply(footRot)); l.foot.updateMatrixWorld(true)
  }
  /** Ankle positions, for the tests. */ feet() { return this.legs.map((l) => this.at(l.foot, v()).toArray()) }
}
