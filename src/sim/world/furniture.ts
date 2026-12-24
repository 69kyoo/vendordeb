import * as THREE from 'three'
import { Batch } from '../batch'
import type { CityData, P2 } from '../types'
import type { GroundMask } from '../mask'
const M4 = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s: [number, number, number] = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(...s))
const cyl = (r0: number, r1: number, h: number, seg = 10) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(0, h / 2, 0)
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
const tube = (p: [number, number, number][], r: number, n = 20, s = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), n, r, s)
const lathe = (p: P2[], s = 12) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), s)
type Piece = [string, THREE.BufferGeometry, THREE.Matrix4?, string?]
/** Builds one prototype and instances it at many positions (one draw call per material). */
function instance(g: THREE.Group, pieces: Piece[], at: THREE.Matrix4[], mats: Record<string, THREE.Material>) {
  if (!at.length) return
  const b = new Batch(); for (const [k, q, m, c] of pieces) b.geo(k, q, m, c ? new THREE.Color(c) : undefined)
  for (const m of b.build(mats).children as THREE.Mesh[]) { const i = new THREE.InstancedMesh(m.geometry, m.material, at.length); at.forEach((t, k) => i.setMatrixAt(k, t)); i.castShadow = i.receiveShadow = true; i.computeBoundingSphere(); g.add(i) }
}
export function textTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 512, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
export const signMaterial = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, side: THREE.DoubleSide })

