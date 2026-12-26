import * as THREE from 'three'
import { MIRROR_LAYER } from './mirror'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GAITS, RISE, cycleLength, type Player } from './player'
import { JOINTS, Ragdoll, type Frame } from './ragdoll'
import type { CollisionWorld } from './collision'
import { BODY_LAYER } from './shadow'
const CLIPS = ['idle', 'walk', 'jog', 'run', 'sprint', 'sit'] as const
type Clip = (typeof CLIPS)[number]
const SPEED: Record<string, number> = { walk: GAITS[1][0], jog: GAITS[2][0], run: GAITS[3][0], sprint: GAITS[4][0] }, CYCLE: Record<string, number> = { idle: GAITS[1][1], walk: GAITS[1][1], jog: GAITS[2][1], run: GAITS[3][1], sprint: GAITS[4][1], sit: 1 }
const Y = new THREE.Vector3(0, 1, 0)
const v = () => new THREE.Vector3(), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
/** Index ranges of the head mesh: skin (0) and the hair cards with cut-out edges (1), in the order the original material groups were exported by tools/body.html. */
const HEAD: [start: number, count: number, material: number][] = [[0, 9060, 0], [9060, 708, 1], [9768, 180, 0]]
/** The bone at each point of the ragdoll. */
const BONE = ['Spine1', 'Neck', 'Head', ...['L', 'R'].flatMap((s) => ['UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0'].map((n) => `${s}_${n}`))]
/** Bones that the ragdoll turns, parents first, and the direction each one follows. */
interface Part { b: THREE.Bone; f0: THREE.Quaternion; q0: THREE.Quaternion; now: (d: Ragdoll) => [dir: THREE.Vector3, side: THREE.Vector3] }
interface Leg { thigh: THREE.Bone; calf: THREE.Bone; foot: THREE.Bone; lift: number; side: number }
/**
 * The walker's own body: a rigged, motion-captured character (Microsoft Rocketbox, MIT).
 * Gaits are blended in step with the distance walked; knees, crouching, jumps and kerbs are solved on top with two-bone IK.
 */
