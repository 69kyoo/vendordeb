import * as THREE from 'three'
import { Batch } from '../batch'
import type { CityData, P2 } from '../types'
import type { GroundMask } from '../mask'
export const ROAD_Y = -0.1
/** Paving, carriageways, kerbs, markings and rails, all from OSM geometry. */
export function buildGround(c: CityData, mask: GroundMask, mats: Record<string, THREE.Material>) {
  const b = new Batch(140)
  for (const [n, polys] of Object.entries(c.regions)) {
    const m = n === 'parking' ? 'lane' : n === 'water' ? 'square' : n === 'bed' ? 'soil' : n
    for (const p of polys) b.flat(m, p, n === 'road' ? ROAD_Y : 0)
  }
  const strip = (m: string, a: P2, q: P2, w: number, y0: number, y1: number, off = 0, col?: THREE.Color) => {
    const l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l < 1e-3) return
    const nx = -(q[1] - a[1]) / l, ny = (q[0] - a[0]) / l, o = (p: P2, s: number): number[] => [p[0] + nx * s, 0, -(p[1] + ny * s)]
    const A = o(a, off - w / 2), B = o(q, off - w / 2), C = o(q, off + w / 2), D = o(a, off + w / 2)
    b.face(m, [[A[0], y0, A[2]], [B[0], y1, B[2]], [C[0], y1, C[2]], [D[0], y0, D[2]]], [[0, 0], [l, 0], [l, w], [0, w]], [0, 1, 0], col)
  }
  for (const l of c.curbs) for (let i = 0; i + 1 < l.length; i++) {
    const a = l[i], q = l[i + 1]
    strip('curb', a, q, 0.17, 0.012, 0.012)
    const L = Math.hypot(q[0] - a[0], q[1] - a[1]), nx = -(q[1] - a[1]) / L * 0.085, ny = (q[0] - a[0]) / L * 0.085
    b.wall('curb', [a[0] - nx, a[1] - ny], [q[0] - nx, q[1] - ny], ROAD_Y, 0.012, [0, 0, L, 0.11]); b.wall('curb', [q[0] + nx, q[1] + ny], [a[0] + nx, a[1] + ny], ROAD_Y, 0.012, [0, 0, L, 0.11])
  }
  for (const [x, y, a, w] of c.zebra) {
    const dx = Math.cos(a), dy = Math.sin(a), n = Math.floor(w / 1.0)
    for (let i = 0; i < n; i++) { const s = (i - (n - 1) / 2) * 1.0, cx = x - dy * s, cy = y + dx * s; strip('paint', [cx - dx * 1.7, cy - dy * 1.7], [cx + dx * 1.7, cy + dy * 1.7], 0.5, ROAD_Y + 0.012, ROAD_Y + 0.012) }
  }
  const walk = (l: P2[], step: number, f: (a: P2, q: P2, i: number) => void) => {
    let i = 0
    for (let k = 0; k + 1 < l.length; k++) { const a = l[k], q = l[k + 1], L = Math.hypot(q[0] - a[0], q[1] - a[1]), n = Math.max(1, Math.round(L / step)); for (let j = 0; j < n; j++) f([a[0] + (q[0] - a[0]) * j / n, a[1] + (q[1] - a[1]) * j / n], [a[0] + (q[0] - a[0]) * (j + 1) / n, a[1] + (q[1] - a[1]) * (j + 1) / n], i++) }
  }
  for (const l of c.marks) walk(l, 3, (a, q, i) => { if (i % 2 && mask.at(a[0], a[1]) === 'road' && mask.at(q[0], q[1]) === 'road') strip('paint', a, q, 0.12, ROAD_Y + 0.012, ROAD_Y + 0.012) })
  for (const l of c.tracks) walk(l, 2, (a, q) => {
    const y = (p: P2) => (mask.at(p[0], p[1]) === 'road' ? ROAD_Y : 0) + 0.008, y0 = y(a), y1 = y(q)
    strip('rail', a, q, 0.4, y0, y1, 0.755); strip('rail', q, a, 0.4, y1, y0, 0.755)
  })
  return b.build(mats, { cast: false })
}