/** Blue-grey cast-iron catenary and lantern post of Kossuth tér / Piac utca, proportions from the tower photograph. */
function squareLamp(): Piece[] {
  const p: Piece[] = [
    ['iron', cyl(0.46, 0.42, 0.18, 8)], ['iron', cyl(0.34, 0.3, 0.95, 8), M4(0, 0.18, 0)], ['iron', lathe([[0.34, 1.1], [0.4, 1.18], [0.36, 1.3], [0.24, 1.42], [0.2, 1.6], [0.17, 2.4], [0.2, 2.45], [0.2, 2.55], [0.16, 2.6], [0.13, 6], [0.17, 6.05], [0.17, 6.2], [0.12, 6.28], [0.1, 10.6], [0.15, 10.66], [0.15, 10.82], [0.09, 10.9], [0.07, 12.4], [0.02, 12.5]], 12)],
    ['iron', new THREE.TorusGeometry(0.74, 0.03, 6, 28), M4(0, 3.6, 0, 0, Math.PI / 2)],
  ]
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; p.push(['iron', box(0.72, 0.03, 0.03), M4(Math.cos(a) * 0.38, 3.6, -Math.sin(a) * 0.38, a)]); p.push(['leaf', new THREE.IcosahedronGeometry(0.27, 1), M4(Math.cos(a) * 0.74, 3.72, -Math.sin(a) * 0.74, a, 0, 0, [1, 0.8, 1]), '#b7d08a']); for (let j = 0; j < 5; j++) p.push(['color', new THREE.IcosahedronGeometry(0.055, 0), M4(Math.cos(a + (j - 2) * 0.13) * (0.86 + (j % 2) * 0.1), 3.62 + ((j * 7) % 5) * 0.06, -Math.sin(a + (j - 2) * 0.13) * (0.86 + (j % 2) * 0.1)), '#c9334a']) }
  // scroll at the top and the bracket with its bell lantern (+x points to the tracks)
  const sc: [number, number, number][] = []; for (let k = 0; k <= 26; k++) { const a = -Math.PI * 0.5 + (k / 26) * Math.PI * 3.1, r = 0.72 * (1 - k / 34); sc.push([-0.72 + 0.0 + Math.cos(a) * r + 0.72 * 0, 13.1 + Math.sin(a) * r, 0]) } sc.unshift([0, 11.8, 0], [-0.12, 12.2, 0]); p.push(['iron', tube(sc, 0.032, 60, 5)])
  p.push(['iron', tube([[0, 9.2, 0], [0.9, 9.35, 0], [2.1, 9.3, 0]], 0.035)], ['iron', tube([[0, 8.2, 0], [0.5, 8.35, 0], [1, 8.8, 0], [1.6, 9.28, 0]], 0.026)], ['iron', new THREE.TorusGeometry(0.24, 0.02, 5, 18), M4(0.45, 8.95, 0)], ['iron', new THREE.TorusGeometry(0.14, 0.02, 5, 14), M4(0.95, 9.12, 0)])
  p.push(['iron', lathe([[0.02, 0.62], [0.07, 0.56], [0.07, 0.4], [0.16, 0.3], [0.33, 0.08], [0.36, 0]], 18), M4(2.05, 8.62, 0)], ['lampGlass', new THREE.SphereGeometry(0.2, 14, 10), M4(2.05, 8.6, 0, 0, 0, 0, [1, 1.15, 1])])
  p.push(['iron', tube([[0, 7.2, 0], [2.4, 7.05, 0], [5, 6.9, 0]], 0.03)], ['iron', tube([[0, 8.4, 0], [2.4, 7.6, 0], [5, 6.95, 0]], 0.018)])
  return p
}
const streetLamp = (): Piece[] => [['iron', cyl(0.1, 0.055, 6.2, 10)], ['iron', cyl(0.16, 0.14, 0.7, 10)], ['iron', tube([[0, 6.1, 0], [0.25, 6.5, 0], [0.8, 6.62, 0]], 0.035)], ['black', new THREE.SphereGeometry(0.26, 14, 6, 0, 6.3, 0, 1.5), M4(0.85, 6.46, 0, 0, 0, 0, [1.3, 0.6, 1])], ['lampGlass', new THREE.SphereGeometry(0.2, 12, 6), M4(0.85, 6.47, 0, 0, 0, 0, [1.3, 0.3, 1])]]
const bench = (): Piece[] => { const p: Piece[] = []; for (let k = 0; k < 4; k++) p.push(['wood', box(1.8, 0.035, 0.09), M4(0, 0.45, -0.05 + k * 0.11)]); for (let k = 0; k < 3; k++) p.push(['wood', box(1.8, 0.09, 0.03), M4(0, 0.58 + k * 0.125, -0.13 - k * 0.035, 0, -0.22)]); for (const s of [-0.72, 0.72]) p.push(['black', box(0.06, 0.44, 0.06), M4(s, 0.22, 0.24)], ['black', box(0.06, 0.92, 0.05), M4(s, 0.45, -0.13, 0, -0.16)], ['black', box(0.05, 0.04, 0.5), M4(s, 0.42, 0.07)], ['black', box(0.05, 0.035, 0.42), M4(s, 0.66, 0.1)]); return p }
const bin = (): Piece[] => [['black', cyl(0.05, 0.05, 1, 8), M4(0, 0, -0.2)], ['greenPaint', cyl(0.19, 0.22, 0.62, 16), M4(0, 0.28, 0)], ['black', new THREE.TorusGeometry(0.22, 0.02, 6, 20), M4(0, 0.9, 0, 0, Math.PI / 2)]]
const bike = (): Piece[] => [['metal', tube([[-0.4, 0, 0], [-0.4, 0.62, 0], [-0.28, 0.8, 0], [0.28, 0.8, 0], [0.4, 0.62, 0], [0.4, 0, 0]], 0.026, 24)]]
const hydrant = (): Piece[] => [['color', lathe([[0.15, 0], [0.15, 0.06], [0.09, 0.08], [0.09, 0.7], [0.13, 0.74], [0.13, 0.86], [0.06, 0.95], [0, 0.97]], 14), M4(0, 0, 0), '#b3281f'], ['color', new THREE.CylinderGeometry(0.05, 0.05, 0.34, 10), M4(0, 0.62, 0, 0, 0, Math.PI / 2), '#b3281f']]
const planter = (): Piece[] => [['curb', new THREE.CylinderGeometry(0.62, 0.45, 0.62, 20).translate(0, 0.31, 0)], ['soil', new THREE.CircleGeometry(0.56, 18), M4(0, 0.625, 0, 0, -Math.PI / 2)], ['leaf', new THREE.IcosahedronGeometry(0.5, 2), M4(0, 0.78, 0, 0, 0, 0, [1, 0.6, 1]), '#b7d08a'], ...Array.from({ length: 16 }, (_, k): Piece => ['color', new THREE.IcosahedronGeometry(0.05, 0), M4(Math.cos(k * 2.4) * 0.09 * Math.sqrt(k * 1.7), 1.06 - k * 0.012, Math.sin(k * 2.4) * 0.09 * Math.sqrt(k * 1.7)), k % 3 ? '#d8486a' : '#f2ede2'])]
const signal = (): Piece[] => { const p: Piece[] = [['metal', cyl(0.06, 0.05, 3.4, 10)], ['black', box(0.3, 0.92, 0.2), M4(0, 2.95, 0.12)]]; ['#5a1512', '#5a4312', '#1fbf62'].forEach((c, k) => { p.push(['color', new THREE.CircleGeometry(0.1, 16), M4(0, 3.24 - k * 0.29, 0.225), c]); p.push(['black', new THREE.CylinderGeometry(0.115, 0.115, 0.14, 14, 1, true, Math.PI * 0.5, Math.PI), M4(0, 3.24 - k * 0.29, 0.28, 0, Math.PI / 2)]) }); return p }

