import * as THREE from 'three'
import { Batch } from '../batch'
import type { CityData, P2 } from '../types'
/**
 * Református Nagytemplom. Plan: OSM way 135454615. Elevations measured from licensed photographs (docs/ASSETS.md).
 * Local frame: u = east along the main front, h = up from the terrace, w = towards the viewer standing on Kossuth tér.
 */
export const CHURCH = { cx: -7, cy: 57.65, ux: 0.938, uy: 0.347, base: 0.6 }
export const churchLocal = (x: number, y: number): P2 => { const a = x - CHURCH.cx, b = y - CHURCH.cy; return [a * CHURCH.ux + b * CHURCH.uy, -(-a * CHURCH.uy + b * CHURCH.ux)] }
export const churchWorld = (u: number, w: number): P2 => [CHURCH.cx + u * CHURCH.ux + w * CHURCH.uy, CHURCH.cy + u * CHURCH.uy - w * CHURCH.ux]
const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s))
const lathe = (p: P2[], seg = 20) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), seg)
const H = { plinth: 1.35, colBase: 2.24, cap0: 15.35, cap1: 16.3, eave: 19.5, attic: 26.8 }

class Part {
  constructor(readonly b: Batch, readonly m: THREE.Matrix4) {}
  geo(k: string, g: THREE.BufferGeometry, m = new THREE.Matrix4(), c?: THREE.Color) { this.b.geo(k, g, this.m.clone().multiply(m), c); g.dispose() }
  box(k: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c?: THREE.Color) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, X = (x0 + x1) / 2, Y = (y0 + y1) / 2, Z = (z0 + z1) / 2
    for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)) > 0.5, d = Math.abs(n.getY(i)) > 0.5; u.setXY(i, a ? p.getZ(i) + Z : p.getX(i) + X, d ? p.getZ(i) + Z : p.getY(i) + Y) }
    this.geo(k, g, T(X, Y, Z), c)
  }
  sub(m: THREE.Matrix4) { return new Part(this.b, this.m.clone().multiply(m)) }
}
interface Opening { x: number; y0: number; y1: number; w: number; arch: boolean; kind: 'window' | 'door' | 'upper' }

