import { inPolygon, segDist } from './geo'
import type { P2 } from './types'
const CELL = 8
/** Static 2D collision world: wall segments and round obstacles in a uniform grid. */
export class CollisionWorld {
  private segs = new Map<string, [P2, P2][]>(); private discs = new Map<string, { x: number; y: number; r: number }[]>()
  bounds = { x0: -Infinity, x1: Infinity, y0: -Infinity, y1: Infinity }
  private put<T>(m: Map<string, T[]>, x0: number, y0: number, x1: number, y1: number, v: T) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) { const k = `${i},${j}`; const l = m.get(k); if (l) l.push(v); else m.set(k, [v]) }
  }
  addPolygon(p: P2[]) { p.forEach((a, i) => this.addSegment(a, p[(i + 1) % p.length])) }
  addSegment(a: P2, b: P2) { this.put(this.segs, Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1, [a, b]) }
  addDisc(x: number, y: number, r: number) { this.put(this.discs, x - r - 1, y - r - 1, x + r + 1, y + r + 1, { x, y, r }) }
  /** Moves a circle of radius r from `from` by (dx, dy), sliding along obstacles. Sub-steps keep it from tunnelling through walls. */
  move(from: P2, dx: number, dy: number, r: number): P2 {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * 0.6))); let [x, y] = from
    for (let s = 0; s < n; s++) {
      const px = x, py = y; x += dx / n; y += dy / n
      let hit = false
      for (let it = 0; it < 5; it++) {
        hit = false; const k = `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`
        for (const [a, b] of this.segs.get(k) ?? []) {
          const [d, t] = segDist(x, y, a, b); if (d >= r - 1e-6) continue
          const cx = a[0] + (b[0] - a[0]) * t, cy = a[1] + (b[1] - a[1]) * t
          // push back to the side the walker came from, even if the step overshot the wall line
          const nx = -(b[1] - a[1]), ny = b[0] - a[0], side = Math.sign((px - a[0]) * nx + (py - a[1]) * ny) || 1, l = Math.hypot(nx, ny) || 1
          let ox = x - cx, oy = y - cy; const crossed = t > 0 && t < 1 && ((x - a[0]) * nx + (y - a[1]) * ny) * side < 0
          if (d < 1e-6 || crossed) { ox = (nx / l) * side; oy = (ny / l) * side } else { ox /= d; oy /= d }
          x = cx + ox * r; y = cy + oy * r; hit = true
        }
        for (const o of this.discs.get(k) ?? []) { const d = Math.hypot(x - o.x, y - o.y), R = r + o.r; if (d < R - 1e-6) { const q = d || 1; x = o.x + ((x - o.x) / q) * R; y = o.y + ((y - o.y) / q) * R; hit = true } }
        if (!hit) break
      }
      if (hit) { x = px; y = py; break } // wedged in a corner: stay put
    }
    return [Math.min(this.bounds.x1, Math.max(this.bounds.x0, x)), Math.min(this.bounds.y1, Math.max(this.bounds.y0, y))]
  }
}
export const inside = inPolygon