export interface Solid { x: number; y: number; r: number }
export function buildFurniture(c: CityData, mask: GroundMask, mats: Record<string, THREE.Material>) {
  const g = new THREE.Group(), F = c.furniture, solids: Solid[] = [], gy = (x: number, y: number) => (mask.at(x, y) === 'road' ? -0.1 : 0)
  const place = (l: any[][], r = 0, turn = 0) => l.map(([x, y, a = 0]) => { if (r) solids.push({ x, y, r }); return M4(x, gy(x, y), -y, a + turn) })
  instance(g, squareLamp(), place(F.lampC, 0.42), mats); instance(g, streetLamp(), place(F.lampS, 0.18), mats)
  instance(g, bench(), place(F.bench, 0.55, Math.PI / 2), mats); instance(g, bin(), place(F.bin, 0.25), mats); instance(g, hydrant(), place(F.hydrant, 0.18), mats)
  instance(g, bike(), F.bike.flatMap(([x, y, a]) => [-1, 0, 1].map((k) => M4(x - Math.sin(a) * k * 0.8, gy(x, y), -(y + Math.cos(a) * k * 0.8), a))), mats); F.bike.forEach(([x, y]) => solids.push({ x, y, r: 0.7 }))
  instance(g, planter(), place(F.planter, 0.62), mats); instance(g, signal(), place(F.signal, 0.15, Math.PI / 2), mats)
  instance(g, [['metal', cyl(0.07, 0.03, 9, 10)], ['gold', new THREE.SphereGeometry(0.08, 10, 8), M4(0, 9.05, 0)]], place(F.flag, 0.15), mats)
  // bus stops with shelter and name board
  const b = new Batch()
  for (const [x, y, a, name] of F.stop) {
    const m = M4(x, gy(x, y), -y, a), add = (k: string, q: THREE.BufferGeometry, n: THREE.Matrix4, col?: string) => b.geo(k, q, m.clone().multiply(n), col ? new THREE.Color(col) : undefined); solids.push({ x, y, r: 0.2 })
    add('metal', cyl(0.035, 0.035, 2.8, 8), M4(0, 0, 0)); add('color', box(0.05, 0.42, 0.42), M4(0, 2.6, 0.24), '#1d4fa0'); add('color', box(0.055, 0.2, 0.24), M4(0, 2.62, 0.24), '#f4f4f2')
    if (name) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.2), signMaterial(textTexture((q, w, h) => { q.fillStyle = '#f5f3ec'; q.fillRect(0, 0, w, h); q.fillStyle = '#123a78'; q.font = '600 54px "Segoe UI", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(name, w / 2, h / 2, w - 30) }, 512, 114))); s.applyMatrix4(m.clone().multiply(M4(0.03, 2.24, 0.3, Math.PI / 2))); g.add(s) }
  }
  // street-name signs with the real OSM names
  for (const [x, y, a, name] of F.sign) {
    const m = M4(x, 0, -y, a); solids.push({ x, y, r: 0.12 }); b.geo('metal', cyl(0.035, 0.035, 2.75, 8), m)
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.29), signMaterial(textTexture((q, w, h) => { q.fillStyle = '#f6f4ee'; q.fillRect(0, 0, w, h); q.strokeStyle = '#1b1b1b'; q.lineWidth = 6; q.strokeRect(8, 8, w - 16, h - 16); q.fillStyle = '#161616'; q.font = '600 58px "Segoe UI", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(name, w / 2, h / 2 + 3, w - 50) })))
    s.applyMatrix4(m.clone().multiply(M4(0.55, 2.55, 0.02))); s.castShadow = true; g.add(s)
  }
  // fences
  for (const l of c.fences) for (let i = 0; i + 1 < l.length; i++) {
    const [p, q] = [l[i], l[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]); if (L < 0.2 || L > 90) continue
    for (const h of [0.25, 1.35]) b.geo('black', box(L, 0.04, 0.03), M4((p[0] + q[0]) / 2, h, -(p[1] + q[1]) / 2, a)); const n = Math.round(L / 0.22)
    for (let k = 0; k <= n; k++) b.geo('black', box(0.018, 1.4, 0.018), M4(p[0] + ((q[0] - p[0]) * k) / n, 0.72, -(p[1] + ((q[1] - p[1]) * k) / n), a))
  }
  // contact wires above the rails, hung from the posts
  const line = (a: number[], q: number[], sag = 0) => { const n = sag ? 8 : 1; for (let k = 0; k < n; k++) { const f = (t: number) => new THREE.Vector3(a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (q[2] - a[2]) * t), u = f(k / n), v = f((k + 1) / n); const d = u.distanceTo(v); const t = new THREE.CylinderGeometry(0.011, 0.011, d, 3, 1, true); b.geo('black', t, new THREE.Matrix4().compose(u.clone().add(v).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().sub(u).normalize()), new THREE.Vector3(1, 1, 1))) } }
  for (const t of c.tracks) for (let i = 0; i + 1 < t.length; i++) { const [p, q] = [t[i], t[i + 1]]; if (Math.abs(p[1]) > 420 && Math.abs(q[1]) > 420) continue; line([p[0], 5.7, -p[1]], [q[0], 5.7, -q[1]]); line([p[0], 6.75, -p[1]], [q[0], 6.75, -q[1]]) }
  const o = b.build(mats, { noCast: ['awning'] }); g.add(o)
  return { group: g, solids }
}