function openingPath(o: Opening, grow = 0) {
  const s = new THREE.Shape(), r = o.w / 2 + grow, b = o.y0 - (o.kind === 'door' ? 0 : grow), t = o.y1 + grow
  s.moveTo(o.x - r, b); s.lineTo(o.x + r, b)
  if (o.arch) { s.lineTo(o.x + r, t - r); s.absarc(o.x, t - r, r, 0, Math.PI, false) } else { s.lineTo(o.x + r, t); s.lineTo(o.x - r, t) }
  s.lineTo(o.x - r, b); return s
}
function opening(p: Part, o: Opening) {
  const r = o.w / 2, H0 = o.y1 - o.y0, deep = -0.42
  p.geo(o.kind === 'door' ? 'door' : 'glass', new THREE.ShapeGeometry(openingPath(o), 14), T(0, 0, deep))
  // stone or plaster surround with a hole
  const g = o.kind === 'door' ? 0.34 : o.kind === 'upper' ? 0.2 : 0.17, ring = openingPath(o, g); ring.holes.push(openingPath(o) as THREE.Path)
  p.geo(o.kind === 'door' ? 'chStone' : 'chTrim', new THREE.ExtrudeGeometry(ring, { depth: 0.11, bevelEnabled: false, curveSegments: 14 }), T(0, 0, -0.02))
  const bar = (x0: number, x1: number, y0: number, y1: number, k = 'frame', d = 0.07) => p.box(k, o.x + x0, o.x + x1, y0, y1, deep, deep + d)
  if (o.kind === 'door') {
    const spring = o.y1 - r
    bar(-r, r, spring - 0.09, spring + 0.09, 'door', 0.16); bar(-0.05, 0.05, o.y0, spring, 'door', 0.14)
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const h = (spring - o.y0) / 3, y = o.y0 + h * k, a = s * r * 0.14, c = s * r * 0.86; p.box('door', o.x + Math.min(a, c), o.x + Math.max(a, c), y + 0.14, y + h - 0.12, deep, deep + 0.07) }
    for (let k = 1; k < 6; k++) { const a = (k * Math.PI) / 6; p.geo('door', new THREE.BoxGeometry(r * 0.92, 0.05, 0.08), T(o.x + Math.cos(a) * r * 0.46, spring + Math.sin(a) * r * 0.46, deep + 0.04, 0, 0, a)) }
    return
  }
  bar(-r, -r + 0.08, o.y0, o.arch ? o.y1 - r : o.y1); bar(r - 0.08, r, o.y0, o.arch ? o.y1 - r : o.y1); bar(-r, r, o.y0, o.y0 + 0.1)
  if (!o.arch) bar(-r, r, o.y1 - 0.08, o.y1)
  bar(-0.045, 0.045, o.y0, o.y1, 'frame', 0.09)
  for (const s of [-0.5, 0.5]) bar(s * r - 0.02, s * r + 0.02, o.y0, o.arch ? o.y1 - 0.12 * r : o.y1, 'frame', 0.05)
  const rows = Math.round(H0 / 0.66); for (let k = 1; k < rows; k++) { const y = o.y0 + (H0 * k) / rows, d = o.arch && y > o.y1 - r ? Math.sqrt(Math.max(0, r * r - (y - o.y1 + r) ** 2)) : r; bar(-d, d, y - 0.02, y + 0.02, 'frame', 0.05) }
  p.box('chTrim', o.x - r - 0.28, o.x + r + 0.28, o.y0 - 0.2, o.y0, -0.05, 0.24)
  if (o.kind === 'upper') {
    // triangular hood
    const y = o.y1 + 0.55, w = 1.48
    p.box('chTrim', o.x - 1.1, o.x + 1.1, o.y1 + 0.2, y, -0.02, 0.12); p.box('chTrim', o.x - w, o.x + w, y, y + 0.16, -0.02, 0.42)
    const s = new THREE.Shape([new THREE.Vector2(-w, 0), new THREE.Vector2(w, 0), new THREE.Vector2(0, 0.66)]); p.geo('chTrim', new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }), T(o.x, y + 0.16, -0.02))
    const a = Math.atan2(0.72, w), l = Math.hypot(0.72, w) + 0.06
    for (const q of [-1, 1]) p.geo('chTrim', new THREE.BoxGeometry(l, 0.13, 0.46), T(o.x + q * w * 0.5, y + 0.16 + 0.38, 0.2, 0, 0, -q * a))
  }
}
/** Ionic capital: abacus, paired volutes, hanging garland. */
function capital(p: Part, x: number, w: number, z = 0) {
  const y = H.cap0, r = w * 0.235
  p.geo('chWhite', lathe([[w * 0.37, 0], [w * 0.42, 0.08], [w * 0.38, 0.14], [w * 0.5, 0.42], [w * 0.5, 0.5]], 20), T(x, y + 0.02, z))
  p.box('chWhite', x - w * 0.62, x + w * 0.62, H.cap1 - 0.2, H.cap1, z - w * 0.5, z + w * 0.56); p.box('chWhite', x - w * 0.56, x + w * 0.56, H.cap1 - 0.36, H.cap1 - 0.2, z - w * 0.46, z + w * 0.5)
  for (const s of [-1, 1]) {
    const cx = x + s * w * 0.5, cy = y + 0.33
    p.geo('chWhite', new THREE.CylinderGeometry(r, r, w * 0.98, 18), T(cx, cy, z + 0.02, Math.PI / 2))
    p.geo('chWhite', new THREE.TorusGeometry(r * 0.86, r * 0.17, 6, 20), T(cx, cy, z + w * 0.53)); p.geo('chWhite', new THREE.TorusGeometry(r * 0.45, r * 0.14, 6, 14), T(cx, cy, z + w * 0.54)); p.geo('chWhite', new THREE.SphereGeometry(r * 0.24, 8, 6), T(cx, cy, z + w * 0.54))
    for (let k = 0; k < 3; k++) p.geo('chWhite', new THREE.SphereGeometry(0.085 - k * 0.018, 7, 5), T(cx, cy - r - 0.12 - k * 0.15, z + w * 0.5))
  }
  const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x - w * 0.46, y + 0.2, z + w * 0.52), new THREE.Vector3(x, y - 0.62, z + w * 0.6), new THREE.Vector3(x + w * 0.46, y + 0.2, z + w * 0.52))
  p.geo('chWhite', new THREE.TubeGeometry(c, 10, 0.075, 6))
}
function column(p: Part, x: number, z: number) {
  const s: P2[] = []; for (let k = 0; k <= 10; k++) { const t = k / 10; s.push([0.8 - 0.1 * Math.pow(t, 1.7), H.colBase + (H.cap0 - H.colBase) * t]) }
  p.box('chStone', x - 1.02, x + 1.02, H.plinth, H.plinth + 0.32, z - 1, z + 1.02)
  p.geo('chStone', lathe([[0.98, 0], [1.03, 0.1], [0.98, 0.22], [0.86, 0.27], [0.84, 0.36], [0.92, 0.45], [0.88, 0.54], [0.8, 0.58]], 28), T(x, H.plinth + 0.32, z))
  p.geo('chTrim', lathe(s, 32), T(x, 0, z)); capital(p, x, 1.52, z)
}
function pilaster(p: Part, x: number, w = 1.35) {
  p.box('chStone', x - w / 2 - 0.12, x + w / 2 + 0.12, H.plinth, H.colBase, -0.1, 0.4); p.box('chTrim', x - w / 2, x + w / 2, H.colBase, H.cap0 + 0.1, -0.1, 0.28)
  const y = H.cap0, r = w * 0.22
  p.box('chWhite', x - w * 0.64, x + w * 0.64, H.cap1 - 0.24, H.cap1, -0.1, 0.52); p.box('chWhite', x - w * 0.5, x + w * 0.5, y + 0.1, H.cap1 - 0.24, -0.1, 0.36)
  for (const s of [-1, 1]) { const cx = x + s * w * 0.48; p.geo('chWhite', new THREE.CylinderGeometry(r, r, 0.4, 16), T(cx, y + 0.36, 0.24, Math.PI / 2)); p.geo('chWhite', new THREE.TorusGeometry(r * 0.7, r * 0.18, 5, 16), T(cx, y + 0.36, 0.45)); p.geo('chWhite', new THREE.SphereGeometry(0.075, 6, 5), T(cx, y - 0.02, 0.4)); p.geo('chWhite', new THREE.SphereGeometry(0.055, 6, 5), T(cx, y - 0.17, 0.4)) }
  p.geo('chWhite', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x - w * 0.44, y + 0.24, 0.42), new THREE.Vector3(x, y - 0.5, 0.46), new THREE.Vector3(x + w * 0.44, y + 0.24, 0.42)), 8, 0.06, 5))
}
/** One storey-high wall with real openings, string course and blind arcade. */
function wall(p: Part, x0: number, x1: number, ops: Opening[]) {
  const s = new THREE.Shape([new THREE.Vector2(x0, -0.65), new THREE.Vector2(x1, -0.65), new THREE.Vector2(x1, H.cap1 + 0.1), new THREE.Vector2(x0, H.cap1 + 0.1)])
  for (const o of ops) s.holes.push(openingPath(o) as THREE.Path)
  p.geo('chWall', new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false, curveSegments: 14 }), T(0, 0, -0.6))
  for (const o of ops) opening(p, o)
  // plinth, cut at doors
  let a = x0; for (const d of ops.filter((o) => o.kind === 'door').sort((m, n) => m.x - n.x)) { p.box('chStone', a, d.x - d.w / 2 - 0.34, -0.65, H.plinth, -0.05, 0.16); a = d.x + d.w / 2 + 0.34 }
  p.box('chStone', a, x1, -0.65, H.plinth, -0.05, 0.16)
  p.box('chTrim', x0, x1, 7.38, 7.52, -0.05, 0.16); p.box('chTrim', x0, x1, 8.4, 8.62, -0.05, 0.22); p.box('chTrim', x0, x1, 8.28, 8.4, -0.05, 0.13)
  const n = Math.floor((x1 - x0) / 0.42); for (let k = 0; k <= n; k++) { const x = x0 + ((k + 0.5) * (x1 - x0)) / (n + 1); p.box('chTrim', x - 0.055, x + 0.055, 7.72, 8.28, -0.02, 0.08) }
}
const U = (x: number): Opening => ({ x, y0: 8.8, y1: 13, w: 1.8, arch: false, kind: 'upper' })
const L = (x: number): Opening => ({ x, y0: 1.97, y1: 5.83, w: 1.7, arch: true, kind: 'window' })
const D = (x: number, w = 1.75, y1 = 5.83): Opening => ({ x, y0: 0.02, y1, w, arch: true, kind: 'door' })

