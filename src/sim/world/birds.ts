import * as THREE from 'three'
import { rng } from '../geo'
/** A small flock of pigeons circling the church towers. */
export class Birds {
  readonly group = new THREE.Group(); private wings: THREE.InstancedMesh; private body: THREE.InstancedMesh; private b: { r: number; h: number; s: number; o: number; w: number }[] = []
  constructor(n = 26) {
    const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.09, 0.34, 0, 0.02, 0, 0, 0.11], 3)); w.computeVertexNormals()
    const m = new THREE.MeshStandardMaterial({ color: '#5d6269', side: THREE.DoubleSide, roughness: 0.9 }); this.wings = new THREE.InstancedMesh(w, m, n * 2); this.body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5).scale(0.055, 0.05, 0.17), m, n); this.wings.frustumCulled = this.body.frustumCulled = false; this.group.add(this.wings, this.body)
    const r = rng(3); for (let i = 0; i < n; i++) this.b.push({ r: 16 + r() * 13, h: 32 + r() * 16, s: 0.24 + r() * 0.06, o: r() * 1.4, w: r() * 6 })
  }
  update(t: number) {
    const m = new THREE.Matrix4(), q = new THREE.Matrix4(), e = new THREE.Euler()
    this.b.forEach((b, i) => { const a = t * b.s + b.o, x = -10 + Math.cos(a) * (b.r + Math.sin(t * 0.3 + b.w) * 4), z = -72 + Math.sin(a) * b.r * 1.4, y = b.h + Math.sin(t * 0.5 + b.w) * 2; m.makeRotationFromEuler(e.set(0, -a, -0.35)); m.setPosition(x, y, z); this.body.setMatrixAt(i, m); const f = Math.sin(t * 15 + b.w) * 0.75 * (Math.sin(t * 0.7 + b.w) > -0.3 ? 1 : 0.12) + 0.15; for (const s of [0, 1]) { q.makeRotationFromEuler(e.set(0, 0, s ? Math.PI - f : f)); this.wings.setMatrixAt(i * 2 + s, q.premultiply(m)) } })
    this.wings.instanceMatrix.needsUpdate = this.body.instanceMatrix.needsUpdate = true
  }
}
