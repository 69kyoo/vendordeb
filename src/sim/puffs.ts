/** What a puff starts as. `grey`: 0 black to 1 white, 2 marks a splash of rain. */
export interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; /** Radius in metres, and what it gains per second. */ size: number; grow: number; alpha: number; life: number; grey: number }
/** Smoke, steam, spray and splashes from one store of fixed size. Nothing is created while playing; when it is full, the oldest makes room. */
export class Puffs {
  /** x, y, z, size and spin (or age of a splash), opacity, seed, grey: ready for the graphics card. */ readonly a: Float32Array; readonly b: Float32Array; private v: Float32Array; private t: Float32Array; private next = 0; /** Slots worth drawing. */ used = 0
  constructor(readonly max: number) { this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4); this.v = new Float32Array(max * 5); this.t = new Float32Array(max * 2) }
  add(p: Puff) {
    const i = this.next, k = i * 4; this.next = (i + 1) % this.max; this.used = Math.max(this.used, i + 1)
    this.a.set([p.x, p.y, p.z, p.size], k); this.b.set([p.grey > 1 ? 0 : Math.random() * 6.28, 0, Math.random(), p.grey], k); this.v.set([p.vx, p.vy, p.vz, p.grow, p.alpha], i * 5); this.t[i * 2] = 0; this.t[i * 2 + 1] = p.life
  }
  /** `wind`: metres per second east and south. */
  update(dt: number, wind: [number, number]) {
    let top = 0
    for (let i = 0; i < this.used; i++) {
      const k = i * 4, j = i * 5, life = this.t[i * 2 + 1]; if (!life) continue; const t = (this.t[i * 2] += dt), u = t / life; if (u >= 1) { this.t[i * 2 + 1] = 0; this.b[k + 1] = 0; continue }
      top = i + 1; const V = this.v; if (this.b[k + 3] > 1) { this.b[k] = u; this.b[k + 1] = V[j + 4]; continue }
      const s = Math.exp(-1.6 * dt); V[j] = wind[0] + (V[j] - wind[0]) * s; V[j + 1] *= Math.exp(-0.5 * dt); V[j + 2] = wind[1] + (V[j + 2] - wind[1]) * s
      this.a[k] += V[j] * dt; this.a[k + 1] += V[j + 1] * dt; this.a[k + 2] += V[j + 2] * dt; this.a[k + 3] += V[j + 3] * dt; this.b[k] += dt * (this.b[k + 2] - 0.5) * 0.9; this.b[k + 1] = V[j + 4] * Math.min(1, u * 8) * (1 - u) ** 1.5
    }
    this.used = top; if (this.next > top) this.next = top
  }
  clear() { this.t.fill(0); this.b.fill(0); this.used = this.next = 0 }
}
/** Turns a rate per second into whole pieces per frame without losing the rest. */
export class Drip { private rest = 0; take(rate: number, dt: number) { this.rest += rate * dt; const n = Math.floor(this.rest); this.rest -= n; return Math.min(n, 40) } }
