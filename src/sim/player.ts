import * as THREE from 'three'
import type { CollisionWorld } from './collision'
import type { P2, Settings } from './types'
export const EYE = 1.7, WALK = 1.65, FAST = 4.2, RADIUS = 0.5
/** First-person walker: pointer-lock look, WASD, eased speed, gentle head movement. */
export class Player {
  pos: P2 = [0, 0]; yaw = 0; pitch = 0; enabled = false; distance = 0; onStep?: () => void
  private keys = new Set<string>(); private vel = new THREE.Vector2(); private h = 0; private bob = 0; private off: (() => void)[] = []
  constructor(readonly camera: THREE.PerspectiveCamera, private world: CollisionWorld, private ground: (x: number, y: number) => number, private settings: () => Settings, private active: () => boolean, private looking: (e: MouseEvent) => boolean) {
    const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void) => { window.addEventListener(t, f); this.off.push(() => window.removeEventListener(t, f)) }
    on('keydown', (e) => { if (!this.enabled || !this.active()) return; this.keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault() })
    on('keyup', (e) => this.keys.delete(e.code)); on('blur', () => this.keys.clear())
    on('mousemove', (e) => {
      if (!this.enabled || !this.looking(e)) return
      const s = this.settings(), k = 0.0021 * s.sensitivity, mx = Math.max(-220, Math.min(220, e.movementX)), my = Math.max(-220, Math.min(220, e.movementY))
      this.yaw -= mx * k; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - my * k * (s.invertY ? -1 : 1)))
    })
  }
  release() { this.keys.clear() }
  place(p: P2, yaw: number, pitch = 0) { this.pos = [...p]; this.yaw = yaw; this.pitch = pitch; this.h = this.ground(...p); this.apply() }
  update(dt: number) {
    if (this.enabled) {
      const k = this.keys, f = +(k.has('KeyW') || k.has('ArrowUp')) - +(k.has('KeyS') || k.has('ArrowDown')), r = +(k.has('KeyD') || k.has('ArrowRight')) - +(k.has('KeyA') || k.has('ArrowLeft'))
      const l = Math.hypot(f, r) || 1, sp = k.has('ShiftLeft') || k.has('ShiftRight') ? FAST : WALK, s = Math.sin(this.yaw), c = Math.cos(this.yaw)
      const tx = ((-s * f + c * r) / l) * sp, ty = ((c * f + s * r) / l) * sp, e = 1 - Math.exp(-dt * 9); this.vel.x += (tx - this.vel.x) * e; this.vel.y += (ty - this.vel.y) * e
      const before = this.pos; this.pos = this.world.move(before, this.vel.x * dt, this.vel.y * dt, RADIUS)
      const d = Math.hypot(this.pos[0] - before[0], this.pos[1] - before[1]); this.distance += d
      const stride = sp === FAST ? 1.15 : 0.78, b0 = Math.floor(this.bob); this.bob += d / stride; if (Math.floor(this.bob) !== b0) this.onStep?.()
      if (dt > 0) { this.vel.x += ((this.pos[0] - before[0]) / dt - this.vel.x) * 0.5; this.vel.y += ((this.pos[1] - before[1]) / dt - this.vel.y) * 0.5 }
    }
    this.h += (this.ground(...this.pos) - this.h) * (1 - Math.exp(-dt * 11)); this.apply()
  }
  private apply() {
    const a = Math.min(1, this.vel.length() / WALK) * (this.enabled ? 1 : 0)
    this.camera.position.set(this.pos[0], this.h + EYE + Math.sin(this.bob * Math.PI * 2 - 1.57) * 0.016 * a, -this.pos[1]); this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.bob * Math.PI) * 0.0016 * a, 'YXZ')
  }
  dispose() { this.off.forEach((f) => f()) }
}
