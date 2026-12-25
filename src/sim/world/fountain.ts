import * as THREE from 'three'
import { ccw } from '../geo'
import type { CityData, P2 } from '../types'
const C: P2 = [-19.3, -63.4], MID: P2 = [-18.31, -63.41], RIM = 8.1
/** Moving droplets of the Phoenix fountain and the outlines of its basins. The fountain itself is part of the Blender model. */
export function buildFountain(c: CityData) {
  const walls: { p: P2[]; top: number }[] = [], arc: P2[] = []
  for (const r of c.regions.water ?? []) if (Math.hypot(r[0][0][0] - MID[0], r[0][0][1] - MID[1]) < 12) walls.push({ p: ccw(r[0]), top: 1.33 })
  for (let k = 0; k <= 22; k++) { const a = ((201 + (k / 22) * 91) * Math.PI) / 180; arc.push([C[0] + Math.cos(a) * RIM, C[1] + Math.sin(a) * RIM]) }
  // ballistic arcs at the same places and speeds as the modelled jets
  const J = [{ x: -22, z: 60.2, y: 1.12, vx: 0, vy: 6.2, vz: 0, n: 150 }]
  for (let k = 0; k < 9; k++) { const a = ((60 + k * 14) * Math.PI) / 180; J.push({ x: C[0] + Math.cos(a) * 7, z: -(C[1] + Math.sin(a) * 7), y: 1.12, vx: -Math.cos(a) * 1.3, vy: 3, vz: Math.sin(a) * 1.3, n: 40 }) }
  for (let k = 0; k < 5; k++) { const a = ((215 + k * 15) * Math.PI) / 180; J.push({ x: MID[0] + Math.cos(a) * 1.1, z: -(MID[1] + Math.sin(a) * 1.1), y: 0.13, vx: Math.cos(a) * 1.5, vy: 4.1, vz: -Math.sin(a) * 1.5, n: 52 }) }
  const N = J.reduce((s, j) => s + j.n, 0), mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.024, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, transparent: true, opacity: 0.72 }), N), m = new THREE.Matrix4(); mesh.frustumCulled = false
  const update = (t: number) => { let i = 0; for (const j of J) { const T = (2 * j.vy) / 9.81; for (let k = 0; k < j.n; k++) { const u = (t + (k / j.n) * T + ((k * 7) % 5) * 0.01) % T, s = 0.7 + ((k * 13) % 7) * 0.12, e = ((k * 37) % 11) / 11 - 0.5, f = ((k * 53) % 13) / 13 - 0.5; m.makeScale(s, s * 1.9, s); m.setPosition(j.x + j.vx * u + e * 0.16 * u, j.y + j.vy * u - 4.905 * u * u, j.z + j.vz * u + f * 0.16 * u); mesh.setMatrixAt(i++, m) } } mesh.instanceMatrix.needsUpdate = true }
  return { mesh, walls, arc, update }
}
