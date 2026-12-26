import { inPolygon, segDist } from './geo'
import type { P2 } from './types'
const CELL = 8
interface Seg { a: P2; b: P2; top: number; vault?: number }
export interface Disc { x: number; y: number; r: number; top: number }
interface Deck { p: P2[]; top: number }
const ALWAYS = Infinity
/**
 * Static collision world: wall segments and round obstacles in a uniform grid.
 * Every obstacle has a top. Feet above the top pass over it, and discs or decks can be stood on.
 */
export class CollisionWorld {
  private segs = new Map<string, Seg[]>(); private discs = new Map<string, Disc[]>(); private decks = new Map<string, Deck[]>()
  /** Obstacles that change their place: the parked car. */ movers: Disc[] = []
  bounds = { x0: -Infinity, x1: Infinity, y0: -Infinity, y1: Infinity }
  private put<T>(m: Map<string, T[]>, x0: number, y0: number, x1: number, y1: number, v: T) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) { const k = `${i},${j}`; const l = m.get(k); if (l) l.push(v); else m.set(k, [v]) }
  }
  addPolygon(p: P2[], top = ALWAYS) {
    p.forEach((a, i) => this.addSegment(a, p[(i + 1) % p.length], top))
    if (top < ALWAYS) { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); this.put(this.decks, Math.min(...xs) - 0.3, Math.min(...ys) - 0.3, Math.max(...xs) + 0.3, Math.max(...ys) + 0.3, { p, top }) }
  }
  /** Building outlines: what the outside camera may not look through and where nobody may be put down. */
  private prints = new Map<string, { p: P2[]; holes: P2[][] }[]>(); private sights = new Map<string, [P2, P2][]>()
  addFootprint(p: P2[], holes: P2[][] = []) {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); this.put(this.prints, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), { p, holes })
    for (const l of [p, ...holes]) l.forEach((a, i) => { const b = l[(i + 1) % l.length]; this.put<[P2, P2]>(this.sights, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), [a, b]) })
  }
  /** Inside a building (courtyards are outside). */
  inBuilding(x: number, y: number) { return (this.prints.get(`${Math.floor(x / CELL)},${Math.floor(y / CELL)}`) ?? []).some((b) => inPolygon(x, y, b.p) && !b.holes.some((h) => inPolygon(x, y, h))) }
  /** Free length of a short horizontal ray (unit direction) before it meets a building. */
  sight(x: number, y: number, dx: number, dy: number, far: number) {
    let best = far; const seen = new Set<string>()
    for (let t = 0; ; t = Math.min(far, t + 1)) {
      for (const o of [-0.01, 0.01]) { const k = `${Math.floor((x + dx * t + o) / CELL)},${Math.floor((y + dy * t + o) / CELL)}`; if (seen.has(k)) continue; seen.add(k); for (const [a, b] of this.sights.get(k) ?? []) { const ex = b[0] - a[0], ey = b[1] - a[1], q = dx * ey - dy * ex; if (Math.abs(q) < 1e-9) continue; const ax = a[0] - x, ay = a[1] - y, d = (ax * ey - ay * ex) / q, u = (ax * dy - ay * dx) / q; if (d >= 0 && d < best && u >= 0 && u <= 1) best = d } }
      if (t >= far) return best
    }
  }
  /** Whether someone can be put down here: nothing touched, not indoors, not in a planted bed, and with room to walk off. */
  free(x: number, y: number, r: number) { return this.clear(x, y, r) && !this.inBuilding(x, y) && !this.keepOut.some((k) => inPolygon(x, y, k)) && this.roomy([x, y], r) }
  /** The point itself, or the closest one around it where a walker can stand. */
  nearestFree([x, y]: P2, r: number, far = 160): P2 | undefined {
    const b = this.bounds; x = Math.min(b.x1 - 1, Math.max(b.x0 + 1, x)); y = Math.min(b.y1 - 1, Math.max(b.y0 + 1, y)); if (this.free(x, y, r)) return [x, y]
    for (let d = 0.4; d < far; d += d < 12 ? 0.4 : 1.2) for (let i = 0, n = Math.ceil((d * 2 * Math.PI) / (d < 12 ? 0.6 : 1.6)); i < n; i++) { const a = (i / n) * 2 * Math.PI, p: P2 = [x + Math.cos(a) * d, y + Math.sin(a) * d]; if (this.free(...p, r)) return p }
    return
  }
  /** Every obstacle once, for the trainer's outlines. */
  outlines() {
    const l: { p: P2[]; top: number; kind: 'wall' | 'stand' | 'vault' }[] = [], S = new Set<Seg>(), D = new Set<Disc>(); this.segs.forEach((c) => c.forEach((s) => S.add(s))); this.discs.forEach((c) => c.forEach((d) => D.add(d)))
    for (const s of S) l.push({ p: [s.a, s.b], top: s.vault ?? s.top, kind: s.vault !== undefined ? 'vault' : s.top < ALWAYS ? 'stand' : 'wall' })
    for (const d of D) l.push({ p: Array.from({ length: 11 }, (_, i) => [d.x + Math.cos((i / 10) * 2 * Math.PI) * d.r, d.y + Math.sin((i / 10) * 2 * Math.PI) * d.r] as P2), top: d.top, kind: d.top < ALWAYS ? 'stand' : 'wall' })
    return l
  }
  /** Low barriers that can be vaulted. `keepOut`: planted ground behind them where nobody should land. */
  private keepOut: P2[][] = []
  addBarrier(l: P2[], vault: number, closed = false) { if (closed) this.keepOut.push(l); for (let i = 0; i + (closed ? 0 : 1) < l.length; i++) this.addSegment(l[i], l[(i + 1) % l.length], ALWAYS, vault) }
  addSegment(a: P2, b: P2, top = ALWAYS, vault?: number) { this.put(this.segs, Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1, { a, b, top, vault }) }
  addDisc(x: number, y: number, r: number, top = ALWAYS) { this.put(this.discs, x - r - 1, y - r - 1, x + r + 1, y + r + 1, { x, y, r, top }) }
  /** Highest low obstacle under a point that feet at height z can rest on. */
  deck(x: number, y: number, z: number): number {
    const k = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`; let h = -Infinity
    for (const o of this.discs.get(k) ?? []) if (o.top <= z + 0.12 && o.top > h && Math.hypot(x - o.x, y - o.y) < o.r + 0.16) h = o.top
    for (const o of this.decks.get(k) ?? []) if (o.top <= z + 0.12 && o.top > h && (inPolygon(x, y, o.p) || o.p.some((a, i) => segDist(x, y, a, o.p[(i + 1) % o.p.length])[0] < 0.24))) h = o.top
    return h
  }
  /** Whether a circle on the ground touches nothing. `move` cannot answer this: it also stays put when it is wedged. */
  clear(x: number, y: number, r: number): boolean {
    const k = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`, b = this.bounds; if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return false
    return !(this.segs.get(k) ?? []).some((s) => segDist(x, y, s.a, s.b)[0] < r - 0.01) && !(this.discs.get(k) ?? []).some((d) => Math.hypot(x - d.x, y - d.y) < r + d.r - 0.01) && !this.movers.some((d) => Math.hypot(x - d.x, y - d.y) < r + d.r - 0.01)
  }
  /** Whether someone standing here can walk off in at least one direction. */
  private roomy([x, y]: P2, r: number) { for (let k = 0; k < 8; k++) { const c = Math.cos(k * Math.PI / 4), s = Math.sin(k * Math.PI / 4); if ([0.3, 0.6, 0.9, 1.2].every((d) => this.clear(x + c * d, y + s * d, r))) return true } return false }
  /** Looks for a low barrier straight ahead and a clear landing spot behind it. */
  vault(p: P2, dx: number, dy: number, reach: number, r: number): { to: P2; top: number } | undefined {
    const far = reach + 4.4, segs = new Set<Seg>(), discs = new Set<Disc>()
    for (let t = 0; t <= far + 2; t += 2) { const k = `${Math.floor((p[0] + dx * t) / CELL)},${Math.floor((p[1] + dy * t) / CELL)}`; this.segs.get(k)?.forEach((s) => segs.add(s)); this.discs.get(k)?.forEach((d) => discs.add(d)) }
    let first = Infinity, last = 0, top = 0, wall = Infinity
    for (const s of segs) {
      const ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1], q = dx * ey - dy * ex; if (Math.abs(q) < 1e-6) continue
      const ax = s.a[0] - p[0], ay = s.a[1] - p[1], t = (ax * ey - ay * ex) / q, u = (ax * dy - ay * dx) / q; if (t < 0 || t > far || u < 0 || u > 1) continue
      if (s.vault === undefined) { if (s.top === ALWAYS) wall = Math.min(wall, t) } else { first = Math.min(first, t); last = Math.max(last, t); top = Math.max(top, s.vault) }
    }
    if (first > reach) return
    for (const d of discs) { const t = (d.x - p[0]) * dx + (d.y - p[1]) * dy; if (t > 0 && t < far && Math.abs((d.x - p[0]) * dy - (d.y - p[1]) * dx) < d.r + r * 0.8) wall = Math.min(wall, t - d.r) }
    for (let t = first + r + 0.2; t <= first + 4.2 && t + r < wall; t += 0.2) { const q: P2 = [p[0] + dx * t, p[1] + dy * t]; if (this.keepOut.some((k) => inPolygon(q[0], q[1], k))) continue; if (this.clear(q[0], q[1], r) && this.roomy(q, r)) return { to: q, top } }
    return
  }
  /** Moves a circle of radius r from `from` by (dx, dy), sliding along obstacles. Sub-steps keep it from tunnelling through walls. */
  move(from: P2, dx: number, dy: number, r: number, z = 0): P2 {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * 0.6))); let [x, y] = from
    for (let s = 0; s < n; s++) {
      const px = x, py = y; x += dx / n; y += dy / n
      let hit = false
      for (let it = 0; it < 5; it++) {
        hit = false; const k = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`
        for (const { a, b, top } of this.segs.get(k) ?? []) {
          if (z >= top - 0.12) continue
          const [d, t] = segDist(x, y, a, b); if (d >= r - 1e-6) continue
          const cx = a[0] + (b[0] - a[0]) * t, cy = a[1] + (b[1] - a[1]) * t
          // push back to the side the walker came from, even if the step overshot the wall line
          const nx = -(b[1] - a[1]), ny = b[0] - a[0], side = Math.sign((px - a[0]) * nx + (py - a[1]) * ny) || 1, l = Math.hypot(nx, ny) || 1
          let ox = x - cx, oy = y - cy; const crossed = t > 0 && t < 1 && ((x - a[0]) * nx + (y - a[1]) * ny) * side < 0
          if (d < 1e-6 || crossed) { ox = (nx / l) * side; oy = (ny / l) * side } else { ox /= d; oy /= d }
          x = cx + ox * r; y = cy + oy * r; hit = true
        }
        for (const o of this.movers.length ? [...(this.discs.get(k) ?? []), ...this.movers] : this.discs.get(k) ?? []) { if (z >= o.top - 0.12) continue; const d = Math.hypot(x - o.x, y - o.y), R = r + o.r; if (d < R - 1e-6) { const q = d || 1; x = o.x + ((x - o.x) / q) * R; y = o.y + ((y - o.y) / q) * R; hit = true } }
        if (!hit) break
      }
      if (hit) { x = px; y = py; break } // wedged in a corner: stay put
    }
    return [Math.min(this.bounds.x1, Math.max(this.bounds.x0, x)), Math.min(this.bounds.y1, Math.max(this.bounds.y0, y))]
  }
}
/** Outlines of the modelled statues, lamps, tables and so on. Benches have their own seat-high shape, and low flat things are stepped over. */
export function addSolids(w: CollisionWorld, l: { n: string; top: number; p: P2[] }[]) {
  for (const s of l) if (s.n !== 'Pad' && s.top > 0.35 && s.p.length > 2) w.addPolygon(s.p, s.top < 1.5 ? s.top : ALWAYS)
}
export const inside = inPolygon
