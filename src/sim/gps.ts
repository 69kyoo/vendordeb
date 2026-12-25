import { BOUNDS } from './bounds'
import type { CityData, P2 } from './types'
const S = 3, W = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / S), H = Math.ceil((BOUNDS.y1 - BOUNDS.y0) / S), SHUT = 0, D = Math.SQRT2
/** How much a metre costs on each kind of ground: the route keeps to pavements and squares, crosses roads where it must and leaves lawns and yards to the last. Drawn in this order. */
const COST: [string, number][] = [['yard', 5], ['grass', 4], ['parking', 2.4], ['road', 2.2], ['tram', 1.8], ['cycle', 1.2], ['lane', 1.2], ['walk', 1], ['foot', 1], ['platform', 1], ['square', 1], ['bed', SHUT], ['water', SHUT]]
const length = (l: P2[]) => { let s = 0; for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s }

/** Walking routes through the real street plan. Works on a grid, because many passages have no name or no line of their own in OpenStreetMap. */
export class Gps {
  /** Cost of every cell; 0 is closed. */ readonly grid = new Float32Array(W * H)
  constructor(c: Pick<CityData, 'regions' | 'buildings' | 'church' | 'kistemplom' | 'beds'>) {
    this.grid.fill(5); for (const [n, k] of COST) for (const p of c.regions[n] ?? []) this.fill(p, k)
    for (const b of c.buildings) this.fill([b.p, ...(b.holes ?? [])], SHUT); for (const p of [c.church, c.kistemplom, ...c.beds]) this.fill([p], SHUT)
    // a little room beside walls, so that the line does not scrape along them
    const g = this.grid, near: number[] = []; for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i; if (g[k] && (!g[k - 1] || !g[k + 1] || !g[k - W] || !g[k + W])) near.push(k) } for (const k of near) g[k] += 0.8
  }
  /** Even-odd fill of rings, sampled at the middle of the cells. */
  private fill(rings: P2[][], cost: number) {
    let lo = Infinity, hi = -Infinity; for (const [, y] of rings[0]) { lo = Math.min(lo, y); hi = Math.max(hi, y) }
    for (let j = Math.max(0, Math.floor((lo - BOUNDS.y0) / S)); j <= Math.min(H - 1, Math.floor((hi - BOUNDS.y0) / S)); j++) {
      const y = BOUNDS.y0 + (j + 0.5) * S, x: number[] = []; for (const r of rings) for (let a = 0, b = r.length - 1; a < r.length; b = a++) if (r[a][1] > y !== r[b][1] > y) x.push(r[a][0] + ((y - r[a][1]) / (r[b][1] - r[a][1])) * (r[b][0] - r[a][0]))
      x.sort((a, b) => a - b); for (let k = 0; k + 1 < x.length; k += 2) for (let i = Math.max(0, Math.ceil((x[k] - BOUNDS.x0) / S - 0.5)); i <= Math.min(W - 1, Math.floor((x[k + 1] - BOUNDS.x0) / S - 0.5)); i++) this.grid[j * W + i] = cost
    }
  }
  private cell([x, y]: P2) { return Math.max(0, Math.min(H - 1, Math.floor((y - BOUNDS.y0) / S))) * W + Math.max(0, Math.min(W - 1, Math.floor((x - BOUNDS.x0) / S))) }
  private mid = (k: number): P2 => [BOUNDS.x0 + ((k % W) + 0.5) * S, BOUNDS.y0 + (Math.floor(k / W) + 0.5) * S]
  cost(p: P2) { return this.grid[this.cell(p)] }
  /** Shortest walk from a to b. If b lies inside a house or a closed yard, it ends at the closest point that can be reached. */
  route(a: P2, b: P2): P2[] {
    const g = this.grid, from = this.cell(a), to = this.cell(b), G = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), tx = to % W, ty = Math.floor(to / W)
    const far = (k: number) => { const dx = Math.abs((k % W) - tx), dy = Math.abs(Math.floor(k / W) - ty); return Math.max(dx, dy) + (D - 1) * Math.min(dx, dy) }
    const heap: number[] = [], key: number[] = [], push = (k: number, f: number) => { let i = heap.length; heap.push(k); key.push(f); while (i) { const p = (i - 1) >> 1; if (key[p] <= key[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [key[p], key[i]] = [key[i], key[p]]; i = p } }
    const pop = () => { const r = heap[0], k = heap.pop()!, f = key.pop()!; if (heap.length) { heap[0] = k; key[0] = f; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && key[c] < key[m]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [key[m], key[i]] = [key[i], key[m]]; i = m } } return r }
    G[from] = 0; push(from, far(from)); let best = from, close = far(from)
    while (heap.length) {
      const k = pop(); if (done[k]) continue; done[k] = 1; const h = far(k); if (h < close) { close = h; best = k } if (k === to) break; const x = k % W, y = Math.floor(k / W), inside = !g[k]
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || x + dx >= W || y + dy < 0 || y + dy >= H) continue; const n = k + dy * W + dx, c = g[n]
        // whoever starts in a closed cell (on a flower bed, beside a wall) may leave it, nobody may enter one
        if (done[n] || (!c && !(inside && Math.hypot((n % W) - (from % W), Math.floor(n / W) - Math.floor(from / W)) < 5))) continue; if (dx && dy && !inside && (!g[k + dx] || !g[k + dy * W])) continue
        const v = G[k] + (c || 9) * (dx && dy ? D : 1); if (v < G[n]) { G[n] = v; prev[n] = k; push(n, v + h * 0 + far(n)) }
      }
    }
    const cells: number[] = []; for (let k = best; k >= 0; k = prev[k]) cells.push(k); cells.reverse()
    const pts: P2[] = [a, ...cells.slice(1).map(this.mid)]; if (best === to && g[to]) pts[Math.max(1, pts.length - 1)] = b; return this.taut(pts)
  }
  /** Average cost of walking straight from p to q, Infinity through a wall. */
  private straight(p: P2, q: P2) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / (S / 2))); let s = 0; for (let i = 1; i < n; i++) { const c = this.cost([p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n]); if (!c) return Infinity; s += c } return n > 1 ? (s / (n - 1)) * L : L }
  /** Pulls the staircase of cells straight wherever that is no worse to walk. */
  private taut(l: P2[]) {
    if (l.length < 3) return l; const sum = [0]; for (let i = 1; i < l.length; i++) sum.push(sum[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) * (this.cost(l[i]) || 9))
    const out = [l[0]]; let i = 0; while (i < l.length - 1) { let j = Math.min(l.length - 1, i + 70); while (j > i + 1 && this.straight(l[i], l[j]) > (sum[j] - sum[i]) * 1.02) j--; out.push(l[j]); i = j } return out
  }
}

/** Keeps the line to the waypoint up to date while the runner moves: cuts off what is behind and plans again after a wrong turn. */
export class Navigator {
  line: P2[] = []; private to = ''
  constructor(private gps: Gps) {}
  update(p: P2, goal?: P2) {
    if (!goal) { this.line = []; this.to = ''; return this.line }
    const id = goal.join(); let d = Infinity, at = 0, q = p
    if (id === this.to) for (let i = 0; i + 1 < this.line.length; i++) { const [a, b] = [this.line[i], this.line[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), e = Math.hypot(a[0] + dx * t - p[0], a[1] + dy * t - p[1]); if (e < d) { d = e; at = i; q = [a[0] + dx * t, a[1] + dy * t] } }
    if (d > 14) { this.to = id; this.line = this.gps.route(p, goal) } else this.line = [q, ...this.line.slice(at + 1)]
    return this.line
  }
  /** Metres left along the streets. */ get left() { return length(this.line) }
}