const CORNICE: P2[] = [[-0.1, 16.3], [0.5, 16.3], [0.5, 16.65], [0.56, 16.65], [0.56, 17], [0.66, 17.1], [0.5, 17.14], [0.5, 18.15], [0.62, 18.22], [0.62, 18.7], [1.22, 18.82], [1.22, 19.1], [1.36, 19.2], [1.5, 19.45], [1.5, 19.52], [-0.2, 19.66]]
function entablature(b: Batch, poly: P2[], M: THREE.Matrix4) {
  const t = new Batch(); t.sweep('chTrim', poly, CORNICE)
  const g = t.build({ chTrim: new THREE.MeshBasicMaterial() }); g.children.forEach((m) => b.geo('chTrim', (m as THREE.Mesh).geometry, M))
}
const dentils = (p: Part, x0: number, x1: number) => { const n = Math.max(1, Math.round((x1 - x0) / 0.4)); for (let k = 0; k < n; k++) { const x = x0 + ((k + 0.5) * (x1 - x0)) / n; p.box('chTrim', x - 0.1, x + 0.1, 18.32, 18.64, 0.55, 0.86) } }

function clockTexture(dark: boolean) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; g.translate(256, 256)
  g.fillStyle = dark ? '#14110f' : '#f2efe6'; g.beginPath(); g.arc(0, 0, 256, 0, 7); g.fill()
  g.fillStyle = g.strokeStyle = dark ? '#f1eee6' : '#1c1c1c'; g.font = '700 74px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  ;['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { g.save(); g.rotate((i * Math.PI) / 6); g.translate(0, -192); g.scale(0.72, 1.12); g.fillText(n, 0, 0); g.restore() })
  // hands match the fixed sun of the scene (mid-afternoon)
  const hand = (a: number, l: number, w: number) => { g.save(); g.rotate(a); g.beginPath(); g.moveTo(-w, 34); g.lineTo(-w * 0.6, -l); g.lineTo(0, -l - 22); g.lineTo(w * 0.6, -l); g.lineTo(w, 34); g.fill(); g.restore() }
  hand(((14 + 50 / 60) / 12) * Math.PI * 2, 96, 13); hand((50 / 60) * Math.PI * 2, 156, 9); g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
