import * as THREE from 'three'
import type { CollisionWorld } from './collision'
import type { Route } from './game'
import { EYE, RADIUS, SPRINT, type Player } from './player'
import type { P2 } from './types'
import { churchWorld } from './world/church'

const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), ease = (k: number) => k * k * (3 - 2 * k)
export const turnTo = (a: P2, b: P2) => Math.atan2(-(b[0] - a[0]), b[1] - a[1])
/** Camera place relative to the runner: metres ahead, to the right and above the soles. */
type Rel = [ahead: number, right: number, up: number]
/** One take behind the menu. The runner follows `path`; `slide` lists the points where a slide begins. The camera travels from `a` to `b`; `at` is the runner's place across the screen, -1..1, clear of the buttons. */
export interface Take { path: P2[]; slide?: number[]; a: Rel; b: Rel; fov: number; at: number; aim?: number }
/** Every path was run with the real movement first: open ground, one to three hedges to vault, no trees in the way. */
export const TAKES: Take[] = [
  { path: [[14.4, -32.9], [6.8, -21.1], [-3.7, -12.1], [-9, 8.5], [-2.5, 26]], slide: [3], a: [-3.5, 5, 2.2], b: [-3.3, 1.6, 1.4], fov: 52, at: 0.62, aim: 1.7 },
  { path: [[28.4, -55.7], [14.2, -59.1], [-1.1, -68.4], [-21.6, -74.5], [-32.4, -84.5]], a: [3.6, -2, 0.7], b: [1.4, -2.6, 1.3], fov: 50, at: -0.62, aim: 1.2 },
  { path: [[7.4, 14.5], [7, -3.6], [-1.7, -21.5], [-10.1, -32.7], [-18.5, -46.9]], slide: [1], a: [4.6, 1.2, 0.55], b: [6, -2.4, 1.7], fov: 50, at: 0.62, aim: 1.7 },
  { path: [[-33.2, -71.4], [-15.2, -71.9], [1, -62.7], [16, -48.4], [30.4, -37.3]], a: [-9, -5, 7], b: [-3.3, -1.6, 1.4], fov: 54, at: -0.6, aim: 1.3 },
  { path: [[25.8, -74.6], [17.7, -63.5], [13.1, -46.2], [2.3, -34.2], [-7.2, -18.6]], a: [-2.6, 3.6, 0.6], b: [-4.6, -1.8, 2], fov: 52, at: -0.62, aim: 1.7 },
]

