import * as THREE from 'three'
import type { CollisionWorld } from './collision'
/** Points of the body, in this order: three of the trunk, then seven of the left and seven of the right side. */
export const JOINTS = ['waist', 'neck', 'head', 'shL', 'elL', 'haL', 'hiL', 'knL', 'anL', 'toL', 'shR', 'elR', 'haR', 'hiR', 'knR', 'anR', 'toR'] as const
const [WAIST, NECK, HEAD] = [0, 1, 2], SIDES = [3, 10], [SH, EL, HA, HI, KN, AN, TO] = [0, 1, 2, 3, 4, 5, 6]
const TRUNK = { mass: [12, 8, 5], r: [0.12, 0.09, 0.115] }, LIMB = { mass: [7, 3, 2, 10, 6, 3.5, 1.5], r: [0.1, 0.055, 0.05, 0.115, 0.065, 0.06, 0.035] }
const MASS = [...TRUNK.mass, ...LIMB.mass, ...LIMB.mass], RADII = [...TRUNK.r, ...LIMB.r, ...LIMB.r]
const H = 1 / 120, ROUNDS = 12, FAST = 45, v = () => new THREE.Vector3()
/** Outline of the car seen by a falling body: half length, half width, height of the bonnet and of the roof. */
const HULL = { l: 2.2, w: 0.9, low: 0.9, high: 1.28 }
export interface Hull { pos: [number, number]; yaw: number; level: number }
interface Link { a: number; b: number; min: number; max: number }
/** Three directions of a part of the body. */
export interface Frame { left: THREE.Vector3; up: THREE.Vector3; fwd: THREE.Vector3 }
const frame = (): Frame => ({ left: v(), up: v(), fwd: v() })
/**
 * A limp body: 17 heavy points held together by bones, with joints that only bend as far as a person's.
 * Position-based dynamics in world space (y up). Knows nothing of the skeleton that is drawn; body.ts lays that over the points.
 */
