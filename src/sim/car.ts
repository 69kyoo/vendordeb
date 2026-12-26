import type { CollisionWorld } from './collision'
import type { P2 } from './types'
/** Measures of the model in metres (blender/src/car.py): axles from the middle, half track, wheel radius. */
export const FRONT = 1.34, REAR = -1.3, TRACK = 0.8, WHEEL = 0.345
/** Three circles stand for the outline: their places along the car and their radius. */
const RINGS = [1.33, 0, -1.33], RING = 0.92, BASE = FRONT - REAR, G = 9.81
/** Highest edge a wheel climbs: a kerb is 10 cm, a step of the church terrace 15 cm. */
const CLIMB = 0.13
export const TOP = 40, TOP_NITRO = 54, TOP_BACK = 9
const GEARS = [0, 9, 17, 26, 36, 60]
export interface Drive { gas: number; brake: number; /** 1 is left. */ steer: number; hand: boolean; nitro: boolean }
export const COAST: Drive = { gas: 0, brake: 0, steer: 0, hand: false, nitro: false }
const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
/**
 * A rear-driven car on two tyre pairs whose grip has a limit, so it slides when asked for too much.
 * `yaw` counts like the walker's: 0 looks north, left is positive. `u` is the speed ahead, `w` the speed to the left.
 */