/** The game plays itself behind the menu: the real player, with real movement and collisions, steered by a simple pilot. */
export class Demo {
  private i = -1; private next = 1; private t = 0; private len = 1; private slide = 0; private stuck = 0; private yaw = 0; private pull = 1; private fresh = true
  private o = new THREE.Vector3(); private c = new THREE.Vector3(); private v = new THREE.Vector3(); fov = 50
  /** Gates of light along the way, like in a timed run. */ route?: Route; gate = 1
  constructor(private player: Player, private world: CollisionWorld, private ground: (x: number, y: number) => number, private cut: () => void, readonly takes = TAKES, first = 0) { this.i = first - 1; this.go() }
  get take() { return this.takes[this.i] }
  /** Starts the next take, already at full speed. */
  go() {
    this.i = (this.i + 1) % this.takes.length; const P = this.player, p = this.take.path, yaw = turnTo(p[0], p[1]); this.next = this.gate = 1; this.t = this.slide = this.stuck = 0; this.pull = 1; this.fresh = true; this.yaw = yaw
    this.len = p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0) / SPRINT; this.route = { id: 'demo', name: '', text: '', points: p, par: [0, 0, 0] }
    P.release(); P.reset(); P.place(p[0], yaw, 0); P.vel.set(-Math.sin(yaw) * SPRINT, Math.cos(yaw) * SPRINT); P.enabled = true; P.frozen = false; this.cut()
  }
  /** Before the player moves: holds the same keys a person would. False when the take is over. */
  steer(dt: number) {
    const P = this.player, T = this.take, p = T.path; this.t += dt; P.release(); P.stamina = 1; P.tired = false; P.running = true
    let g = p[this.next]; if (Math.hypot(g[0] - P.pos[0], g[1] - P.pos[1]) < 2.6) { if (T.slide?.includes(this.next)) this.slide = 0.95; this.next++; this.gate = Math.min(this.next, p.length - 1) }
    this.stuck = P.speed < 1.5 && this.t > 0.5 ? this.stuck + dt : 0; if (this.next >= p.length || this.stuck > 0.7) return false
    g = p[this.next]; const want = turnTo(P.pos, g), off = wrap(want - P.yaw); P.look(P.yaw + clamp(off, -3.4 * dt, 3.4 * dt), 0)
    P.hold('forward'); P.hold('sprint'); this.slide = Math.max(0, this.slide - dt); if (this.slide > 0) P.hold('crouch')
    if (P.grounded && this.slide <= 0 && this.world.vault(P.pos, -Math.sin(P.yaw), Math.cos(P.yaw), 0.8 + P.speed * 0.13, RADIUS)) P.hold('jump')
    return true
  }
  /** After the player moved. */
  film(cam: THREE.PerspectiveCamera, dt: number, time: number) {
    const P = this.player, T = this.take, k = ease(clamp(this.t / this.len, 0, 1)), r = (i: number) => T.a[i] + (T.b[i] - T.a[i]) * k, [x, y] = P.pos
    if (P.speed > 1) this.yaw += wrap(Math.atan2(-P.vel.x, P.vel.y) - this.yaw) * damp(2.4, dt)
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = r(0), g = r(1), dx = -s * f + c * g, dy = c * f + s * g, l = Math.hypot(dx, dy)
    let q = 1; if (l > 0.5 && r(2) < 6) q = clamp((this.world.sight(x, y, dx / l, dy / l, l + 0.5) - 0.5) / l, 0.3, 1); this.pull = this.fresh || q < this.pull ? q : this.pull + (q - this.pull) * damp(2.5, dt)
    const h = this.ground(x, y); this.o.set(x + dx * this.pull, Math.max(h + r(2), this.ground(x + dx * this.pull, y + dy * this.pull) + 0.35), -(y + dy * this.pull)); this.c.set(x, h + (T.aim ?? 1.05) + (P.level - h) * 0.4, -y)
    // the height follows slowly, so a vault is seen as a movement of the runner and not of the camera
    if (this.fresh) { cam.position.copy(this.o); this.fresh = false } else { cam.position.x = this.o.x; cam.position.z = this.o.z; cam.position.y += (this.o.y - cam.position.y) * damp(5, dt) }
    cam.position.y += Math.sin(time * 2.1) * 0.004; cam.up.set(0, 1, 0); cam.lookAt(this.c); const half = Math.atan(Math.tan((T.fov * Math.PI) / 360) * cam.aspect); cam.rotateOnWorldAxis(this.v.set(0, 1, 0), Math.atan(T.at * Math.tan(half))); this.fov = T.fov
  }
}