const baluster = () => lathe([[0.075, 0], [0.075, 0.1], [0.05, 0.16], [0.095, 0.42], [0.06, 0.8], [0.05, 0.95], [0.075, 1], [0.075, 1.12]], 8)
const urn = () => lathe([[0.3, 0], [0.3, 0.12], [0.12, 0.2], [0.12, 0.32], [0.34, 0.6], [0.36, 0.95], [0.46, 1.02], [0.44, 1.1], [0.2, 1.22], [0.13, 1.42], [0.09, 1.5], [0, 1.6]], 14)

function tower(p: Part) {
  // p: origin at tower centre on terrace level, 8.6 m square
  const R = 4.3, sq: P2[] = [[-R, -R], [R, -R], [R, R], [-R, R]]
  const sw = (prof: P2[], k = 'chTrim', r = R) => { const t = new Batch(); t.sweep(k, r === R ? sq : sq.map(([x, y]) => [(x / R) * r, (y / R) * r] as P2), prof); t.build({ [k]: new THREE.MeshBasicMaterial() }).children.forEach((m) => p.geo(k, (m as THREE.Mesh).geometry)) }
  sw([[0, 19], [0, 26.2], [0.16, 26.3], [0.2, 26.55], [0.5, 26.65], [0.5, 26.9], [0, 27]], 'chWall'); sw([[0, 21.5], [0.1, 21.52], [0.1, 21.98], [0, 22]], 'chWhite')
  for (let k = 0; k < 4; k++) {
    const f = p.sub(T(0, 0, 0, 0, (k * Math.PI) / 2)).sub(T(0, 0, R))
    // small window under the ledge
    f.box('glass', -0.75, 0.75, 23.2, 24.1, -0.1, 0.02); f.box('chTrim', -0.95, 0.95, 23, 23.2, 0, 0.16); f.box('chTrim', -0.95, 0.95, 24.1, 24.28, 0, 0.12); f.box('frame', -0.03, 0.03, 23.2, 24.1, 0, 0.05)
    // belfry wall with louvred opening and shell niche
    const s = new THREE.Shape([new THREE.Vector2(-R, 26.9), new THREE.Vector2(R, 26.9), new THREE.Vector2(R, 37.4), new THREE.Vector2(-R, 37.4)])
    const hole = (x0: number, x1: number, y0: number, y1: number) => { const h = new THREE.Path(); h.moveTo(x0, y0); h.lineTo(x1, y0); h.lineTo(x1, y1); h.lineTo(x0, y1); h.closePath(); s.holes.push(h) }
    hole(-1.25, 1.25, 27.1, 32.3); hole(-1.95, -0.95, 35.75, 36.75); hole(0.95, 1.95, 35.75, 36.75)
    const ar = new THREE.Path(); ar.moveTo(-1.65, 33.1); ar.lineTo(1.65, 33.1); ar.absarc(0, 33.1, 1.65, 0, Math.PI, false); s.holes.push(ar)
    f.geo('chTrim', new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false, curveSegments: 18 }), T(0, 0, -0.5))
    f.box('black', -2.1, 2.1, 27, 36.9, -0.62, -0.5)
    for (let y = 27.2; y < 32.2; y += 0.24) f.geo('louvre', new THREE.BoxGeometry(2.5, 0.05, 0.26), T(0, y, -0.22, 0.6)); f.box('louvre', -0.05, 0.05, 27.1, 32.3, -0.3, -0.05)
    for (const x of [-1.45, 1.45]) { f.box('frame', x - 0.03, x + 0.03, 35.75, 36.75, -0.4, -0.34); f.box('frame', x - 0.5, x + 0.5, 36.22, 36.28, -0.4, -0.34) }
    // shell tympanum
    f.geo('chWhite', new THREE.CircleGeometry(1.65, 24, 0, Math.PI), T(0, 33.1, -0.34))
    for (let j = 0; j < 9; j++) { const a = ((j + 0.5) * Math.PI) / 9; f.geo('chWhite', new THREE.SphereGeometry(1, 8, 6), T(Math.cos(a) * 0.95, 33.12 + Math.sin(a) * 0.95, -0.32, 0, 0, a, [0.68, 0.19, 0.16])) }
    f.geo('chWhite', new THREE.SphereGeometry(0.3, 10, 6), T(0, 33.12, -0.28))
    const arch = new THREE.Shape(); arch.absarc(0, 33.1, 2.05, 0, Math.PI, false); const inn = new THREE.Path(); inn.absarc(0, 33.1, 1.65, 0, Math.PI, false); arch.holes.push(inn); f.geo('chTrim', new THREE.ExtrudeGeometry(arch, { depth: 0.16, bevelEnabled: false, curveSegments: 20 }))
    f.box('chTrim', -2.25, 2.25, 32.72, 33.1, 0, 0.18); f.box('chTrim', -0.22, 0.22, 34.6, 35.5, 0, 0.24)
    for (const x of [-1.5, 1.5]) f.box('chTrim', x - 0.22, x + 0.22, 27, 32.72, 0, 0.1)
    // balcony balustrade
    f.box('chWhite', -1.5, 1.5, 26.95, 27.1, 0, 0.42); f.box('chWhite', -1.5, 1.5, 28.14, 28.28, 0.12, 0.4); for (let j = 0; j < 9; j++) f.geo('chWhite', baluster(), T(-1.3 + j * 0.325, 27.06, 0.26, 0, 0, 0, [1, 0.97, 1]))
    // corner pilasters with Corinthian capitals
    for (const x of [-3.2, 3.2]) {
      f.box('chTrim', x - 0.72, x + 0.72, 27, 35.7, -0.05, 0.3); f.box('chTrim', x - 0.84, x + 0.84, 27, 27.6, -0.05, 0.42)
      f.geo('chWhite', new THREE.CylinderGeometry(0.86, 0.66, 1.4, 4, 1), T(x, 36.4, 0.02, 0, Math.PI / 4, 0, [1.12, 1, 0.5])); f.box('chWhite', x - 0.92, x + 0.92, 37.1, 37.3, -0.05, 0.52)
      for (let r = 0; r < 2; r++) for (let j = -2; j <= 2; j++) f.geo('chWhite', new THREE.SphereGeometry(1, 7, 6), T(x + j * (0.28 + r * 0.04), 36 + r * 0.48, 0.3 + r * 0.1, 0.35, 0, 0, [0.15, 0.32, 0.12]))
      for (const q of [-1, 1]) f.geo('chWhite', new THREE.TorusGeometry(0.17, 0.07, 6, 12), T(x + q * 0.72, 36.96, 0.42))
    }
    // segmental pediment
    const c = 4.95, rise = 1.75, rad = (c * c + rise * rise) / (2 * rise), a0 = Math.asin(c / rad), y0 = 39.85 + rise - rad
    const seg = new THREE.Shape(); seg.absarc(0, y0, rad, Math.PI / 2 - a0, Math.PI / 2 + a0, false); f.geo('chTrim', new THREE.ExtrudeGeometry(seg, { depth: 0.5, bevelEnabled: false, curveSegments: 24 }), T(0, 0, -0.2))
    const rim = new THREE.Shape(); rim.absarc(0, y0, rad + 0.08, Math.PI / 2 - a0, Math.PI / 2 + a0, false); rim.absarc(0, y0, rad - 0.34, Math.PI / 2 + a0 * 0.99, Math.PI / 2 - a0 * 0.99, true); f.geo('chTrim', new THREE.ExtrudeGeometry(rim, { depth: 1.1, bevelEnabled: false, curveSegments: 24 }), T(0, 0, -0.3))
    const cap = new THREE.CylinderGeometry(rad + 0.12, rad + 0.12, R + 0.86, 24, 1, true, Math.PI / 2 - a0 + Math.PI / 2 - Math.PI / 2, 2 * a0); f.geo('chRoof', cap, new THREE.Matrix4().makeTranslation(0, y0, -R / 2 + 0.42).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)))
  }
  sw([[0.05, 37.3], [0.36, 37.32], [0.36, 37.75], [0.42, 37.78], [0.42, 38.1], [0.3, 38.14], [0.3, 38.9], [0.45, 39], [0.8, 39.15], [0.82, 39.45], [0.96, 39.8], [0.96, 39.86], [-1, 39.95]])
  p.box('chTrim', -R + 0.3, R - 0.3, 39.8, 40.7, -R + 0.3, R - 0.3)
  // drum, dome, orb and vane
  p.geo('copper', lathe([[4.15, 40.2], [4.15, 41.4], [4.02, 41.5], [4.02, 43.2], [4.2, 43.35], [4.2, 43.6], [3.88, 43.75], [3.84, 45.6], [3.74, 47], [3.45, 48.4], [2.95, 49.7], [2.2, 50.8], [1.3, 51.6], [0.55, 51.95], [0.45, 52.6]], 40))
  for (let k = 0; k < 20; k++) { const a = ((k + 0.5) * Math.PI) / 10; p.geo('copper', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(([[3.88, 43.8], [3.84, 45.6], [3.74, 47], [3.45, 48.4], [2.95, 49.7], [2.2, 50.8], [1.3, 51.6]] as P2[]).map(([r, y]) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r))), 12, 0.045, 4)) }
  const dial = new THREE.CircleGeometry(1.55, 40)
  for (let k = 0; k < 4; k++) {
    const q = p.sub(T(0, 0, 0, 0, (k * Math.PI) / 2))
    q.geo('copper', new THREE.CylinderGeometry(1.85, 1.95, 2.2, 32), T(0, 47, 3.1, Math.PI / 2)); q.geo('black', new THREE.TorusGeometry(1.72, 0.12, 8, 36), T(0, 47, 4.2)); q.b.geo('dial', dial, q.m.clone().multiply(T(0, 47, 4.225)))
    q.box('black', -0.75, 0.75, 41.9, 42.9, 3.7, 4.08)
    // gilded garlands on the drum
    for (const s of [-1, 1]) { const g = q.sub(T(0, 0, 0, 0, s * 0.62)); g.geo('gold', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.62, 42.85, 4.06), new THREE.Vector3(0, 41.9, 4.2), new THREE.Vector3(0.62, 42.85, 4.06)), 10, 0.07, 5)); for (const x of [-0.62, 0.62]) { g.geo('gold', new THREE.SphereGeometry(0.13, 7, 5), T(x, 42.86, 4.08)); g.geo('gold', new THREE.SphereGeometry(1, 7, 5), T(x, 42.5, 4.08, 0, 0, 0, [0.07, 0.3, 0.07])) } }
  }
  p.geo('verdigris', lathe([[0.45, 52.4], [0.4, 52.75], [0.55, 52.9], [1.02, 53.6], [1.06, 54.1], [0.8, 54.65], [0.4, 54.9], [0.2, 55.1], [0.12, 55.6]], 20))
  p.geo('black', new THREE.CylinderGeometry(0.05, 0.1, 4.6, 6), T(0, 57.6, 0)); p.geo('black', new THREE.TorusGeometry(0.26, 0.035, 5, 14), T(0, 55.9, 0)); p.box('black', 0.05, 1.05, 57.7, 58.3, -0.02, 0.02)
  for (let k = 0; k < 4; k++) p.geo('gold', new THREE.ConeGeometry(0.07, 1.1, 4), T(0, 60, 0, 0, 0, (k * Math.PI) / 4)); for (let k = 0; k < 4; k++) p.geo('gold', new THREE.ConeGeometry(0.07, 1.1, 4), T(0, 60, 0, 0, 0, Math.PI + (k * Math.PI) / 4))
}