export class Ragdoll {
  readonly p: THREE.Vector3[]; readonly v: THREE.Vector3[]; private o: THREE.Vector3[]; private links: Link[] = []; private push = new Float64Array(17); private floor = new Float64Array(17)
  readonly hips = frame(); readonly chest = frame()
  /** Which way each thigh and upper arm faces: the side the knee or the back of the elbow points to. */ readonly face: Record<number, THREE.Vector3> = {}
  /** Hardest knock of the last update, in m/s. */ hit = 0; /** Seconds since the fall and seconds of rest. */ age = 0; quiet = 0; touching = false
  /** 0..1, wet ground is slippery. */ wet = 0; car?: Hull
  private rest = 0; private t = [v(), v(), v(), v()]
  /** `pose`: where the joints are now. `stand`: the same joints of the body standing straight, for the limits. */
  constructor(pose: THREE.Vector3[], stand: THREE.Vector3[], private world: CollisionWorld, private ground: (x: number, y: number) => number) {
    this.p = pose.map((q) => q.clone()); this.o = pose.map((q) => q.clone()); this.v = pose.map(v); const P = this.p
    const now = (a: number, b: number) => P[a].distanceTo(P[b]), std = (a: number, b: number) => stand[a].distanceTo(stand[b]), bone = (a: number, b: number) => { const d = now(a, b); this.links.push({ a, b, min: d, max: d }) }
    // a pose that is already beyond a limit keeps it, or the body would jump apart at the start
    const range = (a: number, b: number, min: number, max = Infinity) => { const d = now(a, b); this.links.push({ a, b, min: Math.min(d, min), max: Math.max(d, max) }) }
    const [L, R] = SIDES; bone(L + HI, R + HI); bone(L + SH, R + SH); bone(WAIST, NECK); bone(NECK, HEAD)
    for (const s of SIDES) {
      const x = s === L ? R : L; bone(s + HI, WAIST); bone(s + SH, WAIST); bone(s + SH, NECK); bone(s + SH, s + EL); bone(s + EL, s + HA); bone(s + HI, s + KN); bone(s + KN, s + AN); bone(s + AN, s + TO)
      for (const h of [s, x]) range(s + SH, h + HI, std(s + SH, h + HI) * 0.84, std(s + SH, h + HI) * 1.07); range(s + SH, HEAD, std(s + SH, HEAD) * 0.72, std(s + SH, HEAD) * 1.2)
      range(s + SH, s + HA, (now(s + SH, s + EL) + now(s + EL, s + HA)) * 0.32); range(s + HI, s + AN, (now(s + HI, s + KN) + now(s + KN, s + AN)) * 0.4); range(s + KN, s + TO, std(s + KN, s + TO) * 0.86, std(s + KN, s + TO) * 1.14)
      range(s + KN, s + SH, 0.36); range(s + KN, HEAD, 0.27); range(s + EL, WAIST, 0.21); range(s + HA, WAIST, 0.19); range(s + HA, HEAD, 0.17); range(s + EL, x + SH, 0.22); range(s + HA, s + HI, 0.15); range(s + HA, x + HI, 0.17); range(s + AN, x + KN, 0.13)
    }
    range(L + KN, R + KN, 0.15, 1); range(L + AN, R + AN, 0.13); range(L + HA, R + HA, 0.09); range(L + EL, R + EL, 0.2)
    this.frames(); const q = new THREE.Quaternion(), d = v()
    for (const s of SIDES) for (const [a, F] of [[s + HI, this.hips], [s + SH, this.chest]] as const) { d.copy(P[a + 1]).sub(P[a]).normalize(); this.face[a] = v().copy(F.fwd).applyQuaternion(q.setFromUnitVectors(this.t[0].copy(F.up).negate(), d)); this.turn(a, F, 1) }
    // hands and feet may reach past a thin wall that the walker stands at: they are pulled back to the walker's side
    const c = this.middle; P.forEach((a, i) => { const [x, y] = this.world.move([c.x, -c.z], a.x - c.x, c.z - a.z, RADII[i], a.y - RADII[i]); a.x = x; a.z = -y; a.y = Math.max(a.y, this.ground(x, y) + RADII[i]); this.o[i].copy(a) })
  }
  /** Between the hips. */ get middle() { return v().copy(this.p[SIDES[0] + HI]).add(this.p[SIDES[1] + HI]).multiplyScalar(0.5) }
  /** Whether the body lies on its back. */ get supine() { return this.chest.fwd.y > 0 }
  /** Sets the whole body moving. `whirl` above 0 throws the head ahead of the feet. */
  launch(to: THREE.Vector3, whirl = 0, loose = 0, random = Math.random) {
    const low = Math.min(...this.p.map((q) => q.y)), n = () => (random() * 2 - 1) * loose; this.p.forEach((q, i) => { const k = 1 + whirl * ((q.y - low) / 0.85 - 1); this.v[i].set(to.x * k + n(), to.y + n() * 0.5, to.z * k + n()) })
  }
  /** Lets the legs give way when there is no speed that would throw the body over. */
  buckle(a: number) { for (const s of SIDES) { this.v[s + KN].addScaledVector(this.hips.fwd, 1.5); this.v[s + SH].x += Math.cos(a) * 0.9; this.v[s + SH].z += Math.sin(a) * 0.9 } this.v[HEAD].x += Math.cos(a) * 1.2; this.v[HEAD].z += Math.sin(a) * 1.2 }
  get speed() { let s = 0; for (const q of this.v) s += q.length(); return s / this.v.length }
  /** Lies still, or has struggled long enough. */ get done() { return (this.age > 0.9 && this.quiet > 0.45) || this.age > 14 }
  update(dt: number, gravity = 11) {
    this.hit = 0; if (dt <= 0) return; this.age += dt; this.rest = Math.min(0.1, this.rest + dt); while (this.rest >= H - 1e-9) { this.rest -= H; this.step(H, gravity) }
    this.quiet = this.touching && this.speed < 0.28 ? this.quiet + dt : 0
  }
  private frames() {
    const P = this.p, [L, R] = SIDES; for (const [F, l, r, k] of [[this.hips, L + HI, R + HI, 1], [this.chest, L + SH, R + SH, -1]] as const) {
      F.left.copy(P[l]).sub(P[r]).normalize(); F.up.copy(P[l]).add(P[r]).multiplyScalar(0.5).sub(P[WAIST]).multiplyScalar(-k); F.up.addScaledVector(F.left, -F.up.dot(F.left)).normalize(); F.fwd.crossVectors(F.left, F.up)
    }
  }
  /** A thigh or upper arm turns about its length until its joint bends the way knees and elbows do. */
  private turn(a: number, F: Frame, k: number) {
    const P = this.p, f = this.face[a], leg = F === this.hips, d = this.t[0].copy(P[a + 1]).sub(P[a]).normalize(), b = this.t[1].copy(P[a + 2]).sub(P[a + 1]).normalize(); b.addScaledVector(d, -b.dot(d)); if (leg) b.negate()
    if (b.length() > 0.2 && b.dot(f) > 0) f.lerp(b.normalize(), k); else f.addScaledVector(F.fwd, 0.01 * k); f.addScaledVector(d, -f.dot(d)); if (f.lengthSq() < 1e-6) f.copy(F.left); f.normalize()
  }
  /** The part from a to b may not lean against `axis` by more than `min` (a cosine). */
  private limit(a: number, b: number, axis: THREE.Vector3, min: number) {
    const P = this.p, d = this.t[2].copy(P[b]).sub(P[a]), l = d.length(), x = min * l - d.dot(axis); if (x <= 0) return; const wa = 1 / MASS[a], wb = 1 / MASS[b], k = (x * 0.35) / (wa + wb); P[a].addScaledVector(axis, -k * wa); P[b].addScaledVector(axis, k * wb)
  }
  private step(h: number, g: number) {
    const { p: P, o: O, v: V, push, floor } = this, d = this.t[3], damp = Math.exp(-0.35 * h)
    for (let i = 0; i < 17; i++) { const s = V[i]; s.y -= g * h; s.multiplyScalar(damp); if (s.length() > FAST) s.setLength(FAST); O[i].copy(P[i]); P[i].addScaledVector(s, h); push[i] = 0; floor[i] = this.under(i) }
    this.frames(); for (const s of SIDES) { this.turn(s + HI, this.hips, 0.12); this.turn(s + SH, this.chest, 0.12) }
    for (let n = 0; n < ROUNDS; n++) {
      for (const { a, b, min, max } of this.links) { d.copy(P[b]).sub(P[a]); const l = d.length() || 1e-6, to = l < min ? min : l > max ? max : l; if (to === l) continue; const wa = 1 / MASS[a], wb = 1 / MASS[b], k = (l - to) / l / (wa + wb); P[a].addScaledVector(d, k * wa); P[b].addScaledVector(d, -k * wb) }
      if (n % 3 === 0) {
        this.limit(WAIST, NECK, this.hips.fwd, -0.32); this.limit(NECK, HEAD, this.chest.fwd, -0.45)
        for (const s of SIDES) { this.limit(s + HI, s + KN, this.hips.fwd, -0.4); this.limit(s + KN, s + AN, this.t[1].copy(this.face[s + HI]).negate(), -0.04); this.limit(s + EL, s + HA, this.face[s + SH], -0.04) }
      }
      for (let i = 0; i < 17; i++) { const x = floor[i] + RADII[i] - P[i].y; if (x > 0) { P[i].y += x; push[i] += x } }
    }
    let down = 0; for (let i = 0; i < 17; i++) {
      const q = P[i], o = O[i], r = RADII[i]; const [x, y] = this.world.move([o.x, -o.z], q.x - o.x, o.z - q.z, r, o.y - r), off = Math.hypot(x - q.x, y + q.z); if (off > 1e-5) this.hit = Math.max(this.hit, Math.min(off / h, V[i].length())); q.x = x; q.z = -y; this.aside(i)
      const was = V[i].y; V[i].copy(q).sub(o).divideScalar(h)
      if (push[i] > 0) {
        down++; if (was < -1.2) this.hit = Math.max(this.hit, -was); V[i].y = Math.min(V[i].y, 0.6)
        // sliding: friction grows with the weight on the point
        const s = Math.hypot(V[i].x, V[i].z), f = Math.min(s, ((0.62 - 0.2 * this.wet) * push[i]) / h + 1.5 * h); if (s > 0) { V[i].x -= (V[i].x / s) * f; V[i].z -= (V[i].z / s) * f }
      }
    }
    this.touching = down > 2
    // flesh and clothes take the swing out of the joints
    const k = 1 - Math.exp(-(down > 4 ? 9 : 2.5) * h); for (const { a, b, min, max } of this.links) if (min === max) { d.copy(V[b]).sub(V[a]); const m = MASS[a] + MASS[b]; V[a].addScaledVector(d, (k * MASS[b]) / m); V[b].addScaledVector(d, (-k * MASS[a]) / m) }
    if (down > 4 && this.speed < 0.5) for (const q of V) q.multiplyScalar(1 - 4 * h)
  }
  /** Height that carries a point: the ground, a bench or the like, or the car. Something much higher than the point is a wall instead. */
  private under(i: number) {
    const q = this.p[i], o = this.o[i], low = o.y - RADII[i]; let h = this.ground(q.x, -q.z); if (h - low > 0.3) { q.x = o.x; q.z = o.z; h = Math.min(this.ground(o.x, -o.z), low + 0.05) }
    h = Math.max(h, this.world.deck(q.x, -q.z, low)); const c = this.onCar(q, 0); if (c && low > c.top - 0.2) h = Math.max(h, c.top); return h
  }
  private onCar(q: THREE.Vector3, r: number) {
    const c = this.car; if (!c) return; const x = q.x - c.pos[0], y = -q.z - c.pos[1], s = Math.sin(c.yaw), k = Math.cos(c.yaw), f = -s * x + k * y, l = -k * x - s * y; if (Math.abs(f) > HULL.l + r || Math.abs(l) > HULL.w + r) return
    return { f, l, s, k, top: c.level + (f > -1.5 && f < 0.7 ? HULL.high : HULL.low) }
  }
  /** Out of the side of the car, slowly when deep inside. */
  private aside(i: number) {
    const q = this.p[i], r = RADII[i], c = this.onCar(q, r); if (!c || this.o[i].y - r > c.top - 0.2) return; const a = HULL.l + r - Math.abs(c.f), b = HULL.w + r - Math.abs(c.l), m = Math.min(0.04, Math.min(a, b)), f = a < b ? Math.sign(c.f) * m : 0, l = a < b ? 0 : Math.sign(c.l) * m
    q.x += -c.s * f - c.k * l; q.z -= c.k * f - c.s * l
  }
}
