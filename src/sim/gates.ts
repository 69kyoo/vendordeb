import * as THREE from 'three'
import type { Route } from './game'
/** Light arches for timed runs. They float above the city model and are only visible during a run. */
export class Gates {
  readonly group = new THREE.Group(); private pair: { g: THREE.Group; mats: THREE.ShaderMaterial[] }[] = []; private burst = 0; private last = -1
  constructor() {
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group(), mk = (beam: boolean) => new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { t: { value: 0 }, power: { value: 1 }, tint: { value: new THREE.Color('#ffd35a') } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 vUv; uniform float t, power; uniform vec3 tint; void main(){ ${beam ? 'float a = pow(1. - vUv.y, 2.2) * .5 * (.8 + .2 * sin(vUv.y * 40. - t * 5.));' : 'float a = .85 + .35 * sin(vUv.x * 37.7 - t * 6.);'} gl_FragColor = vec4(tint * a * power * 1.7, a * power); }`,
      })
      const ring = mk(false), beam = mk(true), arch = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.085, 10, 72, Math.PI), ring), L = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.9, 10), ring), R = L.clone(); arch.position.y = 0.9; L.position.set(-2.9, 0.45, 0); R.position.set(2.9, 0.45, 0)
      const column = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 46, 24, 1, true).translate(0, 23, 0), beam); g.add(arch, L, R, column); this.group.add(g); this.pair.push({ g, mats: [ring, beam] })
    }
    this.group.visible = false
  }
  update(r: Route | undefined, next: number, on: boolean, dt: number, time: number) {
    this.group.visible = on; if (!on || !r) { this.last = -1; return }
    if (next !== this.last) { this.last = next; this.burst = 1 } this.burst = Math.max(0, this.burst - dt * 2.5)
    this.pair.forEach(({ g, mats }, i) => {
      const p = r.points[next + i], a = r.points[next + i - 1]; g.visible = Boolean(p); if (!p) return
      const b = r.points[next + i + 1] ?? p, dx = b[0] - a[0], dy = b[1] - a[1]; g.position.set(p[0], 0, -p[1]); g.rotation.y = Math.atan2(dx, -dy); g.scale.setScalar(i ? 1 : 1 + 0.25 * this.burst)
      for (const m of mats) { m.uniforms.t.value = time; m.uniforms.power.value = i ? 0.28 : 1 + this.burst }
    })
  }
}
