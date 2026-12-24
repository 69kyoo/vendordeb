import * as THREE from 'three'
import type { P2 } from './types'
import { ccw } from './geo'
class Buf { p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = [] }
const v = new THREE.Vector3(), nm = new THREE.Matrix3(), WHITE = new THREE.Color(1, 1, 1)
/** Collects static triangles per material and per map cell, then builds a few merged, frustum-cullable meshes. */
export class Batch {
  private bufs = new Map<string, Buf>()
  constructor(private cell = 0) {}
  private buf(m: string, x: number, z: number) {
    const k = this.cell ? `${m}|${Math.floor(x / this.cell)}|${Math.floor(z / this.cell)}` : m
    let b = this.bufs.get(k); if (!b) this.bufs.set(k, (b = new Buf())); return b
  }
  /** Triangle or quad (corners counter-clockwise seen from the front). */
  face(m: string, pts: number[][], uv: number[][], n: number[], col = WHITE, at?: P2) {
    const b = this.buf(m, at ? at[0] : pts[0][0], at ? at[1] : pts[0][2])
    for (const i of pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { b.p.push(pts[i][0], pts[i][1], pts[i][2]); b.n.push(n[0], n[1], n[2]); b.u.push(uv[i][0], uv[i][1]); b.c.push(col.r, col.g, col.b) }
  }
  geo(m: string, g: THREE.BufferGeometry, mat?: THREE.Matrix4, col = WHITE) {
    const s = g.index ? g.toNonIndexed() : g
    const p = s.attributes.position, n = s.attributes.normal, u = s.attributes.uv
    if (mat) nm.getNormalMatrix(mat)
    v.fromBufferAttribute(p as THREE.BufferAttribute, 0); if (mat) v.applyMatrix4(mat)
    const b = this.buf(m, v.x, v.z)
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p as THREE.BufferAttribute, i); if (mat) v.applyMatrix4(mat); b.p.push(v.x, v.y, v.z)
      v.fromBufferAttribute(n as THREE.BufferAttribute, i); if (mat) v.applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z)
      b.u.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); b.c.push(col.r, col.g, col.b)
    }
    if (s !== g) s.dispose()
  }
  /** Wall between a and b (left to right seen from outside), map metres. */
  wall(m: string, a: P2, b: P2, y0: number, y1: number, uv: [number, number, number, number], col?: THREE.Color) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02 || y1 <= y0) return
    const n = [(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l]
    this.face(m, [[a[0], y0, -a[1]], [b[0], y0, -b[1]], [b[0], y1, -b[1]], [a[0], y1, -a[1]]], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], n, col, [(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2])
  }
  /** Sweeps a moulding profile [outward, height] around a polygon with mitred corners. */
  sweep(m: string, poly: P2[], prof: P2[], col?: THREE.Color, closed = true, uvs = 1) {
    const p = closed ? ccw(poly) : poly, N = p.length
    const en = p.map((a, i) => { const b = p[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] })
    const mt = p.map((_, i) => {
      const n1 = !closed && i === 0 ? en[0] : en[(i + N - 1) % N], n2 = !closed && i === N - 1 ? en[N - 2] : en[i]
      const d = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [(n1[0] + n2[0]) / d, (n1[1] + n2[1]) / d]
    })
    for (let i = 0; i < (closed ? N : N - 1); i++) {
      const j = (i + 1) % N, a = p[i], b = p[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.03) continue
      let run = 0
      for (let k = 0; k + 1 < prof.length; k++) {
        const [o0, h0] = prof[k], [o1, h1] = prof[k + 1], s = Math.hypot(o1 - o0, h1 - h0); if (s < 1e-4) continue
        const no = (h1 - h0) / s, nu = -(o1 - o0) / s
        const q = (w: P2, t: number[], o: number, h: number) => [w[0] + t[0] * o, h, -(w[1] + t[1] * o)]
        this.face(m, [q(a, mt[i], o0, h0), q(b, mt[j], o0, h0), q(b, mt[j], o1, h1), q(a, mt[i], o1, h1)], [[0, run], [L / uvs, run], [L / uvs, run + s / uvs], [0, run + s / uvs]], [en[i][0] * no, nu, -en[i][1] * no], col, [a[0], -a[1]])
        run += s / uvs
      }
    }
  }
  /** Horizontal polygon with holes at height y; uv in metres. */
  flat(m: string, rings: P2[][], y: number, col?: THREE.Color, down = false) {
    const c = rings[0].map((q) => new THREE.Vector2(...q)), h = rings.slice(1).map((r) => r.map((q) => new THREE.Vector2(...q)))
    if (THREE.ShapeUtils.isClockWise(c)) c.reverse()
    for (const r of h) if (!THREE.ShapeUtils.isClockWise(r)) r.reverse()
    const all = [c, ...h].flat()
    for (const t of THREE.ShapeUtils.triangulateShape(c, h)) {
      const q = (down ? [t[2], t[1], t[0]] : t).map((i) => all[i])
      this.face(m, q.map((w) => [w.x, y, -w.y]), q.map((w) => [w.x, w.y]), [0, down ? -1 : 1, 0], col)
    }
  }
  build(mats: Record<string, THREE.Material>, opt: { cast?: boolean; receive?: boolean; noCast?: string[] } = {}) {
    const g = new THREE.Group()
    for (const [k, b] of this.bufs) {
      const m = k.split('|')[0]; if (!mats[m]) throw new Error(`Hiányzó anyag: ${m}`)
      const q = new THREE.BufferGeometry()
      q.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2))
      q.setAttribute('normal', new THREE.Int8BufferAttribute(b.n.map((x) => Math.round(x * 127)), 3, true))
      q.setAttribute('color', new THREE.Uint8BufferAttribute(b.c.map((x) => Math.round(Math.min(1, x) * 255)), 3, true))
      q.computeBoundingSphere()
      const o = new THREE.Mesh(q, mats[m]); o.castShadow = opt.cast !== false && !opt.noCast?.includes(m); o.receiveShadow = opt.receive !== false
      o.matrixAutoUpdate = false; o.name = k; g.add(o)
    }
    this.bufs.clear(); return g
  }
}
