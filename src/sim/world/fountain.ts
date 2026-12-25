import * as THREE from 'three'
import { ccw } from '../geo'
import type { CityData, P2 } from '../types'
/** Centre of the arcs in the OpenStreetMap outline of the Phoenix fountain, same numbers as in blender/src/places.py. */
const O: P2 = [-18.4, -63.5], rad = (d: number) => (d * Math.PI) / 180
const arc = (r: number, a0: number, a1: number, n = 24): P2[] => Array.from({ length: n + 1 }, (_, k) => { const a = rad(a0 + ((a1 - a0) * k) / n); return [O[0] + Math.cos(a) * r, O[1] + Math.sin(a) * r] })
interface Jet { x: number; y: number; z: number; vx: number; vy: number; vz: number; n: number; end?: number }
/** Moving droplets of the two fountains and the outlines of their basins. The fountains themselves are part of the Blender model. */
export function buildFountain(c: CityData) {
  const east = (c.regions.water ?? []).map((r) => ccw(r[0])).find((p) => Math.hypot(p[0][0] - 39.6, p[0][1] + 108) < 12)
  const walls: { p: P2[]; top: number }[] = [{ p: ccw([...arc(9.1, 109, 199), ...arc(2.5, 199, 109, 8)]), top: 1.1 }]; if (east) walls.push({ p: east, top: 0.64 })
  const w = rad(-69), v = rad(-71)
  /** Kerbs that can be stepped onto and the relief wall and railing that cannot. */
  const lines: { l: P2[]; top: number }[] = [{ l: arc(7.2, -70, 109, 40), top: 0.46 }, { l: arc(4.6, -15, 109), top: 0.46 }, { l: arc(2.75, 203, 286, 8), top: 1 }, { l: [[O[0] + Math.cos(w) * 2.3, O[1] + Math.sin(w) * 2.3], [O[0] + Math.cos(v) * 7.4, O[1] + Math.sin(v) * 7.4]], top: 1.4 }]
  const J: Jet[] = [{ x: O[0] + Math.cos(rad(154)) * 5.4, z: -(O[1] + Math.sin(rad(154)) * 5.4), y: 0.93, vx: 0, vy: 6.4, vz: 0, n: 150 }]
  for (let k = 0; k < 14; k++) { const a = rad(116 + k * 5.8); J.push({ x: O[0] + Math.cos(a) * 8.2, z: -(O[1] + Math.sin(a) * 8.2), y: 0.93, vx: -Math.cos(a) * 2.3, vy: 3.6, vz: Math.sin(a) * 2.3, n: 26 }) }
  for (const d of [-62, -49, -36, -23]) { const a = rad(d); J.push({ x: O[0] + Math.cos(a) * 2.7, z: -(O[1] + Math.sin(a) * 2.7), y: 0.44, vx: -Math.cos(a) * 1.15, vy: 2.7, vz: Math.sin(a) * 1.15, n: 36, end: 0.12 }) }
  if (east) {
    const s = east.reduce((q, p) => [q[0] + p[0] / east.length, q[1] + p[1] / east.length], [0, 0]); for (let k = 0; k < 6; k++) { const a = k * 2.4, e = 0.12 + k * 0.06; J.push({ x: s[0] + Math.cos(a) * e, z: -s[1] + Math.sin(a) * e, y: 2.6, vx: Math.cos(a) * 0.12, vy: 4.6, vz: Math.sin(a) * 0.12, n: 34 }) }
    for (let k = 0; k < 14; k++) { const a = (k * Math.PI) / 7; J.push({ x: s[0] + Math.cos(a) * 1.68, z: -s[1] + Math.sin(a) * 1.68, y: 2.6, vx: Math.cos(a) * 0.25, vy: 0.05, vz: Math.sin(a) * 0.25, n: 16, end: 0.45 }) }
  }
  const T = J.map((j) => (j.vy + Math.sqrt(j.vy * j.vy + 19.62 * (j.y - (j.end ?? j.y)))) / 9.81), N = J.reduce((s, j) => s + j.n, 0)
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.024, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, transparent: true, opacity: 0.72 }), N), m = new THREE.Matrix4(); mesh.frustumCulled = false
  const update = (t: number) => { let i = 0; J.forEach((j, q) => { for (let k = 0; k < j.n; k++) { const u = (t + (k / j.n) * T[q] + ((k * 7) % 5) * 0.01) % T[q], s = 0.7 + ((k * 13) % 7) * 0.12, e = ((k * 37) % 11) / 11 - 0.5, f = ((k * 53) % 13) / 13 - 0.5; m.makeScale(s, s * 1.9, s); m.setPosition(j.x + j.vx * u + e * 0.16 * u, j.y + j.vy * u - 4.905 * u * u, j.z + j.vz * u + f * 0.16 * u); mesh.setMatrixAt(i++, m) } }); mesh.instanceMatrix.needsUpdate = true }
  return { mesh, walls, lines, update }
}
