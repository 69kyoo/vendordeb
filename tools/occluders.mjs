// public/data/map.vdm + city.json -> public/data/occluders.bin: stretches of house wall that nothing can be seen through.
// A stretch counts only where the finished model is solid from the ground up, so gates, arcades and passages stay open. Run after pack_map.mjs.
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { MeshoptDecoder as D } from 'meshoptimizer'
await D.ready
const raw = gunzipSync(readFileSync('public/data/map.vdm')), n = raw.readUInt32LE(4), head = JSON.parse(raw.subarray(8, 8 + n)), body = raw.subarray(8 + n), city = JSON.parse(readFileSync('public/data/city.json', 'utf8'))
/** Metres looked at in front of and behind the outline, and between two samples. */
const OUT = 0.6, IN = 3, STEP = 0.5, CELL = 4, SEEN = ['glass', 'pglass', 'water', 'waterG', 'foam']
const T = [], grid = new Map()
for (const p of head.chunks) {
  if (SEEN.includes(p.f) || p.c > 1 || p.o[1] + p.s[1] < 1) continue
  const V = new Uint8Array(p.n * 8), X = new Uint8Array(p.i * 4), at = (s) => body.subarray(s[0], s[0] + s[1]); D.decodeVertexBuffer(V, p.n, 8, at(p.p)); D.decodeIndexBuffer(X, p.i, 4, at(p.x))
  const v = new Uint16Array(V.buffer), x = new Uint32Array(X.buffer), q = (i) => [p.o[0] + (v[i * 4] / 65535) * p.s[0], -(p.o[2] + (v[i * 4 + 2] / 65535) * p.s[2]), p.o[1] + (v[i * 4 + 1] / 65535) * p.s[1]]
  for (let i = 0; i < x.length; i += 3) {
    const a = q(x[i]), b = q(x[i + 1]), c = q(x[i + 2]); if (Math.max(a[2], b[2], c[2]) - Math.min(a[2], b[2], c[2]) < 0.02) continue
    const k = T.length / 9; T.push(...a, ...b, ...c); const x0 = Math.floor(Math.min(a[0], b[0], c[0]) / CELL), x1 = Math.floor(Math.max(a[0], b[0], c[0]) / CELL), y0 = Math.floor(Math.min(a[1], b[1], c[1]) / CELL), y1 = Math.floor(Math.max(a[1], b[1], c[1]) / CELL)
    for (let j = x0; j <= x1; j++) for (let l = y0; l <= y1; l++) { const key = j * 4096 + l; let g = grid.get(key); if (!g) grid.set(key, (g = [])); g.push(k) }
  }
}
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0), out = []; let metres = 0, solid = 0
for (const [poly, most] of [...city.buildings.flatMap((b) => [[b.p, b.h + b.rh + 4], ...(b.base ? [[b.base, b.h]] : [])]), [city.church, 24], [city.kistemplom, 24]]) {
  const l = area(poly) > 0 ? poly : [...poly].reverse()
  for (let e = 0; e < l.length; e++) {
    const [ax, ay] = l[e], [bx, by] = l[(e + 1) % l.length], L = Math.hypot(bx - ax, by - ay); if (L < 1) continue; metres += L
    const ux = (bx - ax) / L, uy = (by - ay) / L, W = Math.max(2, Math.ceil(L / STEP) + 1), du = L / (W - 1), H = Math.ceil(Math.min(40, most) / STEP), hit = new Uint8Array(W * H), seen = new Set()
    for (let s = 0; s <= L + 2; s += 2) for (const o of [-IN, -1.5, 0, OUT]) { const g = Math.min(s, L), j = Math.floor((ax + ux * g + uy * o) / CELL), k = Math.floor((ay + uy * g - ux * o) / CELL); for (const t of grid.get(j * 4096 + k) ?? []) seen.add(t) }
    for (const t of seen) { // each triangle drawn onto the wall
      const P = [0, 1, 2].map((i) => { const x = T[t * 9 + i * 3] - ax, y = T[t * 9 + i * 3 + 1] - ay; return [x * ux + y * uy, T[t * 9 + i * 3 + 2], x * uy - y * ux] }), [a, b, c] = P, d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(d) < 1e-6) continue
      const i0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) / du - 1e-3)), i1 = Math.min(W - 1, Math.floor(Math.max(a[0], b[0], c[0]) / du + 1e-3)), j0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) / STEP - 0.5)), j1 = Math.min(H - 1, Math.floor(Math.max(a[1], b[1], c[1]) / STEP - 0.5))
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const x = i * du - a[0], y = (j + 0.5) * STEP - a[1], v = (x * (c[1] - a[1]) - (c[0] - a[0]) * y) / d, w = ((b[0] - a[0]) * y - x * (b[1] - a[1])) / d; if (v < -0.01 || w < -0.01 || v + w > 1.01) continue; const z = a[2] + (b[2] - a[2]) * v + (c[2] - a[2]) * w; if (z < OUT && z > -IN) hit[i * H + j] = 1 }
    }
    const top = Array.from({ length: W }, (_, i) => { let j = 0; while (j < H && hit[i * H + j]) j++; return j * STEP })
    for (let i = 0; i < W - 1; ) {
      let lo = Math.min(top[i], top[i + 1]), hi = Math.max(top[i], top[i + 1]), j = i + 1; if (lo < 2.5) { i++; continue }
      while (j < W - 1 && (j - i) * du < 10 && Math.min(lo, top[j + 1]) >= Math.max(2.5, Math.max(hi, top[j + 1]) * 0.8)) { j++; lo = Math.min(lo, top[j]); hi = Math.max(hi, top[j]) }
      out.push(ax + ux * i * du, ay + uy * i * du, ax + ux * j * du, ay + uy * j * du, lo); solid += (j - i) * du; i = j
    }
  }
}
// first number: size of the map file it was made from
writeFileSync('public/data/occluders.bin', Buffer.from(new Float32Array([statSync('public/data/map.vdm').size, ...out]).buffer)); console.log({ walls: out.length / 5, metres: Math.round(metres), solid: Math.round(solid) })
