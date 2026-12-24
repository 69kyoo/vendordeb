import * as THREE from 'three'
import { Batch } from '../batch'
import { ccw, rng, segDist } from '../geo'
import { FACADES, type FacadeDef } from '../../data-facades'
import { RAISED } from '../../data-relief'
import type { BuildingData, CityData, P2 } from '../types'
const len = (a: P2, b: P2) => Math.hypot(b[0] - a[0], b[1] - a[1])
const lerp = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
function facadeFor(b: BuildingData, p: P2, q: P2): FacadeDef | undefined {
  const L = len(p, q), m = lerp(p, q, 0.5), own = FACADES.filter((f) => f.id === b.id)
  for (const f of own) if (f.a && f.b) {
    const W = len(f.a, f.b), dot = ((q[0] - p[0]) * (f.b[0] - f.a[0]) + (q[1] - p[1]) * (f.b[1] - f.a[1])) / (L * W)
    if (dot > 0.8 && segDist(m[0], m[1], f.a, f.b)[0] < 2.6) return f
  }
  return own.find((f) => f.rep && L > 2.2)
}
/** Extrudes OSM footprints. Photo facades where a licensed photograph exists, generic tiles (approximation) elsewhere. */
export function buildBuildings(c: CityData, roofs: Float32Array, mats: Record<string, THREE.Material>) {
  const B = new Batch(110), white = new THREE.Color(1, 1, 1), stone = new THREE.Color('#d8d2c6')
  /** Wall plus everything that stands out of it: balconies, bays, awnings, sills and window heads, with the same picture on their front. */
  const put = (m: string, a: P2, b: P2, y0: number, y1: number, uv: [number, number, number, number], col?: THREE.Color) => {
    B.wall(m, a, b, y0, y1, uv, col); const parts = RAISED[m.replace('f:', '')], L = len(a, b); if (!parts || L < 0.6 || y1 <= y0 || Math.abs(a[0]) > 340 || Math.abs(a[1]) > 400) return
    const [u0, v0, u1, v1] = uv, n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], lo = Math.min(u0, u1), hi = Math.max(u0, u1), at: P2 = [(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2], C = col ?? white
    for (const [pu0, pv0, pu1, pv1, d, awn] of parts) for (let k = Math.floor(lo - pu0); k + pu0 < hi; k++) for (let j = Math.floor(v0 - pv0); j + pv0 < v1; j++) {
      let s0 = (pu0 + k - u0) / (u1 - u0), s1 = (pu1 + k - u0) / (u1 - u0), ua = pu0 + k, ub = pu1 + k; if (s0 > s1) { [s0, s1] = [s1, s0]; [ua, ub] = [ub, ua] }
      const h0 = y0 + ((pv0 + j - v0) / (v1 - v0)) * (y1 - y0), h1 = y0 + ((pv1 + j - v0) / (v1 - v0)) * (y1 - y0); if (s0 < -0.002 || s1 > 1.002 || h0 < y0 - 0.01 || h1 > y1 + 0.01) continue
      const P = (s: number, h: number, o: number) => { const q = lerp(a, b, s); return [q[0] + n[0] * o, h, -(q[1] + n[1] * o)] }, va = pv0 + j, vb = pv1 + j, N = [n[0], 0, -n[1]], side = [(b[0] - a[0]) / L, 0, -(b[1] - a[1]) / L], neg = side.map((x) => -x)
      if (awn) { // cloth falls outwards, the valance hangs down
        const hm = h0 + (h1 - h0) * 0.3, vm = va + (vb - va) * 0.3, sl = Math.hypot(d, h1 - hm), nn = [(N[0] * (h1 - hm)) / sl, d / sl, (N[2] * (h1 - hm)) / sl]
        B.face(m, [P(s0, hm, d), P(s1, hm, d), P(s1, h1, 0.02), P(s0, h1, 0.02)], [[ua, vm], [ub, vm], [ub, vb], [ua, vb]], nn, C, at); B.face(m, [P(s0, h0, d), P(s1, h0, d), P(s1, hm, d), P(s0, hm, d)], [[ua, va], [ub, va], [ub, vm], [ua, vm]], N, C, at)
        B.face('awning', [P(s1, hm, d), P(s0, hm, d), P(s0, h1, 0.02), P(s1, h1, 0.02)], [[0, 0], [1, 0], [1, 1], [0, 1]], nn.map((x) => -x), C, at); continue
      }
      const e = (ub - ua) * Math.min(0.12, d / ((s1 - s0) * L) / 2), w = (vb - va) * 0.12
      B.face(m, [P(s0, h0, d), P(s1, h0, d), P(s1, h1, d), P(s0, h1, d)], [[ua, va], [ub, va], [ub, vb], [ua, vb]], N, C, at)
      B.face(m, [P(s1, h0, d), P(s1, h0, 0), P(s1, h1, 0), P(s1, h1, d)], [[ub, va], [ub - e, va], [ub - e, vb], [ub, vb]], side, C, at); B.face(m, [P(s0, h0, 0), P(s0, h0, d), P(s0, h1, d), P(s0, h1, 0)], [[ua + e, va], [ua, va], [ua, vb], [ua + e, vb]], neg, C, at)
      B.face(m, [P(s0, h1, d), P(s1, h1, d), P(s1, h1, 0), P(s0, h1, 0)], [[ua, vb - w], [ub, vb - w], [ub, vb], [ua, vb]], [0, 1, 0], C, at); B.face(m, [P(s0, h0, 0), P(s1, h0, 0), P(s1, h0, d), P(s0, h0, d)], [[ua, va], [ub, va], [ub, va + w], [ua, va + w]], [0, -1, 0], C, at)
    }
  }
  // buildings with split photo facades need wall edges cut at the joints
  const splits = FACADES.flatMap((f) => (f.a && f.b ? [f.a, f.b] : []))
  for (const b of c.buildings) {
    const tint = new THREE.Color(b.c), pale = tint.clone().lerp(white, 0.45), r = rng(b.id), eave = b.h
    let poly = ccw(b.p)
    if (b.style === 'key') {
      const o: P2[] = []
      poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; o.push(p); splits.map((s) => segDist(s[0], s[1], p, q)).filter(([d, t]) => d < 1.6 && t * len(p, q) > 1.2 && (1 - t) * len(p, q) > 1.2).sort((x, y) => x[1] - y[1]).forEach(([, t]) => o.push(lerp(p, q, t))) })
      poly = o
    }
    const fas = b.style === 'house' || b.style === 'plain' ? 0.3 : 0.95
    const wall = (p: P2, q: P2) => {
      const L = len(p, q); if (L < 0.05) return
      const f = b.style === 'key' ? facadeFor(b, p, q) : undefined
      if (f) {
        const k = `f:${f.tex}`
        if (f.a && f.b) {
          const W = len(f.a, f.b), at = (w: P2) => { let t = segDist(w[0], w[1], f.a!, f.b!)[1]; if (f.flip) t = 1 - t; return t }
          void W
          if (f.mirror) { const m = lerp(p, q, 0.5); put(k, p, m, 0, eave, [0.002, 0, 0.998, 1]); put(k, m, q, 0, eave, [0.998, 0, 0.002, 1]) }
          else put(k, p, q, 0, eave, [at(p), 0, at(q), 1])
        } else {
          const n = Math.max(1, Math.round(L / f.rep!)), u = L < f.rep! * 0.6 ? L / f.rep! : n, y0 = f.base ? 4 : 0
          if (f.base) put(f.base, p, q, 0, y0, [0, 0, Math.max(1, Math.round(L / 3.4)) / 4, 1], pale)
          put(k, p, q, y0, eave, [0, 0, u, f.th ? (eave - y0) / f.th : 1])
        }
        return
      }
      const bays = L < 2.2 ? 0 : Math.max(1, Math.round(L / (b.style === 'block' ? 3.6 : 3.1))), u0 = Math.floor(r() * 4) / 4
      const uv = (v0: number, v1: number): [number, number, number, number] => bays ? [u0, v0, u0 + bays / 4, v1] : [u0, v0, u0 + 0.02 * L, v1]
      if (b.style === 'nave') { put('whiteStone', p, q, 0, eave, [0, 0, L, eave], tint); return }
      if (b.style === 'house' || b.style === 'plain') {
        if (b.style === 'house') put('house', p, q, 0, eave - fas, uv(0, 1), tint)
        else put('plain', p, q, 0, eave - fas, bays ? [0, 0, Math.max(1, Math.round(L / 6)), 1] : [0, 0, 0.05, 1], tint)
      } else if (b.style === 'block') {
        const n = b.n ?? Math.round(eave / 3); put('block', p, q, 0, eave - fas, uv(0, n / 2), tint)
      } else {
        const n = b.n ?? Math.max(2, Math.round(eave / 3.9)), fh = (eave - fas) / (n + 0.12), g = fh * 1.12
        put(b.style === 'shop' ? 'gShop' : 'gArch', p, q, 0, g, uv(0, 1), pale); put('classic', p, q, g, eave - fas, uv(0, (n - 1) / 2), tint)
      }
      put('render', p, q, eave - fas, eave, [0, 0, L, fas], tint)
    }
    poly.forEach((p, i) => wall(p, poly[(i + 1) % poly.length]))
    for (const h of b.holes ?? []) { const w = [...ccw(h)].reverse(); w.forEach((p, i) => wall(p, w[(i + 1) % w.length])) }
    // cornice and string course
    if (b.style !== 'plain') {
      const cc = b.style === 'key' ? tint.clone().lerp(white, 0.25) : pale, k = b.style === 'block' || b.style === 'house' ? 0.5 : 1
      B.sweep('render', poly, [[0, eave - 0.62 * k], [0.1 * k, eave - 0.6 * k], [0.12 * k, eave - 0.42 * k], [0.3 * k, eave - 0.3 * k], [0.34 * k, eave - 0.14 * k], [0.44 * k, eave - 0.04], [0.44 * k, eave + 0.02], [0, eave + 0.05]], cc)
      if (b.style === 'classic' || b.style === 'shop') { const n = b.n ?? Math.max(2, Math.round(eave / 3.9)), g = ((eave - fas) / (n + 0.12)) * 1.12; B.sweep('render', poly, [[0, g - 0.1], [0.12, g - 0.06], [0.14, g + 0.08], [0, g + 0.14]], pale) }
    }
    // roofs
    if (b.roof === 'flat') {
      const ph = b.style === 'key' ? Math.max(b.rh, 0.5) : 0.4
      B.flat('roof2', [b.p, ...(b.holes ?? [])], eave - 0.05)
      B.sweep('render', poly, [[0, eave], [0, eave + ph], [-0.3, eave + ph], [-0.3, eave - 0.05]], pale)
    } else if (b.roof0 !== undefined) {
      const m = `roof${b.roofC}`, at: P2 = [b.p[0][0], -b.p[0][1]]
      for (let t = b.roof0; t < b.roof0 + b.roofN!; t++) {
        const P = [0, 1, 2].map((k) => { const o = (t * 3 + k) * 3; return [roofs[o], roofs[o + 2], -roofs[o + 1]] })
        const e1 = P[1].map((v, k) => v - P[0][k]), e2 = P[2].map((v, k) => v - P[0][k])
        let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n); if (l < 1e-5) continue
        n = n.map((v) => v / l); if (n[1] < 0) { n = n.map((v) => -v); P.reverse() }
        const g = Math.hypot(n[0], n[2]), dx = g > 0.02 ? -n[0] / g : 0, dz = g > 0.02 ? -n[2] / g : 1, cs = Math.max(n[1], 0.2)
        B.face(m, P, P.map((q) => [q[0] * -dz + q[2] * dx, (q[0] * dx + q[2] * dz) / cs]), n, undefined, at)
      }
      // eaves underside
      B.sweep('render', poly, [[0, eave + 0.02], [0.45, eave + 0.02], [0.47, eave + 0.1]], stone)
      const cx = b.p.reduce((s, q) => s + q[0], 0) / b.p.length, cy = b.p.reduce((s, q) => s + q[1], 0) / b.p.length
      if (b.style !== 'plain' && b.style !== 'nave' && b.h > 5) for (let i = 0; i < 2 + Math.floor(r() * 3); i++) {
        const e = b.p[Math.floor(r() * b.p.length)], t = 0.35 + r() * 0.4, x = e[0] + (cx - e[0]) * t, y = e[1] + (cy - e[1]) * t
        const d = Math.min(...b.p.map((p, k) => segDist(x, y, p, b.p[(k + 1) % b.p.length])[0])); if (d < 1.2 || d > 9) continue
        const top = eave + Math.min(b.rh, d * 0.75) + 1.3
        B.geo('brick', new THREE.BoxGeometry(0.75, 3, 0.55), new THREE.Matrix4().makeTranslation(x, top - 1.5, -y)); B.geo('curb', new THREE.BoxGeometry(0.95, 0.14, 0.75), new THREE.Matrix4().makeTranslation(x, top, -y))
      }
    }
  }
  return B.build(mats)
}