export class Car {
  pos: P2 = [0, 0]; yaw = 0; u = 0; w = 0; spin = 0; steer = 0; nitro = 1; boosting = false; braking = false; /** 0..1 */ revs = 0; gear = 1; /** Angle the wheels have rolled. */ roll = 0; /** Rear wheels slide. */ slip = 0
  /** Height, nose-up angle and lean of the body, after springs. */ level = 0; pitch = 0; lean = 0
  readonly wheels = [0, 0, 0, 0]; private pv = 0; private lv = 0; private spent = false
  /** 0 dry, 1 wet. */ wet = 0
  /** Trainer: multipliers of engine and grip, and nitro without end. */ cheat = { power: 1, grip: 1, nitro: false }
  onHit?: (speed: number) => void
  constructor(private world: CollisionWorld, private ground: (x: number, y: number) => number) {}
  get speed() { return Math.hypot(this.u, this.w) }
  get kmh() { return Math.abs(this.u) * 3.6 }
  /** A point of the car (ahead, left) on the map. */
  at(f: number, l: number, p = this.pos, yaw = this.yaw): P2 { const s = Math.sin(yaw), c = Math.cos(yaw); return [p[0] - s * f - c * l, p[1] + c * f - s * l] }
  place(p: P2, yaw: number) { this.pos = [...p]; this.yaw = yaw; this.u = this.w = this.spin = this.steer = this.pitch = this.lean = this.pv = this.lv = this.slip = 0; this.boosting = this.braking = false; this.nitro = 1; this.heights().forEach((h, i) => (this.wheels[i] = h)); this.level = this.heights().reduce((a, b) => a + b) / 4 }
  private heights(p = this.pos, yaw = this.yaw) { return [[FRONT, TRACK], [FRONT, -TRACK], [REAR, TRACK], [REAR, -TRACK]].map(([f, l]) => this.ground(...this.at(f, l, p, yaw))) }
  /** What stops a walker around the parked car. */
  rings() { return RINGS.map((f) => { const [x, y] = this.at(f, 0); return { x, y, r: RING, top: Infinity } }) }
  /** Distance from a point to the outline of the car. */
  distance(p: P2) { const dx = p[0] - this.pos[0], dy = p[1] - this.pos[1], s = Math.sin(this.yaw), c = Math.cos(this.yaw); return Math.hypot(Math.max(0, Math.abs(-s * dx + c * dy) - 2.24), Math.max(0, Math.abs(c * dx + s * dy) - 0.94)) }
  fits(p: P2, yaw: number) { return RINGS.every((f) => this.world.clear(...this.at(f, 0, p, yaw), RING)) }
  update(d: Drive, dt: number) { if (dt <= 0) return; const n = Math.ceil(dt * 120); for (let i = 0; i < n; i++) this.step(d, dt / n) }
  private step(d: Drive, dt: number) {
    const grip = G * (1.12 - 0.2 * this.wet) * this.cheat.grip, was = this.u, a = Math.abs(this.u)
    // pedals: S brakes first and then reverses, W does the opposite when rolling back
    const back = d.brake > 0 && this.u < 0.4, stop = back ? 0 : d.brake, halt = d.gas > 0 && this.u < -0.4; this.braking = stop > 0 || halt || d.hand
    if (this.cheat.nitro) this.nitro = 1
    if (this.nitro <= 0) this.spent = true; else if (this.nitro > 0.25) this.spent = false
    this.boosting = d.nitro && d.gas > 0 && this.u > 1 && !this.spent; this.nitro = this.cheat.nitro ? 1 : clamp(this.nitro + (this.boosting ? -dt / 4.5 : dt / 9), 0, 1)
    const top = (this.boosting ? TOP_NITRO : TOP) * Math.sqrt(this.cheat.power); let push = 0
    if (halt) push = 10; else if (d.gas > 0) push = d.gas * (this.boosting ? 11 : 7.4) * this.cheat.power * Math.max(this.u > top ? -0.12 : 0, 1 - (this.u / top) ** 2)
    if (back) push = -4.2 * d.brake * Math.max(0, 1 + this.u / TOP_BACK)
    let hold = 0.35 + 0.0011 * a * a + stop * 0.9 * grip + (d.hand ? 0.38 * grip : 0) + (d.gas || back ? 0 : 0.9); if (halt) hold = 0
    const f = this.u + push * dt; this.u = Math.abs(f) <= hold * dt && !push ? 0 : f - Math.sign(f) * Math.min(Math.abs(f), hold * dt * (push && !stop && !d.hand ? 0.35 : 1))
    // the faster, the smaller the angle the driver dares to ask for
    const most = 0.62 / (1 + (a / 13) ** 1.6), want = d.steer * most; this.steer += clamp(want - this.steer, -dt * (d.steer ? 1.9 : 3.2), dt * (d.steer ? 1.9 : 3.2))
    const k = clamp((a - 2) / 4, 0, 1), rk = (this.u * Math.tan(this.steer)) / BASE, wk = -REAR * rk
    if (k > 0) {
      const dir = Math.sign(this.u) || 1, af = Math.atan2(this.w + FRONT * this.spin, a) - this.steer * dir, ar = Math.atan2(this.w + REAR * this.spin, a), rear = grip * (d.hand ? 0.42 : this.boosting ? 0.93 : 1.04)
      const Ff = -grip * Math.tanh(af * 9), Fr = -rear * Math.tanh(ar * 10), nf = -REAR / BASE, nr = FRONT / BASE
      const w = this.w + (Ff * nf + Fr * nr - this.u * this.spin) * dt, r = this.spin + ((FRONT * nf * Ff + REAR * nr * Fr) / 1.75 - this.spin * 0.5) * dt; this.slip = clamp((Math.abs(ar) - 0.1) * 4, 0, 1) * k
      this.w = wk + (w - wk) * k; this.spin = rk + (r - rk) * k; this.u -= Math.sign(this.u) * Math.min(Math.abs(this.u), Math.abs(Ff * Math.sin(this.steer)) * nf * dt)
    } else { this.w = wk; this.spin = rk; this.slip = 0 }
    if (d.hand && a < 2 && !d.gas) this.spin = this.w = 0
    this.go(dt)
    this.roll += (this.u / WHEEL) * dt; const g = GEARS.findIndex((v, i) => a >= v && a < (GEARS[i + 1] ?? Infinity)); if (g + 1 !== this.gear) this.gear = Math.max(1, g + 1); const lo = GEARS[this.gear - 1], hi = GEARS[this.gear] ?? 70, rev = 0.16 + 0.84 * clamp((a - lo * 0.62) / (hi - lo * 0.62), 0, 1); this.revs += (Math.max(rev, d.gas * 0.3) + this.slip * 0.12 - this.revs) * damp(9, dt)
    // springs: the nose dives under the brakes, the body leans out of a bend
    const H = this.heights(); H.forEach((h, i) => { this.wheels[i] += (h - this.wheels[i]) * damp(24, dt) }); const [fl, fr, rl, rr] = this.wheels, acc = clamp((this.u - was) / dt, -12, 12), side = clamp(this.u * this.spin, -12, 12)
    this.level += ((fl + fr + rl + rr) / 4 - this.level) * damp(16, dt); const p = (fl + fr - rl - rr) / (2 * BASE) + acc * 0.0032, l = (fr + rr - fl - rl) / (4 * TRACK) - side * 0.0048
    this.pv += ((p - this.pitch) * 150 - this.pv * 15) * dt; this.pitch += this.pv * dt; this.lv += ((l - this.lean) * 150 - this.lv * 15) * dt; this.lean += this.lv * dt
  }
  private go(dt: number) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); let vx = -s * this.u - c * this.w, vy = c * this.u - s * this.w; const o = this.pos, y0 = this.yaw; if (!vx && !vy && !this.spin) return
    let p: P2 = [o[0] + vx * dt, o[1] + vy * dt], yaw = y0 + this.spin * dt, nx = 0, ny = 0
    for (let it = 0; it < 4; it++) {
      let bx = 0, by = 0, turn = 0; for (const f of RINGS) { const from = this.at(f, 0, o, y0), to = this.at(f, 0, p, yaw), got = this.world.move(from, to[0] - from[0], to[1] - from[1], RING), cx = got[0] - to[0], cy = got[1] - to[1]; if (Math.hypot(cx, cy) > Math.hypot(bx, by)) { bx = cx; by = cy } turn += (-Math.cos(yaw) * cx - Math.sin(yaw) * cy) * f }
      if (Math.hypot(bx, by) < 1e-5) break; p = [p[0] + bx, p[1] + by]; yaw += turn / 9; nx += bx; ny += by
    }
    let hit = Math.hypot(nx, ny) > 1e-5
    if (hit && !this.fits(p, yaw)) { if (this.fits(p, y0)) yaw = y0; else { p = o; yaw = y0 } }
    // a step too high for the wheels stops the car like a wall
    const now = this.heights(o, y0), then = this.heights(p, yaw); if (then.some((h, i) => h - now[i] > CLIMB)) { p = o; yaw = y0; const v = Math.hypot(vx, vy) || 1; nx = -vx / v; ny = -vy / v; hit = true }
    this.pos = p; this.yaw = yaw; if (!hit) return
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const into = -(vx * nx + vy * ny); if (into > 0) { vx += nx * into * 1.18; vy += ny * into * 1.18; if (into > 1) { vx *= 0.94; vy *= 0.94; this.onHit?.(into) } }
    this.u = -s * vx + c * vy; this.w = -c * vx - s * vy; this.spin *= 0.85
  }
}
