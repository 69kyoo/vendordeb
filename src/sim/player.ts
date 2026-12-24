import * as THREE from 'three'
import type { CollisionWorld } from './collision'
import type { Action, Gait, P2, Settings } from './types'
export const EYE = 1.69, CROUCH_EYE = 1.12, SIT_EYE = 1.2, WALK = 1.6, RUN = 3.5, SPRINT = 5.8, CREEP = 0.95, RADIUS = 0.5
const GRAVITY = 13.5, JUMP = 3.95, STEP = 0.34, COYOTE = 0.1, BUFFER = 0.13
/** Distance covered by one full gait cycle (two steps) at the speeds of the recorded motion clips. The feet of the body stay planted because the player uses the same numbers. */
export const GAITS: [speed: number, cycle: number][] = [[0, 1.05], [1.41, 1.496], [2.41, 1.848], [3.08, 2.357], [5.84, 3.504]]
export const cycleLength = (v: number) => { for (let i = 1; i < GAITS.length; i++) if (v <= GAITS[i][0]) { const [a, b] = GAITS[i - 1], [c, d] = GAITS[i]; return b + ((d - b) * (v - a)) / (c - a) } return GAITS[GAITS.length - 1][1] }
const SECOND: Record<string, Action> = { ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right', ShiftRight: 'sprint', KeyC: 'crouch', ControlRight: 'crouch' }
const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt)
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
export interface Seat { x: number; y: number; yaw: number }

/**
 * First-person walker: momentum, three gaits, stamina, jump, crouch, steps and kerbs, camera weight.
 * Works in map metres (x east, y north) with `feet` as the height of the soles.
 */
