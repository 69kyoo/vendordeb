import * as THREE from 'three'
import { EYE, type Player } from './player'
import type { P2 } from './types'
import { churchWorld } from './world/church'

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), ease = (k: number) => k * k * (3 - 2 * k)
/** One point of the camera's loop: metres ahead of the figure (towards the church), to the right and up; height looked at; field of view. */
export type Ring = [ahead: number, right: number, up: number, aim: number, fov: number]
/** The one endless take behind the menu: a slow loop behind the figure, whose outline stands against the floodlit church: low and close, a little to the side, up on a crane, and down again. */
export const RING: Ring[] = [
  [-5.2, 1.4, 0.8, 2, 56], [-4.5, 2.7, 0.7, 1.9, 54], [-5.2, 3.7, 1, 2, 52], [-6.8, 4.6, 2, 2.4, 52], [-8.8, 5, 3.8, 3.2, 54],
  [-10.6, 4.2, 5.6, 4, 54], [-11, 2.8, 6, 4.3, 54], [-9.8, 1.4, 4.2, 3.6, 55], [-7.6, 0.7, 2.2, 2.7, 56], [-6, 0.7, 1.2, 2.2, 56],
]
/** Seconds for one round, and the figure's place across the screen, -1..1, clear of the buttons. */
export const ROUND = 66, SIDE = -0.64
/** Uniform cubic B-spline through the ring: position, speed and acceleration are all continuous, so no key can be felt. */
export function ringAt(t: number, out: Ring = [0, 0, 0, 0, 0]): Ring {
  const n = RING.length, s = (((t / ROUND) % 1) + 1) % 1 * n, i = Math.floor(s), u = s - i, w = [(1 - u) ** 3, 3 * u ** 3 - 6 * u * u + 4, -3 * u ** 3 + 3 * u * u + 3 * u + 1, u ** 3]
  for (let k = 0; k < 5; k++) out[k] = w.reduce((a, q, j) => a + (q * RING[(i + j + n - 1) % n][k]) / 6, 0); return out
}
/** The living picture behind the menu: the figure stands on the start line, breathes and looks around; the camera never stops and never cuts. */
export class Vigil {
  t = 0; fov = RING[0][4]; /** Of the camera, metres per second: the arrival carries it on. */ readonly speed = new THREE.Vector3()
  private r: Ring = [0, 0, 0, 0, 0]; private was = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0); private fresh = true
  constructor(private player: Player, private ground: (x: number, y: number) => number, private start: P2, private yaw: number) { player.release(); player.reset(); player.place(start, yaw, 0.12); player.enabled = false }
  /** Before the player moves: the gaze wanders over the towers and the square, never so far that the feet have to follow. */
  steer(dt: number) { this.t += dt; const t = this.t; this.player.look(this.yaw + 0.34 * Math.sin(t * 0.23) + 0.2 * Math.sin(t * 0.37 + 1), 0.12 + 0.14 * Math.sin(t * 0.19 + 0.6)) }
  film(cam: THREE.PerspectiveCamera, dt: number) {
    const [f, r, up, aim, fov] = ringAt(this.t, this.r), s = Math.sin(this.yaw), c = Math.cos(this.yaw), [x0, y0] = this.start, x = x0 - s * f + c * r, y = y0 + c * f + s * r, h = this.ground(x0, y0)
    cam.position.set(x, h + up, -y); cam.up.copy(this.up); cam.lookAt(x0, h + aim, -y0); const half = Math.atan(Math.tan((fov * Math.PI) / 360) * cam.aspect); cam.rotateOnWorldAxis(this.up, Math.atan(SIDE * Math.tan(half))); this.fov = fov
    if (!this.fresh && dt > 0) this.speed.copy(cam.position).sub(this.was).divideScalar(dt); this.was.copy(cam.position); this.fresh = false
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
      // first up over the figure's other side, away from the lamp posts beside the start line
      { t: 0.95, p: me(-7, -5, 17), look: at(0, 0, 30), fov: 58 },
      { t: 2, p: mid, look: at(0, -4, 44), fov: 62 },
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