export class Body {
  readonly group = new THREE.Group(); private mixer: THREE.AnimationMixer; private act = {} as Record<Clip, THREE.AnimationAction>; private w: Record<Clip, number> = { idle: 1, walk: 0, jog: 0, run: 0, sprint: 0, sit: 0 }
  private bones: Record<string, THREE.Bone> = {}; private legs: Leg[] = []; private yaw = NaN; private hip = 0; private shift = new THREE.Vector2(); private air = 0; private t = 0; private turning = false
  private shown = true; private wanted = false; private fly = 0; private leanF = 0; private leanS = 0
  /** The recorded pose of every bone, before anything was solved on top of it. */ private pose: { b: THREE.Bone; p: THREE.Vector3; q: THREE.Quaternion }[] = []; private rest = new THREE.Quaternion(); private look = new THREE.Quaternion()
  /** The fallen body, and the pose it had when it began to get up. */ doll?: Ragdoll; private parts: Part[] = []; private stand: THREE.Vector3[]; private hipGap = v(); private lain?: { p: THREE.Vector3; q: THREE.Quaternion; l: THREE.Quaternion[] }
  private q1 = new THREE.Quaternion(); private q2 = new THREE.Quaternion(); private q3 = new THREE.Quaternion(); private tmp = [v(), v(), v(), v(), v(), v(), v(), v()]
  private constructor(scene: THREE.Group, clips: THREE.AnimationClip[], readonly materials: THREE.Material[], private head: { mesh: THREE.SkinnedMesh; ghost: THREE.Material; real: THREE.Material[] }, private ground: (x: number, y: number) => number) {
    const inner = scene; inner.scale.setScalar(0.01); this.group.add(inner); this.group.rotation.order = 'YXZ'
    inner.traverse((o) => { if ((o as THREE.Bone).isBone) this.bones[o.name.replace('Bip01_', '')] = o as THREE.Bone })
    this.group.updateMatrixWorld(true); this.bones.Head.getWorldQuaternion(this.rest); this.stand = this.joints(); for (const b of Object.values(this.bones)) this.pose.push({ b, p: b.position.clone(), q: b.quaternion.clone() })
    this.mixer = new THREE.AnimationMixer(inner); for (const n of CLIPS) { const a = (this.act[n] = this.mixer.clipAction(clips.find((c) => c.name === n)!)); a.timeScale = 0; a.enabled = true; a.setEffectiveWeight(n === 'idle' ? 1 : 0); a.play() }
    for (const [s, side] of [['L', 1], ['R', -1]] as const) this.legs.push({ thigh: this.bones[`${s}_Thigh`], calf: this.bones[`${s}_Calf`], foot: this.bones[`${s}_Foot`], lift: 0, side })
  }
  static async load(manager: THREE.LoadingManager, ground: (x: number, y: number) => number) {
    const T = new THREE.TextureLoader(manager), [g, map, nor, hMap, hNor, hair] = await Promise.all([new GLTFLoader(manager).loadAsync('models/body.glb'), T.loadAsync('models/body_diff.jpg'), T.loadAsync('models/body_nor.jpg'), T.loadAsync('models/head_diff.jpg'), T.loadAsync('models/head_nor.jpg'), T.loadAsync('models/hair.webp')])
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = nor.anisotropy = 8; hMap.colorSpace = hair.colorSpace = THREE.SRGBColorSpace; hMap.anisotropy = hNor.anisotropy = hair.anisotropy = 8
    hair.repeat.set(1, 2); hair.offset.set(0, -1) // the picture holds only the used upper half of the original
    const cloth = new THREE.MeshPhysicalMaterial({ map, normalMap: nor, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.86, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#8a8478') }), ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    // same features as the clothes, so that both use one shader program
    const skin = new THREE.MeshPhysicalMaterial({ map: hMap, normalMap: hNor, roughness: 0.68, sheen: 0.15, sheenRoughness: 0.5, sheenColor: new THREE.Color('#a0584a') }), locks = new THREE.MeshStandardMaterial({ map: hair, color: new THREE.Color(1.7, 1.65, 1.6), roughness: 0.72, alphaTest: 0.4, side: THREE.DoubleSide }), real = [skin, locks]; let hm!: THREE.SkinnedMesh
    g.scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; const head = m.name === 'head'; if (head) { hm = m; for (const [a, n, k] of HEAD) m.geometry.addGroup(a, n, k) } m.material = head ? [...real, ghost] : cloth; m.castShadow = true; m.receiveShadow = !head; m.frustumCulled = false; m.layers.set(BODY_LAYER); m.layers.enable(MIRROR_LAYER) })
    return new Body(g.scene as unknown as THREE.Group, g.animations, [cloth, ghost, ...real], { mesh: hm, ghost, real }, ground)
  }
  /** Shows the real head for outside views; from the inside it only casts a shadow. */
  face(on: boolean) { this.wanted = on }
  /** The mirror picture always shows the real head. */ whole(on: boolean) { if (!this.shown) this.head.mesh.material = on ? this.head.real : this.head.ghost }
  /** After a jump to another place: faces the new way at once. */ snap() { this.yaw = NaN }