export class Player {
  pos: P2 = [0, 0]; feet = 0; yaw = 0; pitch = 0; enabled = false; distance = 0
  vel = new THREE.Vector2(); vz = 0; grounded = true; crouch = 0; phase = 0; stamina = 1; tired = false; running = false; seat?: Seat; sit = 0; dip = 0; airTime = 0
  /** Smoothed sole height that the camera and the body both follow. */ level = 0
  onStep?: (gait: Gait, left: boolean) => void; onLand?: (speed: number) => void; onJump?: () => void
  private held = new Set<string>(); private off: (() => void)[] = []; private lookYaw = 0; private lookPitch = 0; private dipV = 0; private wantJump = 0; private lag = new THREE.Vector2(); private sway = new THREE.Vector3(); private stand: P2 = [0, 0]; private fov = 0; private bobA = 0
  constructor(readonly camera: THREE.PerspectiveCamera, private world: CollisionWorld, private ground: (x: number, y: number) => number, private settings: () => Settings, private active: () => boolean, private looking: (e: MouseEvent) => boolean) {
    const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void) => { window.addEventListener(t, f); this.off.push(() => window.removeEventListener(t, f)) }
    on('keydown', (e) => {
      if (!this.enabled || !this.active() || e.code === 'Escape') return
      const a = this.action(e.code); if (a || ((e.ctrlKey || e.altKey) && !/^F\d/.test(e.code))) e.preventDefault() // no page scrolling, saving or bookmarking while walking
      if (!a || e.repeat) return
      this.held.add(e.code); if (a === 'jump') this.wantJump = BUFFER; if (a === 'run') this.running = !this.running
    })
    on('keyup', (e) => this.held.delete(e.code)); on('blur', () => this.held.clear())
    on('mousemove', (e) => {
      if (!this.enabled || !this.looking(e)) return
      const s = this.settings(), k = 0.0021 * s.sensitivity, mx = Math.max(-220, Math.min(220, e.movementX)), my = Math.max(-220, Math.min(220, e.movementY))
      this.lookYaw -= mx * k; this.lookPitch = Math.max(-1.48, Math.min(1.48, this.lookPitch - my * k * (s.invertY ? -1 : 1)))
    })
  }
  action(code: string): Action | undefined { const k = this.settings().keys; for (const a in k) if (k[a as Action] === code) return a as Action; return SECOND[code] }
  down(a: Action) { const k = this.settings().keys; if (this.held.has(k[a])) return true; for (const c of this.held) if (SECOND[c] === a && this.action(c) === a) return true; return false }
  release() { this.held.clear(); this.wantJump = 0 }
  /** Test and tour helper: holds or lets go of an action as if its key was pressed. */
  hold(a: Action, on = true) { const c = this.settings().keys[a]; if (on) { this.held.add(c); if (a === 'jump') this.wantJump = BUFFER } else this.held.delete(c) }
  place(p: P2, yaw: number, pitch = 0) {
    this.pos = [...p]; this.yaw = this.lookYaw = yaw; this.pitch = this.lookPitch = pitch; this.feet = this.level = this.ground(...p); this.vel.set(0, 0); this.vz = 0; this.grounded = true; this.seat = undefined; this.sit = this.dip = this.dipV = this.airTime = 0; this.lag.set(0, 0); this.apply(0)
  }
  reset() { this.stamina = 1; this.tired = this.running = false; this.crouch = 0; this.distance = 0 }
  sitOn(s: Seat) { if (this.seat) return; this.stand = [...this.pos]; this.seat = s; this.vel.set(0, 0); this.lookYaw = this.yaw + wrap(s.yaw - this.yaw); this.lookPitch = Math.min(0.1, Math.max(-0.1, this.lookPitch)) }
  standUp() { this.seat = undefined }
  get speed() { return this.vel.length() }
  get gait(): Gait {
    if (this.seat) return 'sit'; if (!this.grounded && this.airTime > 0.12) return 'air'
    const v = this.speed; if (this.crouch > 0.5) return 'crouch'; return v < 0.25 ? 'idle' : v < (WALK + RUN) / 2 ? 'walk' : v < (RUN + SPRINT) / 2 ? 'run' : 'sprint'
  }
  update(dt: number) {
    if (dt <= 0) { this.apply(0); return }
    const n = Math.max(1, Math.ceil(dt * 75)); for (let i = 0; i < n; i++) this.step(dt / n)
    this.apply(dt)
  }
  private step(dt: number) {
    const free = this.enabled && !this.seat, on = (a: Action) => free && this.down(a), W = this.world
    let f = +on('forward') - +on('back'), r = +on('right') - +on('left')
    if (this.seat && this.enabled && (this.down('forward') || this.down('back') || this.down('left') || this.down('right') || this.wantJump > 0)) { this.wantJump = 0; this.standUp() }
    this.sit += ((this.seat ? 1 : 0) - this.sit) * damp(this.seat ? 4.2 : 5.5, dt); if (!this.seat && this.sit < 0.004) this.sit = 0
    if (this.seat) { const e = damp(5, dt); this.crouch -= this.crouch * damp(6, dt); this.pos = [this.pos[0] + (this.seat.x - this.pos[0]) * e, this.pos[1] + (this.seat.y - this.pos[1]) * e]; this.vel.set(0, 0); this.feet = this.ground(...this.pos); this.level += (this.feet - this.level) * damp(12, dt); this.stamina = Math.min(1, this.stamina + dt / 7); this.dipStep(dt); return }
    if (this.sit > 0.25) { const e = damp(7, dt); this.pos = [this.pos[0] + (this.stand[0] - this.pos[0]) * e, this.pos[1] + (this.stand[1] - this.pos[1]) * e]; f = r = 0 }
    // gait: sprinting needs breath and a forward direction
    const l = Math.hypot(f, r) || 1; f /= l; r /= l; const moving = f !== 0 || r !== 0, crouched = on('crouch') && this.grounded
    this.crouch += ((crouched ? 1 : 0) - this.crouch) * damp(9, dt)
    const sprint = moving && f > 0.5 && on('sprint') && !crouched && !this.tired, sprinting = sprint && this.speed > RUN * 0.8
    this.stamina = Math.max(0, Math.min(1, this.stamina + (sprinting ? -dt / 11 : dt / (moving ? 11 : 6)))); if (this.stamina <= 0) this.tired = true; else if (this.stamina > 0.3) this.tired = false
    let top = crouched ? CREEP : sprint ? SPRINT : this.running || (on('sprint') && moving) ? RUN : WALK; if (f < -0.1) top = Math.min(top, RUN) * 0.78; else if (f < 0.1) top = Math.min(top, RUN) * 0.9
    if (this.dip > 0.05) top *= 1 - Math.min(0.35, this.dip * 1.6)
    // momentum: acceleration is limited, stopping is a little quicker than starting, air control is weak
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), tx = (-s * f + c * r) * top, ty = (c * f + s * r) * top, dx = tx - this.vel.x, dy = ty - this.vel.y, d = Math.hypot(dx, dy)
    if (d > 1e-5) { const k = this.grounded ? (moving ? 9.5 : 11) : moving ? 4.5 : 0.8, cap = this.grounded ? (moving ? 15 : 20) : 9, a = Math.min(d * damp(k, dt), cap * dt); this.vel.x += (dx / d) * a; this.vel.y += (dy / d) * a } if (!moving && this.grounded && this.speed < 0.03) this.vel.set(0, 0)
    // jump
    this.wantJump = Math.max(0, this.wantJump - dt); this.airTime = this.grounded ? 0 : this.airTime + dt
    if (this.wantJump > 0 && free && (this.grounded || (this.airTime < COYOTE && this.vz <= 0)) && this.sit < 0.2) { this.wantJump = 0; this.vz = JUMP; this.grounded = false; this.airTime = 0.001; this.stamina = Math.max(0, this.stamina - 0.05); this.onJump?.() }
    // horizontal move with sliding; anything higher than a step blocks like a wall
    const from = this.pos, wx = this.vel.x * dt, wy = this.vel.y * dt; let to = W.move(from, wx, wy, RADIUS, this.feet)
    const reach = Math.hypot(wx, wy) + 3.2 * dt, got = Math.hypot(to[0] - from[0], to[1] - from[1]); if (got > reach) to = [from[0] + ((to[0] - from[0]) * reach) / got, from[1] + ((to[1] - from[1]) * reach) / got]
    const height = (p: P2) => Math.max(this.ground(...p), W.deck(p[0], p[1], this.feet)), limit = this.feet + (this.grounded ? STEP : 0.14)
    if (height(to) > limit) { const a: P2 = [to[0], from[1]], b: P2 = [from[0], to[1]]; to = height(a) <= limit ? a : height(b) <= limit ? b : from }
    this.pos = to; const mx = to[0] - from[0], my = to[1] - from[1], moved = Math.hypot(mx, my), h = height(to)
    if (this.grounded) { if (h >= this.feet - STEP) { this.feet = h; this.vz = 0 } else { this.grounded = false; this.vz = 0; this.airTime = 0 } }
    if (!this.grounded) {
      this.vz -= GRAVITY * dt; this.feet += this.vz * dt
      if (this.feet <= h && this.vz <= 0) { const v = -this.vz; this.feet = h; this.vz = 0; this.grounded = true; if (this.airTime > 0.1 || v > 1.5) { this.dipV += Math.min(1.9, v * 0.36); this.vel.multiplyScalar(0.86); this.onLand?.(v) } this.airTime = 0 }
    }
    this.level = this.grounded ? this.level + (this.feet - this.level) * damp(13, dt) : this.level + this.vz * dt + (this.feet - this.level) * damp(16, dt)
    // walls take the speed away, so the body does not run on the spot
    this.vel.x += (mx / dt - this.vel.x) * 0.35; this.vel.y += (my / dt - this.vel.y) * 0.35
    if (this.grounded && moved > 0) {
      this.distance += moved; const v = this.speed, back = f < -0.1 ? -1 : 1, o = this.phase, len = cycleLength(v) * (1 - this.crouch * 0.3); this.phase += (moved / len) * back
      const k = (p: number) => Math.floor((p - 0.07) * 2); if (k(this.phase) !== k(o) && v > 0.3) this.onStep?.(this.gait, (((k(this.phase) % 2) + 2) % 2) === 0)
    }
    this.dipStep(dt)
  }
  /** Knees give way after a landing: a damped spring. */
  private dipStep(dt: number) { this.dipV += (-140 * this.dip - 19 * this.dipV) * dt; this.dip = Math.max(-0.03, Math.min(0.3, this.dip + this.dipV * dt)) }
  private apply(dt: number) {
    const S = this.settings(), q = dt ? (S.smoothing > 0.01 ? damp(1 / (0.004 + 0.085 * S.smoothing), dt) : 1) : 1; this.yaw += (this.lookYaw - this.yaw) * q; this.pitch += (this.lookPitch - this.pitch) * q
    if (this.seat) { const o = wrap(this.lookYaw - this.seat.yaw); if (Math.abs(o) > 1.7) this.lookYaw = this.seat.yaw + 1.7 * Math.sign(o) }
    const v = this.speed, s = Math.sin(this.yaw), c = Math.cos(this.yaw), run = THREE.MathUtils.smoothstep(v, WALK, RUN), hard = THREE.MathUtils.smoothstep(v, RUN, SPRINT), P = Math.PI * 2 * this.phase, B = S.headBob
    this.bobA += ((this.grounded && !this.seat ? Math.min(1, v / WALK) : 0) - this.bobA) * damp(8, dt); const a = this.bobA * B * (1 - this.crouch * 0.5)
    const up = (-Math.cos(2 * P - 0.6) * 0.015 * (1 - run) + Math.cos(2 * P) * (0.026 + 0.014 * hard) * run) * a, side = Math.sin(P) * (0.008 + 0.006 * run) * a
    // weight: the head trails behind changes of speed and direction
    if (dt) { const e = damp(5.5, dt); this.lag.x += (this.vel.x - this.lag.x) * e; this.lag.y += (this.vel.y - this.lag.y) * e } else this.lag.copy(this.vel)
    const ax = this.vel.x - this.lag.x, ay = this.vel.y - this.lag.y, fwd = -s * ax + c * ay, rgt = c * ax + s * ay, e2 = damp(12, dt); this.sway.x += (fwd - this.sway.x) * e2; this.sway.y += (rgt - this.sway.y) * e2
    const eye = EYE - (EYE - CROUCH_EYE) * this.crouch - (EYE - SIT_EYE) * this.sit - 0.035 * hard - Math.max(0, this.dip) * 0.9, wx = -this.sway.x * 0.012 * B, wr = -this.sway.y * 0.012 * B + side
    this.camera.position.set(this.pos[0] - s * wx + c * wr, this.level + eye + up, -(this.pos[1] + c * wx + s * wr))
    this.camera.rotation.set(Math.max(-1.52, Math.min(1.52, this.pitch - this.sway.x * 0.0045 * B - Math.max(0, this.dip) * 0.12 * B + Math.sin(2 * P) * 0.0022 * run * a)), this.yaw, (-this.sway.y * 0.006 + Math.sin(P) * 0.0028 * (1 + run)) * B * Math.min(1, this.bobA + 0.4), 'YXZ')
    const fov = hard * 4.5 * B; this.fov += (fov - this.fov) * damp(5, dt)
  }
  /** Extra field of view while sprinting, in degrees. */
  get kick() { return this.fov }
  dispose() { this.off.forEach((f) => f()) }
}