export function buildChurch(c: CityData, roofs: Float32Array, mats: Record<string, THREE.Material>) {
  const all: Record<string, THREE.Material> = { ...mats, dial: new THREE.MeshStandardMaterial({ map: clockTexture(true), roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.0 }), dialW: new THREE.MeshStandardMaterial({ map: clockTexture(false), roughness: 0.5 }) }
  const b = new Batch(), I = new THREE.Matrix4(), root = new Part(b, I)
  // plan polygon in local coordinates, with the main front straightened to w = 0
  const plan = c.church.map(([x, y]) => churchLocal(x, y)); const fr = plan.map((p, i) => ({ p, i })).filter((o) => Math.abs(o.p[1]) < 1)
  const e = Math.max(...fr.map((o) => o.p[0])), w = Math.min(...fr.map((o) => o.p[0])); for (const o of fr) plan[o.i] = [o.p[0] > 0 ? e : w, 0]
  const N: P2[] = plan.map(([u, v]) => [u, -v]) // [u, north] so Batch.sweep's outward side is correct
  const area = N.reduce((s, a, i) => { const q = N[(i + 1) % N.length]; return s + a[0] * q[1] - q[0] * a[1] }, 0); if (area < 0) N.reverse()
  N.forEach((a, i) => {
    const q = N[(i + 1) % N.length], len = Math.hypot(q[0] - a[0], q[1] - a[1]); if (len < 0.3) return
    // matrix whose x runs along the wall (left to right from outside) and z points outwards
    const ang = Math.atan2(q[1] - a[1], q[0] - a[0]), f = root.sub(T((a[0] + q[0]) / 2, 0, -(a[1] + q[1]) / 2, 0, ang)), X = len / 2
    if (Math.abs(a[1]) < 0.01 && Math.abs(q[1]) < 0.01) {
      wall(f, -X, X, [0, 5.25, -5.25, 10.5, -10.5, 18.5, -18.5].map(U).concat([5.25, -5.25, 18.5, -18.5].map(L), [D(0, 2.06, 6.05), D(10.5), D(-10.5)]))
      for (const u of [2.65, 7.85, 13.15, 15.72, 21.9]) { column(f, u, -0.12); column(f, -u, -0.12) }
      dentils(f, -X, X); mainFront(f)
    } else {
      const rear = a[1] > 40 && q[1] > 40, n = Math.max(0, Math.floor((len - 1.6) / 5.1)), xs = Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * (rear ? 5.4 : 5.1))
      const chamfer = !rear && len > 5 && len < 9.5 && Math.abs(Math.sin(2 * ang)) > 0.6
      const ops: Opening[] = [...xs.map(U), ...xs.map((x) => ((rear && Math.abs(x) < 1) || (chamfer && n === 1) ? D(x) : L(x)))]
      wall(f, -X, X, len < 2 ? [] : ops); dentils(f, -X, X)
      if (rear) for (const u of [-X + 0.8, -2.7, 2.7, X - 0.8]) pilaster(f, u)
      else if (len > 6) { pilaster(f, -X + 0.85, 1.15); pilaster(f, X - 0.85, 1.15); if (len > 12) { pilaster(f, -X + 2.3, 1.15); pilaster(f, X - 2.3, 1.15) } }
      if (rear) pediment(f, X + 0.2, 5.4, 7, false)
      f.geo('metal', new THREE.CylinderGeometry(0.07, 0.07, 19.4, 8), T(X - 0.12, 9.2, 0.2))
    }
  })
  entablature(b, N, I)
  // attic wall, balustrade, urns
  const at: P2[] = [[-14.7, 3], [14.7, 3], [14.7, 8.5], [-14.7, 8.5]], t = new Batch()
  t.sweep('chTrim', at, [[0, 19], [0, 21.5], [0.1, 21.5], [0.1, 22], [0, 22], [0, 25.9], [0.12, 26], [0.16, 26.35], [0.5, 26.5], [0.5, 26.78], [-0.1, 26.86]]); t.build({ chTrim: all.chTrim }).children.forEach((m) => b.geo('chTrim', (m as THREE.Mesh).geometry))
  root.box('chWhite', -14.72, 14.72, 21.5, 22, -3.05, -2.86); root.box('chRoof', -14.6, 14.6, 26.6, 26.86, -8.4, -3.1)
  root.box('chWhite', -14.6, 14.6, 26.84, 27.04, -3.35, -2.8); root.box('chWhite', -14.6, 14.6, 28.16, 28.4, -3.35, -2.8)
  for (let k = 0; k < 6; k++) { const u = -13.6 + k * 5.44; root.box('chWhite', u - 0.42, u + 0.42, 26.84, 28.46, -3.45, -2.7); root.geo('chWhite', urn(), T(u, 28.44, -3.07)) }
  for (let u = -14.3; u < 14.4; u += 0.34) if (![0, 1, 2, 3, 4, 5].some((k) => Math.abs(u + 13.6 - k * 5.44) < 0.5)) root.geo('chWhite', baluster(), T(u, 27.04, -3.07))
  for (const s of [-1, 1]) tower(root.sub(T(s * 18.95, 0, -1.8 - 4.3)))
  // main roof surface (mitred hip computed from the OSM plan)
  const im = new THREE.Matrix4().makeRotationY(Math.atan2(CHURCH.uy, CHURCH.ux)).setPosition(CHURCH.cx, 0, -CHURCH.cy).invert(), R = new THREE.BufferGeometry(), pos: number[] = [], pt = new THREE.Vector3()
  for (let k = c.churchRoof[0] * 3; k < (c.churchRoof[0] + c.churchRoof[1]) * 3; k++) { pt.set(roofs[k * 3], roofs[k * 3 + 2] + 19.56, -roofs[k * 3 + 1]).applyMatrix4(im); pos.push(pt.x, pt.y, pt.z) }
  for (let k = 0; k < pos.length; k += 9) { const ny = (pos[k + 5] - pos[k + 2]) * (pos[k + 6] - pos[k]) - (pos[k + 3] - pos[k]) * (pos[k + 8] - pos[k + 2]); if (ny < 0) for (let j = 0; j < 3; j++) [pos[k + 3 + j], pos[k + 6 + j]] = [pos[k + 6 + j], pos[k + 3 + j]] }
  R.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); R.computeVertexNormals(); b.geo('chRoof', R)
  // terrace and steps around the building
  const steps = new Batch(); steps.sweep('chStone', N, [[3.9, -0.62], [3.9, -0.45], [3.5, -0.45], [3.5, -0.3], [3.1, -0.3], [3.1, -0.15], [2.7, -0.15], [2.7, 0], [-0.3, 0]]); steps.build({ chStone: all.chStone }).children.forEach((m) => b.geo('chStone', (m as THREE.Mesh).geometry))
  const g = b.build(all); g.name = 'nagytemplom'; g.position.set(CHURCH.cx, CHURCH.base, -CHURCH.cy); g.rotation.y = Math.atan2(CHURCH.uy, CHURCH.ux); g.updateMatrixWorld(true)
  return g
}
function pediment(f: Part, hw: number, rise: number, depth: number, clock: boolean) {
  const y = 19.6, a = Math.atan2(rise, hw), l = Math.hypot(rise, hw)
  f.geo('chWall', new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-hw + 0.3, 0), new THREE.Vector2(hw - 0.3, 0), new THREE.Vector2(0, rise - 0.1)]), { depth: 0.4, bevelEnabled: false }), T(0, y, 0.05))
  for (const s of [-1, 1]) {
    const r = f.sub(T((s * hw) / 2, y + rise / 2, 0, 0, 0, -s * a))
    r.box('chTrim', -l / 2, l / 2, -0.62, -0.3, 0, 0.72); r.box('chTrim', -l / 2 - 0.4, l / 2 + 0.1, -0.02, 0.36, -depth, 1.5); r.box('chTrim', -l / 2 - 0.3, l / 2 + 0.06, -0.3, -0.02, 0, 1.22); r.box('chRoof', -l / 2 - 0.45, l / 2 + 0.12, 0.36, 0.42, -depth, 1.56)
    const n = Math.round(l / 0.4); for (let k = 0; k < n; k++) { const x = -l / 2 + ((k + 0.5) * l) / n; r.box('chTrim', x - 0.1, x + 0.1, -0.32, -0.04, 0.68, 0.98) }
  }
  if (clock) { f.b.geo('dialW', new THREE.CircleGeometry(1, 36), f.m.clone().multiply(T(0, 22.4, 0.52))); f.geo('chTrim', new THREE.TorusGeometry(1.05, 0.12, 8, 36), T(0, 22.4, 0.5)) }
  else { f.geo('glass', new THREE.CircleGeometry(0.6, 24), T(0, y + rise * 0.4, 0.5)); f.geo('chTrim', new THREE.TorusGeometry(0.66, 0.1, 8, 24), T(0, y + rise * 0.4, 0.48)) }
}
const mainFront = (f: Part) => { pediment(f, 17.5, 8.4, 3, true) }
