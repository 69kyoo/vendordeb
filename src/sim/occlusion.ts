/** Directions looked into around the viewer, a quarter of a degree apart. */
const RAYS = 1440, TURN = Math.PI * 2, FAR = 700, /** Walls further away than this hide too little to be worth the work. */ WALLS = 260
/** A wall's surface may lie this far behind the outline it was found at, and what stands in its recesses must stay visible. */
const DEEP = 3, BEHIND = 4
const ray = Array.from({ length: RAYS }, (_, i) => (i / RAYS) * TURN), CX = Float32Array.from(ray, Math.cos), CY = Float32Array.from(ray, Math.sin)
export const NONE = new Float32Array(0)
/** What tools/occluders.mjs found: x, y, x, y and height of every stretch of solid wall, outside on the right. */
export const openWalls = (b: ArrayBuffer) => new Float32Array(b).subarray(1)
/**
 * Tells what stands behind houses. Walls rise from flat ground, so for every direction one number is enough: the steepest view that the
 * walls passed so far still block. Going outwards ring by ring, a box is hidden when its top stays below that everywhere.
 * It is worked out from the eye of this very frame, so nothing appears late.
 */
export class Horizon {
  private n = 0; private b = new Float32Array(1024 * 5); /** Hidden from the eye, and from its mirror image below the wet ground. */ hid = new Uint8Array(1024); hidLow = new Uint8Array(1024)
  /** Boxes from near to far. */ order = new Int32Array(1024); private near = new Float32Array(1024); private reach = new Float32Array(1024)
  private up = new Float32Array(RAYS); private low = new Float32Array(RAYS); private wallAt = new Int32Array(FAR + 2); private boxAt = new Int32Array(FAR + 2); private nextWall: Int32Array; private nextBox = new Int32Array(1024); private at = [NaN, 0, 0, 0]; private was = false
  /** Trainer: nothing is left out. */ off = false
  constructor(private walls: Float32Array) { this.nextWall = new Int32Array(walls.length / 5) }
  get count() { return this.n }
  /** Registers a box on the map, which is never drawn from beyond `reach`; the number returned is its place in `hid`. */
  add(x0: number, y0: number, x1: number, y1: number, top: number, reach = Infinity) {
    if (this.n === this.hid.length) { const g = <T extends Float32Array | Uint8Array | Int32Array>(a: T) => { const o = new (a.constructor as new (n: number) => T)(a.length * 2); o.set(a as never); return o }; this.b = g(this.b); this.hid = g(this.hid); this.hidLow = g(this.hidLow); this.order = g(this.order); this.near = g(this.near); this.reach = g(this.reach); this.nextBox = g(this.nextBox) }
    this.b.set([x0, y0, x1, y1, top], this.n * 5); this.reach[this.n] = reach; this.at[0] = NaN; return this.n++
  }
  /** `x`, `y`: the eye on the map, `e`: its height, `ground`: the plane that mirrors. */
  see(x: number, y: number, e: number, ground: number) {
    const A = this.at; if (Math.abs(A[0] - x) + Math.abs(A[1] - y) + Math.abs(A[2] - e) + Math.abs(A[3] - ground) < 1e-4 && this.was === this.off) return; this.was = this.off; this.at = [x, y, e, ground]
    const { walls: W, b: B, up, low, wallAt, boxAt, nextWall, nextBox, hid, hidLow, order } = this, under = 2 * ground - e; up.fill(-1e9); low.fill(-1e9); wallAt.fill(-1); boxAt.fill(-1)
    for (let i = 0, k = 0; k < W.length; i++, k += 5) {
      const ax = W[k] - x, ay = W[k + 1] - y, bx = W[k + 2] - x, by = W[k + 3] - y; const q = Math.max(ax * ax + ay * ay, bx * bx + by * by); if (q > WALLS * WALLS || ax * by - ay * bx >= 0) continue // too far, or seen from inside the house
      const d = Math.sqrt(q) + BEHIND, r = Math.ceil(d); nextWall[i] = wallAt[r]; wallAt[r] = i
    }
    for (let i = this.n - 1; i >= 0; i--) {
      const k = i * 5, dx = Math.max(B[k] - x, 0, x - B[k + 2]), dy = Math.max(B[k + 1] - y, 0, y - B[k + 3]), d = Math.sqrt(dx * dx + dy * dy); this.near[i] = d; const r = Math.min(FAR, Math.floor(d)); nextBox[i] = boxAt[r]; boxAt[r] = i
    }
    let o = 0
    for (let r = 0; r <= FAR; r++) {
      for (let i = wallAt[r]; i >= 0; i = nextWall[i]) this.raise(i * 5, x, y, e, under)
      for (let i = boxAt[r]; i >= 0; i = nextBox[i]) { order[o++] = i; if (this.off || this.near[i] < 1) hid[i] = hidLow[i] = 0; else if (this.near[i] > this.reach[i]) hid[i] = hidLow[i] = 1; else this.test(i, x, y, e, under) }
    }
  }
  private raise(k: number, x: number, y: number, e: number, under: number) {
    const W = this.walls, ax = W[k] - x, ay = W[k + 1] - y, bx = W[k + 2] - x, by = W[k + 3] - y, h = W[k + 4], nx = by - ay, ny = ax - bx, c = nx * ax + ny * ay, up = this.up, low = this.low
    // the outside is on the right, so from there the wall runs clockwise: from b to a
    let f = (Math.atan2(by, bx) / TURN) * RAYS, t = (Math.atan2(ay, ax) / TURN) * RAYS; if (t < f) t += RAYS; if (t - f > RAYS / 2) return; f = Math.ceil(f); t = Math.floor(t)
    for (let i = f; i <= t; i++) {
      const j = i < 0 ? i + RAYS : i >= RAYS ? i - RAYS : i, q = nx * CX[j] + ny * CY[j], d = c / q; if (!(d > 0)) continue
      const s = h >= e ? (h - e) / (d + DEEP) : (h - e) / d; if (s > up[j]) up[j] = s; if (h >= e) { const m = (h - under) / (d + DEEP); if (m > low[j]) low[j] = m }
    }
  }
  private test(i: number, x: number, y: number, e: number, under: number) {
    const B = this.b, k = i * 5, x0 = B[k] - x, y0 = B[k + 1] - y, x1 = B[k + 2] - x, y1 = B[k + 3] - y, top = B[k + 4], d = this.near[i], m = Math.atan2((y0 + y1) / 2, (x0 + x1) / 2); let lo = 0, hi = 0
    for (let c = 0; c < 4; c++) { let a = Math.atan2(c & 1 ? y0 : y1, c & 2 ? x0 : x1) - m; if (a > Math.PI) a -= TURN; else if (a < -Math.PI) a += TURN; if (a < lo) lo = a; if (a > hi) hi = a }
    const f = Math.floor(((m + lo) / TURN) * RAYS) - 1, t = Math.ceil(((m + hi) / TURN) * RAYS) + 1, s = top >= e ? (top - e) / d : (top - e) / Math.hypot(Math.max(-x0, x1), Math.max(-y0, y1)), u = (top - under) / d; let a = 1, b = 1
    for (let q = f; q <= t && (a || b); q++) { const j = q < 0 ? q + RAYS : q >= RAYS ? q - RAYS : q; if (a && this.up[j] < s) a = 0; if (b && this.low[j] < u) b = 0 }
    this.hid[i] = a; this.hidLow[i] = b
  }
}
