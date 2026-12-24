import type { P2 } from './types'
/** Local tangent frame: metres east (x) and north (y) of 47.5315 N, 21.6245 E. three.js uses x = east, z = -north. */
export const ORIGIN = { lat: 47.5315, lon: 21.6245 }
const KX = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180), KY = 111195
export const toLocal = (lat: number, lon: number): P2 => [(lon - ORIGIN.lon) * KX, (lat - ORIGIN.lat) * KY]
export const toLatLon = (x: number, y: number): P2 => [ORIGIN.lat + y / KY, ORIGIN.lon + x / KX]
export const signedArea = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) / 2
export const ccw = (p: P2[]) => (signedArea(p) < 0 ? [...p].reverse() : p)
export function inPolygon(x: number, y: number, p: P2[]) {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}
/** Distance from a point to segment ab, plus the parameter along it. */
export function segDist(x: number, y: number, a: P2, b: P2): [number, number] {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0
  return [Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t), t]
}
/** Small deterministic random generator, so the scene is identical on every visit. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** Centripetal-ish Catmull-Rom resampling (about 1.5 m) so that rails surveyed with few points bend smoothly. Only the walkable area is refined. */
export function smoothLine(l: P2[]): P2[] {
  const o: P2[] = []
  for (let i = 0; i + 1 < l.length; i++) {
    const p1 = l[i], p2 = l[i + 1], L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); o.push(p1)
    if (L < 2 || Math.min(Math.abs(p1[1]), Math.abs(p2[1])) > 460) continue
    const lim = (q: P2 | undefined, a: P2, b: P2): P2 => { if (!q) return [2 * a[0] - b[0], 2 * a[1] - b[1]]; const d = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, k = Math.min(1, L / d) + Math.max(0, L / d - 1) * 1; return [a[0] + (q[0] - a[0]) * k, a[1] + (q[1] - a[1]) * k] }
    const p0 = lim(l[i - 1], p1, p2), p3 = lim(l[i + 2], p2, p1), n = Math.min(60, Math.ceil(L / 1.5))
    for (let k = 1; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3)) as P2) }
  }
  if (l.length) o.push(l[l.length - 1]); return o
}