  /** Rotates a bone around a world-space axis. */
  private turn(b: THREE.Object3D, axis: THREE.Vector3, a: number) { this.q3.setFromAxisAngle(axis, a); this.world(b, this.q3) }
  private world(b: THREE.Object3D, q: THREE.Quaternion) { b.parent!.getWorldQuaternion(this.q2); this.q1.copy(this.q2).invert().multiply(q).multiply(this.q2); b.quaternion.premultiply(this.q1); b.updateMatrixWorld(true) }
  private at(b: THREE.Object3D, o: THREE.Vector3) { return o.setFromMatrixPosition(b.matrixWorld) }
  private joints() { return JOINTS.map((_, i) => { const b = this.bones[BONE[i]], o = this.at(b, v()); return i === 2 ? o.add(this.at(this.bones.Neck, v()).sub(o).multiplyScalar(-1.5)) : o }) }
  /** The body goes limp in the pose it has now. The caller sets it moving. */
  collapse(world: CollisionWorld) {
    this.group.updateMatrixWorld(true); const d = (this.doll = new Ragdoll(this.joints(), this.stand, world, this.ground)), B = this.bones, along = (a: number, b: number) => (r: Ragdoll) => v().copy(r.p[b]).sub(r.p[a]), limb = (r: Ragdoll, a: number) => v().crossVectors(r.face[a], v().copy(r.p[a + 1]).sub(r.p[a]).normalize()); this.lain = undefined; this.parts = []
    const add = (name: string, now: Part['now']) => { const b = B[name]; this.parts.push({ b, now, f0: this.basis(...now(d), new THREE.Quaternion()).invert(), q0: b.getWorldQuaternion(new THREE.Quaternion()) }) }, trunk = (k: 'hips' | 'chest') => (r: Ragdoll): [THREE.Vector3, THREE.Vector3] => { const F: Frame = r[k]; return [v().copy(F.up), v().copy(F.left)] }
    add('Pelvis', trunk('hips')); add('Spine1', trunk('chest')); add('Head', (r) => [along(1, 2)(r), v().copy(r.chest.left)])
    for (const [s, n] of [['L', 3], ['R', 10]] as const) for (const [a, l] of [[n, ['UpperArm', 'Forearm']], [n + 3, ['Thigh', 'Calf', 'Foot']]] as const) l.forEach((name, i) => add(`${s}_${name}`, (r) => [along(a + i, a + i + 1)(r), limb(r, a)]))
    this.hipGap.copy(this.at(B.Pelvis, v())).sub(d.middle).applyQuaternion(this.basis(...trunk('hips')(d), this.q1).invert()); return d
  }
  /** Rotation with y along `dir` and x as close to `side` as it can be. */
  private basis(dir: THREE.Vector3, side: THREE.Vector3, o: THREE.Quaternion) { dir.normalize(); side.addScaledVector(dir, -side.dot(dir)); if (side.lengthSq() < 1e-8) side.set(dir.y, -dir.x, 0.001); side.normalize(); return o.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, dir, v().crossVectors(side, dir))) }
  private toWorld(b: THREE.Object3D, p: THREE.Vector3 | undefined, q: THREE.Quaternion) { if (p) b.position.copy(b.parent!.worldToLocal(this.tmp[0].copy(p))); b.parent!.getWorldQuaternion(this.q2); b.quaternion.copy(this.q2.invert()).multiply(q); b.updateMatrixWorld(true) }
  /** Lays the skeleton over the points of the ragdoll. */
  private flop(p: Player) {
    const d = this.doll!, G = this.group, q = new THREE.Quaternion(); G.position.set(p.pos[0], p.level, -p.pos[1]); G.updateMatrixWorld(true)
    this.parts.forEach(({ b, f0, q0, now }, i) => { q.copy(this.basis(...now(d), this.q3)); const at = i ? undefined : v().copy(this.hipGap).applyQuaternion(q).add(d.middle); this.toWorld(b, at, q.multiply(f0).multiply(q0)) })
    this.lain = { p: this.at(this.bones.Pelvis, v()), q: this.bones.Pelvis.getWorldQuaternion(new THREE.Quaternion()), l: this.pose.map((o) => o.b.quaternion.clone()) }
    // on the back the body sits up towards its feet, on the belly it pushes itself up towards its head
    const a = v().copy(d.chest.up).multiplyScalar(d.supine ? -1 : 1); this.yaw = Math.hypot(a.x, a.z) > 0.2 ? Math.atan2(-a.x, -a.z) : p.yaw; this.hip = this.air = 0; this.shift.set(0, 0); for (const l of this.legs) l.lift = 0
  }
  /** Getting up: from the pose on the ground over a crouch to the feet. */
  private raise(left: number) {
    const l = this.lain!, x = 1 - left / RISE, k = x * x * (3 - 2 * x), h = this.bones.Pelvis, at = this.at(h, v()), q = h.getWorldQuaternion(new THREE.Quaternion())
    this.pose.forEach((o, i) => { if (o.b !== h) o.b.quaternion.copy(this.q3.copy(l.l[i]).slerp(o.b.quaternion, k)) }); this.group.updateMatrixWorld(true); this.toWorld(h, v().copy(l.p).lerp(at, k), this.q3.copy(l.q).slerp(q, k))
    // no foot or hand through the ground on the way
    let deep = 0; for (const [n, r] of [['L_Foot', 0.07], ['R_Foot', 0.07], ['L_Toe0', 0.02], ['R_Toe0', 0.02], ['L_Hand', 0.03], ['R_Hand', 0.03], ['Head', 0.1]] as const) { const o = this.at(this.bones[n], this.tmp[1]); deep = Math.max(deep, this.ground(o.x, -o.z) + r - o.y) } if (deep > 0) { this.group.position.y += Math.min(deep, 0.4) * Math.min(1, (1 - x) * 6); this.group.updateMatrixWorld(true) }
  }
  update(p: Player, dt: number) {
    const B = this.bones, vel = p.vel, sp = (p.gait as string) === 'fly' ? 0 : p.speed, s = Math.sin(p.yaw), c = Math.cos(p.yaw), fwd = -s * vel.x + c * vel.y, rgt = c * vel.x + s * vel.y; this.t += dt
    // until the first real frame the head carries every material, so that the loading screen compiles them all
    if (dt > 0 && this.shown !== this.wanted) { this.shown = this.wanted; const h = this.head; h.mesh.material = this.shown ? h.real : h.ghost; h.mesh.receiveShadow = this.shown }
    if (p.limp && this.doll) { this.flop(p); return } if (p.rise <= 0) this.doll = this.lain = undefined
    const flying = (p.gait as string) === 'fly'; this.fly += ((flying ? 1 : 0) - this.fly) * damp(flying ? 5 : 11, dt); if (this.fly < 0.002) this.fly = 0
    // the body follows the view; standing still it only turns once the head has turned far enough
    if (Number.isNaN(this.yaw)) this.yaw = p.yaw
    const goal = p.seat ? p.seat.yaw : p.yaw, off = wrap(goal - this.yaw), walking = p.speed > 0.3 || p.sit > 0; if (walking || Math.abs(off) > 0.75) this.turning = true; else if (Math.abs(off) < 0.03) this.turning = false
    const down = Math.max(0, -p.pitch); if (p.rise > 0) this.yaw += off * damp(3, dt); else if (this.turning || down > 0.5) this.yaw += off * damp(walking ? 16 : down > 0.5 ? 14 : 7, dt); const left = wrap(goal - this.yaw); if (Math.abs(left) > 1 && p.rise <= 0) this.yaw = goal - Math.sign(left)
    // hips point where the feet go: sideways steps turn them, walking backwards plays the gait in reverse
    let dir = sp > 0.25 ? Math.atan2(rgt, fwd) : 0; if (Math.abs(dir) > 1.75) dir = wrap(dir + Math.PI); dir = Math.max(-1.15, Math.min(1.15, dir)); this.hip += (dir - this.hip) * damp(10, dt)
    // blend weights by speed
    const want: Record<Clip, number> = { idle: 0, walk: 0, jog: 0, run: 0, sprint: 0, sit: 0 }, order: Clip[] = ['walk', 'jog', 'run', 'sprint'], g = p.crouch > 0.3 ? Math.min(sp, SPEED.walk) : sp
    if (p.seat || p.sit > 0.5) want.sit = 1; else if (g < 0.9) { want.walk = g / 0.9; want.idle = 1 - want.walk } else if (g <= SPEED.walk) want.walk = 1; else for (let i = 1; i < 4; i++) if (g <= SPEED[order[i]] || i === 3) { const k = Math.min(1, (g - SPEED[order[i - 1]]) / (SPEED[order[i]] - SPEED[order[i - 1]])); want[order[i - 1]] = 1 - k; want[order[i]] = k; break }
    const e = damp(want.sit ? 6 : 12, dt); let cyc = 0, sum = 0; for (const n of CLIPS) { this.w[n] += (want[n] - this.w[n]) * e; const a = this.act[n], D = a.getClip().duration, u = p.phase - Math.floor(p.phase); a.setEffectiveWeight(this.w[n]); a.time = n === 'idle' || n === 'sit' ? (this.t % D) : u * D; if (n !== 'sit') { cyc += CYCLE[n] * this.w[n]; sum += this.w[n] } }
    // three.js leaves a bone alone while its recorded value stays the same, as it does in the air: without going back to the recorded pose, every turn below would add to the last frame's
    for (const o of this.pose) { o.b.position.copy(o.p); o.b.quaternion.copy(o.q) } this.mixer.update(0); for (const o of this.pose) { o.p.copy(o.b.position); o.q.copy(o.b.quaternion) }
    const G = this.group; G.position.set(p.pos[0], p.level, -p.pos[1]); G.rotation.set(0, this.yaw + Math.PI - this.hip, 0); G.updateMatrixWorld(true)
    const F = this.tmp[6].set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), R = this.tmp[7].set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)) // facing and right in world space
    // remember where the recorded step puts the ankles
    const hips = this.at(B.Pelvis, v()), ank = this.legs.map((l) => this.at(l.foot, v())), rotF = this.legs.map((l) => l.foot.getWorldQuaternion(new THREE.Quaternion()))
    // upper body
    if (Math.abs(this.hip) > 0.01) { this.turn(B.Spine1, Y, -this.hip * 0.55); this.turn(B.Spine2, Y, -this.hip * 0.4) }
    const bend = (0.62 - 0.95 * p.slide) * p.crouch + 0.1 * Math.min(1.2, down) + Math.max(0, p.dip) * 1.1; if (bend > 0.002) for (const n of ['Spine1', 'Spine2']) this.turn(B[n], R, -bend * 0.5)
    if (p.crouch > 0.01) { this.turn(B.L_UpperArm, R, bend * 0.9 + 0.38 * p.crouch); this.turn(B.R_UpperArm, R, bend * 0.9 + 0.3 * p.crouch) } // arms hang in front of a bent torso
    this.air += ((p.grounded || p.airTime < 0.05 ? 0 : 1) - this.air) * damp(p.grounded ? 16 : 11, dt)
    if (this.air > 0.01) { const jump = this.shown ? -0.42 : 0.42, a = (jump + (-0.26 - 0.05 * Math.sin(this.t * 1.7) - jump) * this.fly) * this.air; this.turn(B.L_UpperArm, F, -a); this.turn(B.R_UpperArm, F, a) }
    // lower the hips for crouching and landing, then put the feet back with IK
    const drop = 0.47 * p.crouch + 0.2 * p.slide + Math.max(0, p.dip) * 0.95; if (drop > 0.001) { B.Pelvis.parent!.position.y -= drop * 100; B.Pelvis.parent!.updateMatrixWorld(true) }
    const seated = this.w.sit, stride = sum > 0.05 && sp > 0.2 ? Math.min(1.16, (cycleLength(sp) * (1 - p.crouch * 0.3)) / (cyc / sum)) : 1
    this.legs.forEach((l, i) => {
      const t = ank[i]; t.x = hips.x + (t.x - hips.x) * stride; t.z = hips.z + (t.z - hips.z) * stride
      const gh = p.grounded && seated < 0.3 ? Math.max(-0.16, Math.min(0.2, this.ground(t.x, -t.z) - p.level)) : 0; l.lift += (gh - l.lift) * damp(18, dt); t.y += l.lift
      const air = this.air * (1 - this.fly); if (air > 0.01) { const up = l.side > 0 ? 0.3 : 0.17, f = l.side > 0 ? 0.2 : -0.16; t.y += (up - Math.max(0, t.y - G.position.y - 0.12) * 0.7) * air; t.addScaledVector(F, f * air) }
      if (p.crouch > 0.01) t.addScaledVector(R, -l.side * 0.05 * p.crouch).addScaledVector(F, l.side * 0.09 * p.crouch * (1 - Math.min(1, sp)))
      if (p.slide > 0.01) { const o = l.side > 0 ? 0.74 : 0.4; this.tmp[5].set(hips.x, G.position.y + (l.side > 0 ? 0.13 : 0.1), hips.z).addScaledVector(F, o).addScaledVector(R, -l.side * 0.11); t.lerp(this.tmp[5], p.slide) }
      if (seated < 0.5) this.solve(l, t, F, rotF[i])
    })
    // flying: the body leans into the movement, the legs hang loose and sway a little
    const lf = Math.max(-0.22, Math.min(0.85, fwd * 0.045)), ls = Math.max(-0.3, Math.min(0.3, rgt * 0.025)); this.leanF += (lf * this.fly - this.leanF) * damp(4, dt); this.leanS += (ls * this.fly - this.leanS) * damp(4, dt)
    if (this.fly > 0) {
      const w = this.fly, sway = Math.sin(this.t * 1.3) * 0.05; this.turn(B.Pelvis, R, -this.leanF); this.turn(B.Pelvis, F, this.leanS)
      this.legs.forEach((l) => { const a = l.side > 0, k = 1 - Math.min(1, Math.abs(this.leanF)) * 0.7; this.turn(l.thigh, R, ((a ? 0.42 : 0.1) * k + (a ? sway : -sway)) * w); this.turn(l.calf, R, -((a ? 0.75 : 0.38) * k + 0.08 - sway) * w); this.turn(l.foot, R, -0.45 * w) })
    }
    // seen from outside, the head faces exactly where the camera looks, as far as a neck can turn; the neck takes part of the way
    if (this.shown) {
      const yaw = this.yaw + Math.max(-1.25, Math.min(1.25, wrap(p.yaw - this.yaw))), up = Math.max(-0.95, Math.min(0.95, p.pitch)), side = this.tmp[5].set(Math.cos(yaw), 0, -Math.sin(yaw))
      this.look.setFromAxisAngle(side, up).multiply(this.q3.setFromAxisAngle(Y, yaw + Math.PI)).multiply(this.rest)
      for (const [b, k] of [[B.Neck, 0.4], [B.Head, 1]] as const) { B.Head.getWorldQuaternion(this.q2); this.q3.copy(this.look).multiply(this.q2.invert()); if (this.q3.w < 0) this.q3.set(-this.q3.x, -this.q3.y, -this.q3.z, -this.q3.w); this.q1.identity(); this.q3.slerp(this.q1, 1 - k); this.world(b, this.q3) }
    }
    // keep the neck under the eyes without copying every sway of the recording
    const neck = this.at(B.Neck, this.tmp[0]), gap = 0.1 + 0.085 * Math.min(1.3, down) + 0.05 * p.crouch, nx = p.pos[0] + F.x * -gap - neck.x, nz = -p.pos[1] + F.z * -gap - neck.z, k = dt ? damp(9, dt) : 1; this.shift.x += (nx - this.shift.x) * k; this.shift.y += (nz - this.shift.y) * k
    G.position.x += this.shift.x; G.position.z += this.shift.y; if (p.sit > 0) G.position.y += 0.02 * p.sit; G.updateMatrixWorld(true); if (p.rise > 0 && this.lain) this.raise(p.rise)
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
  /** Where the face points, for the tests. */ gaze() { const q = this.bones.Head.getWorldQuaternion(new THREE.Quaternion()).multiply(this.rest.clone().invert()); return v().set(0, 0, 1).applyQuaternion(q) }
  /** Ankle positions, for the tests. */ feet() { return this.legs.map((l) => this.at(l.foot, v()).toArray()) }
}