interface Key { t: number; p: THREE.Vector3; look: THREE.Vector3; fov: number }
/** Smooth curve through keys at given times: speed and direction never jump. */
function hermite(K: Key[], t: number, get: (k: Key) => THREE.Vector3, v0: THREE.Vector3, out: THREE.Vector3) {
  let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++; const a = K[i], b = K[i + 1], d = b.t - a.t, u = clamp((t - a.t) / d, 0, 1), u2 = u * u, u3 = u2 * u
  const slope = (j: number) => { if (j === 0) return v0.clone(); if (j === K.length - 1) return new THREE.Vector3(); const l = K[j - 1], m = K[j], n = K[j + 1], h0 = m.t - l.t, h1 = n.t - m.t; return get(m).clone().sub(get(l)).multiplyScalar(h1 / h0).add(get(n).clone().sub(get(m)).multiplyScalar(h0 / h1)).divideScalar(h0 + h1) }
  return out.copy(get(a)).multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(slope(i), (u3 - 2 * u2 + u) * d).addScaledVector(get(b), 3 * u2 - 2 * u3).addScaledVector(slope(i + 1), (u3 - u2) * d)
}
/** Seconds: the figure is put on the start line while it is out of sight; the dive begins; the whole flight. */
export const ARRIVAL = { swap: 2.6, dive: 4.9, end: 11.2 }
/** From wherever the menu's camera is: up over the Great Church, down between its towers, low across the square, once around the player and into their eyes. */
export class Arrival {
  t = 0; private K: Key[]; private v0 = new THREE.Vector3(); private zero = new THREE.Vector3(); private q = new THREE.Quaternion(); private m = new THREE.Matrix4(); private look = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private c = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0); private q0: THREE.Quaternion; fov: number
  constructor(cam: THREE.PerspectiveCamera, start: P2, yaw: number, speed?: THREE.Vector3) {
    const at = (u: number, w: number, h: number) => { const [x, y] = churchWorld(u, w); return new THREE.Vector3(x, h, -y) }, d = new THREE.Vector3(); cam.getWorldDirection(d); this.q0 = cam.quaternion.clone(); if (speed) this.v0.copy(speed)
    // around the player: metres ahead, to the right, up
    const s = Math.sin(yaw), c = Math.cos(yaw), me = (f: number, r: number, h: number) => new THREE.Vector3(start[0] - s * f + c * r, h, -(start[1] + c * f + s * r)), p0 = cam.position.clone(), mid = p0.clone().lerp(at(30, 0, 0), 0.35).setY(38)
    this.K = [
      { t: 0, p: p0, look: p0.clone().addScaledVector(d, 30), fov: cam.fov },
      { t: 1.5, p: mid, look: at(0, -4, 44), fov: 62 },
      { t: 3.1, p: at(44, -34, 82), look: at(0, -6, 48), fov: 66 },
      { t: 4.5, p: at(6, -62, 76), look: at(0, 4, 42), fov: 62 },
      { t: 5.9, p: at(0, -8, 46), look: at(1, 40, 6), fov: 74 },
      { t: 7.0, p: at(0, 17, 17), look: me(0, 0, 1.6), fov: 84 },
      { t: 7.9, p: me(9, -1.6, 2.3), look: me(0, 0, 1.45), fov: 76 },
      { t: 8.8, p: me(0.6, -3.1, 1.5), look: me(0, 0, 1.5), fov: 62 },
      { t: 9.9, p: me(-3, -0.9, 1.85), look: me(3, 0, 2), fov: 60 },
      { t: ARRIVAL.end, p: me(0, 0, EYE), look: me(20, 0, 5), fov: 66 },
    ]; this.fov = cam.fov
  }
  get done() { return this.t >= ARRIVAL.end }
  point(t: number, out: THREE.Vector3) { return hermite(this.K, t, (k) => k.p, this.v0, out) }
  /** `cam` holds the player's own view when this is called; the flight ends exactly there. */
  film(cam: THREE.PerspectiveCamera, dt: number) {
    this.t = Math.min(ARRIVAL.end, this.t + dt); const t = this.t, end = this.a.copy(cam.position), qe = cam.quaternion.clone(), K = this.K; K[K.length - 1].p.copy(end)
    const p = this.point(t, this.b); hermite(K, t, (k) => k.look, this.zero, this.look); this.m.lookAt(p, this.look, this.up); this.q.setFromRotationMatrix(this.m)
    // leans into its turns like an aircraft
    const e = 0.12, f = this.look.clone().sub(p).normalize(), r = new THREE.Vector3().crossVectors(f, this.up).normalize(), acc = this.point(Math.min(ARRIVAL.end, t + e), new THREE.Vector3()).add(this.point(Math.max(0, t - e), new THREE.Vector3())).addScaledVector(p, -2).divideScalar(e * e), fade = ease(clamp(t / 1.5, 0, 1)) * ease(clamp((ARRIVAL.end - t) / 2.4, 0, 1)), roll = clamp(-acc.dot(r) * 0.011, -0.42, 0.42) * fade
    this.q.multiply(new THREE.Quaternion().setFromAxisAngle(this.c.set(0, 0, 1), roll)); if (t < 0.9) this.q.copy(this.q0.clone().slerp(this.q, ease(t / 0.9))); this.q.slerp(qe, ease(clamp((t - ARRIVAL.end + 1.3) / 1.3, 0, 1)))
    let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++; this.fov = K[i].fov + (K[i + 1].fov - K[i].fov) * ease(clamp((t - K[i].t) / (K[i + 1].t - K[i].t), 0, 1)); cam.position.copy(p); cam.quaternion.copy(this.q)
    /** Distance to the player's eyes. */ return p.distanceTo(end)
  }
}
