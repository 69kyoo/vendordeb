import * as THREE from 'three'
import { Batch } from '../batch'
import { ccw } from '../geo'
import { shared } from '../materials'
import { textTexture, signMaterial, type Solid } from './furniture'
import type { CityData, P2 } from '../types'
const M4 = (x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s: [number, number, number] = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(...s))
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0)
export type Models = Record<string, THREE.BufferGeometry>
export const MODEL_NAMES = ['kossuth', 'group1', 'group2', 'bocskai', 'citizen', 'family', 'phoenix']
export function parseModel(buf: ArrayBuffer) {
  const [nv, nt] = new Uint32Array(buf, 0, 2), g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, 8, nv * 3), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, 8 + nv * 12, nt * 3), 1)); g.computeVertexNormals()
  const w = new Uint8Array(nv * 3).fill(255); g.setAttribute('color', new THREE.BufferAttribute(w, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nv * 2), 2)); return g
}
const waterMaterial = () => {
  const m = new THREE.MeshStandardMaterial({ color: '#3f8fa6', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.82, envMapIntensity: 1.2 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = shared.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <fog_vertex>', '#include <fog_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;uniform float uT;').replace('#include <normal_fragment_maps>', `vec2 q=wp.xz;vec2 d=vec2(0.);for(int i=0;i<4;i++){float f=2.6+float(i)*2.3;vec2 k=vec2(cos(float(i)*2.1),sin(float(i)*2.1));d+=k*cos(dot(q,k)*f+uT*(1.6+float(i)*.7))*.045;}normal=normalize(normal+(viewMatrix*vec4(d.x,0.,d.y,0.)).xyz);`)
  }
  return m
}
export function buildMonuments(c: CityData, models: Models, mats: Record<string, THREE.Material>) {
  const g = new THREE.Group(), b = new Batch(), solids: Solid[] = [], walls: P2[][] = [], anim: ((t: number) => void)[] = []
  const figure = (n: string, k: string, m: THREE.Matrix4) => { const o = new THREE.Mesh(models[n], mats[k]); o.applyMatrix4(m); o.castShadow = o.receiveShadow = true; g.add(o) }
  const label = (t: string, w: number, h: number, m: THREE.Matrix4, fg = '#3b3a36', bg = '') => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), Object.assign(signMaterial(textTexture((q, W, H) => { if (bg) { q.fillStyle = bg; q.fillRect(0, 0, W, H) } q.fillStyle = fg; q.font = '600 84px Georgia, serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(t, W / 2, H / 2, W - 20) })), { transparent: !bg })); o.applyMatrix4(m); g.add(o) }
  const pale = new THREE.Color('#f6f3ec')
  // --- Kossuth-szobor (1914): stepped limestone base, central pier, two side groups. OSM position, faces south.
  {
    const [x, y] = [-28.52, 3.7], R = M4(x, 0, -y, 0.12), at = (m: THREE.Matrix4) => R.clone().multiply(m), S = (w: number, h: number, d: number, px: number, py: number, pz: number) => b.geo('marble', box(w, h, d), at(M4(px, py, pz)), pale)
    S(10.4, 0.18, 6.2, 0, 0, 0); S(9.2, 0.2, 5.4, 0, 0.18, 0); S(8.4, 0.5, 4.6, 0, 0.38, 0); S(6.6, 0.42, 3.6, 0, 0.88, 0); S(2, 0.25, 2.2, -2.3, 1.3, 0.3); S(2, 0.25, 2.2, 2.3, 1.3, 0.3)
    S(2.1, 1.5, 2.1, 0, 1.3, 0); S(2.3, 0.14, 2.3, 0, 2.76, 0)
    const pier = new THREE.CylinderGeometry(1.02, 1.28, 2.7, 4, 1).rotateY(Math.PI / 4).translate(0, 1.35, 0); b.geo('marble', pier.toNonIndexed(), at(M4(0, 2.9, 0)), pale); S(1.75, 0.16, 1.75, 0, 5.58, 0)
    figure('kossuth', 'bronze', at(M4(0, 5.72, 0, 0, 0, 0, [1.9, 1.9, 1.9]))); figure('group1', 'bronze', at(M4(-2.4, 1.5, 0.3, 0, 0, 0, [1.18, 1.18, 1.18]))); figure('group2', 'bronze', at(M4(2.4, 1.5, 0.3, 0, 0, 0, [1.18, 1.18, 1.18]))); label('KOSSUTH', 1.1, 0.26, at(M4(0, 4.9, 0.78, 0, -0.068)))
    walls.push([[-5.2, -3.1], [5.2, -3.1], [5.2, 3.1], [-5.2, 3.1]].map(([u, v]) => { const p = new THREE.Vector3(u, 0, v).applyMatrix4(R); return [p.x, -p.z] as P2 }))
  }
  // --- other statues (figure sculpts are generic approximations)
  const statue = (x: number, y: number, n: string, h: number, ph: number, ry: number, name: string) => { b.geo('marble', box(2.4, 0.3, 2.4), M4(x, 0, -y, ry), pale); b.geo('marble', box(1.7, 0.35, 1.7), M4(x, 0.3, -y, ry), pale); b.geo('marble', box(1.25, ph - 0.65, 1.25), M4(x, 0.65, -y, ry), pale); b.geo('marble', box(1.5, 0.16, 1.5), M4(x, ph, -y, ry), pale); const s = h / 1.8; figure(n, 'bronze', M4(x, ph + 0.15, -y, ry, 0, 0, [s, s, s])); label(name, 1.05, 0.26, M4(x, 0, -y, ry).multiply(M4(0, ph * 0.72, 0.64))); solids.push({ x, y, r: 1.45 }) }
  statue(-14.12, 134.58, 'bocskai', 3, 3.1, Math.PI, 'BOCSKAI'); statue(89.86, 186.54, 'citizen', 2.7, 2.6, 0, 'CSOKONAI'); statue(-59.9, 16.36, 'citizen', 1.9, 1, 1, 'SZABÓ LŐRINC')
  figure('family', 'bronze', M4(53.03, 0.35, 135.48, -1.3, 0, 0, [1.1, 1.1, 1.1])); b.geo('marble', box(2.6, 0.35, 1.8), M4(53.03, 0, 135.48, -1.3), pale); solids.push({ x: 53.03, y: -135.48, r: 1.4 })
  // Gályarabok emlékoszlopa
  { const [x, y] = [6.99, 125.41]; b.geo('marble', box(3, 0.3, 3), M4(x, 0, -y), pale); b.geo('marble', box(1.9, 1.7, 1.9), M4(x, 0.3, -y), pale); b.geo('marble', box(2.1, 0.2, 2.1), M4(x, 2, -y), pale); b.geo('marble', new THREE.CylinderGeometry(0.42, 0.5, 5, 24).translate(0, 2.5, 0), M4(x, 2.2, -y), pale); b.geo('marble', box(1.2, 0.35, 1.2), M4(x, 7.2, -y), pale); b.geo('bronze', new THREE.SphereGeometry(0.42, 18, 12), M4(x, 7.95, -y)); solids.push({ x, y, r: 1.6 }) }
  // Üvegpiramis (glass pyramid above the ruins)
  { const [x, y] = [-44.18, 50.79], q = new THREE.ConeGeometry(3.4, 3.2, 4).toNonIndexed(); const m = new THREE.Mesh(q, new THREE.MeshPhysicalMaterial({ color: '#a9c6cc', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.42, envMapIntensity: 1.6 })); m.position.set(x, 1.95, -y); m.rotation.y = 0.35; g.add(m); b.geo('stone', box(4.9, 0.36, 4.9), M4(x, 0, -y, 0.35 + Math.PI / 4)); for (let k = 0; k < 4; k++) { const a = 0.35 + (k * Math.PI) / 2, d = new THREE.Vector3(Math.sin(a) * 3.4, -3.2, Math.cos(a) * 3.4), l = d.length(); b.geo('metal', new THREE.CylinderGeometry(0.035, 0.035, l, 6), new THREE.Matrix4().compose(new THREE.Vector3(x, 3.55, -y).addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1))) } solids.push({ x, y, r: 3.1 }) }
  // --- Főnix-szökőkút: basin outline from OSM water polygons
  const water = waterMaterial()
  const pools = (c.regions.water ?? []).map((r) => r[0]).sort((a, q) => q.length - a.length), rimM = new THREE.Color('#f1efe9')
  for (const p of pools) {
    if (Math.hypot(p[0][0] + 18.5, p[0][1] + 63) > 12) { // small ornamental basins elsewhere
      const w = new Batch(); w.flat('w', [p], 0.42); g.add(w.build({ w: water }, { cast: false })); b.flat('mosaic', [p], 0.06); b.sweep('marble', p, [[0.3, 0], [0.32, 0.42], [0.26, 0.56], [0.14, 0.62], [-0.06, 0.6], [-0.16, 0.5], [-0.16, 0.06]], rimM); walls.push(p); continue
    }
    // Phoenix fountain: a raised blue-mosaic basin around a shallow marble pool (heights read from photographs)
    const w = new Batch(); w.flat('w', [p], 1.08); g.add(w.build({ w: water }, { cast: false })); b.flat('mosaic', [p], 0.7); { const q = ccw(p), cx = q.reduce((t, w2) => t + w2[0], 0) / q.length, cy = q.reduce((t, w2) => t + w2[1], 0) / q.length; b.flat('square', [q.map(([a1, a2]) => { const l = Math.hypot(a1 - cx, a2 - cy); return [a1 + ((a1 - cx) / l) * 4, a2 + ((a2 - cy) / l) * 4] as P2 })], 0.004) } b.sweep('render', p, [[0.12, 0], [0.12, 1.02]], new THREE.Color('#e6d9bd'))
    b.sweep('marble', p, [[0.12, 1.02], [0.34, 1.04], [0.38, 1.12], [0.36, 1.26], [0.24, 1.33], [-0.16, 1.33], [-0.24, 1.24], [-0.24, 0.7]], rimM); walls.push(p)
  }
  {
    const [x, y] = [-18.31, -63.41], C: P2 = [-19.3, -63.4], R = 8.1, arc: P2[] = []
    for (let k = 0; k <= 22; k++) { const a = ((201 + (k / 22) * 91) * Math.PI) / 180; arc.push([C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R]) }
    b.flat('marble', [[...arc, [x, y]]], 0.05, new THREE.Color('#dfe5e2')); const film = waterMaterial(); film.opacity = 0.3; film.color.set('#b9cfd0'); const w = new Batch(); w.flat('w', [[...arc, [x, y]]], 0.13); g.add(w.build({ w: film }, { cast: false }))
    b.sweep('marble', [...arc].reverse(), [[-0.28, 0], [-0.3, 0.3], [-0.2, 0.42], [0, 0.46], [0.2, 0.42], [0.3, 0.3], [0.3, 0.05]], rimM, false); for (let k = 0; k + 1 < arc.length; k++) walls.push([arc[k], arc[k + 1]])
    b.geo('whiteStone', new THREE.CylinderGeometry(0.42, 0.5, 2.5, 20).translate(0, 1.25, 0), M4(x, 0, -y)); b.geo('verdigris', new THREE.CylinderGeometry(0.72, 0.42, 0.5, 20).translate(0, 0.25, 0), M4(x, 2.5, -y))
    for (let k = 0; k < 22; k++) { const a = k * 2.4, r = 0.2 + (k % 3) * 0.2; b.geo('gold', new THREE.ConeGeometry(0.11, 0.75 + (k % 4) * 0.1, 5), M4(x + Math.cos(a) * r, 3.35, -y + Math.sin(a) * r, -a, 0, -0.35)) }
    figure('phoenix', 'whiteStone', M4(x, 3.35, -y, 0.4, 0, 0, [1.12, 1.12, 1.12]))
    // water jets: ballistic arcs of droplets
    const J: { x: number; z: number; y: number; vx: number; vy: number; vz: number; n: number }[] = [{ x: -22, z: 60.2, y: 1.08, vx: 0, vy: 6.4, vz: 0, n: 130 }]
    for (let k = 0; k < 9; k++) { const a = ((60 + k * 14) * Math.PI) / 180; J.push({ x: C[0] + Math.cos(a) * 7, z: -(C[1] + Math.sin(a) * 7), y: 1.1, vx: -Math.cos(a) * 1.3, vy: 3, vz: Math.sin(a) * 1.3, n: 34 }) }
    for (let k = 0; k < 5; k++) { const a = ((215 + k * 15) * Math.PI) / 180; J.push({ x: x + Math.cos(a) * 1.1, z: -(y + Math.sin(a) * 1.1), y: 0.13, vx: Math.cos(a) * 1.5, vy: 4.1, vz: -Math.sin(a) * 1.5, n: 46 }) }
    const N = J.reduce((s, j) => s + j.n, 0), im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.032, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.15, transparent: true, opacity: 0.72 }), N), m = new THREE.Matrix4(); im.frustumCulled = false; g.add(im)
    anim.push((t) => { let i = 0; for (const j of J) { const T = (2 * j.vy) / 9.81; for (let k = 0; k < j.n; k++) { const u = ((t + (k / j.n) * T + ((k * 7) % 5) * 0.01) % T), s = 0.7 + ((k * 13) % 7) * 0.12, e = ((k * 37) % 11) / 11 - 0.5, e2 = ((k * 53) % 13) / 13 - 0.5; m.makeScale(s, s * 1.9, s); m.setPosition(j.x + j.vx * u + e * 0.1 * u, j.y + j.vy * u - 4.905 * u * u, j.z + j.vz * u + e2 * 0.1 * u); im.setMatrixAt(i++, m) } } im.instanceMatrix.needsUpdate = true })
  }
  // --- coat-of-arms mosaic in the paving
  {
    const t = textTexture((q, w) => { const R = w / 2; q.translate(R, R); const ring = (r: number, col: string) => { q.fillStyle = col; q.beginPath(); q.arc(0, 0, r * R, 0, 7); q.fill() }; ring(1, '#7d7468'); ring(0.95, '#d9cdb4'); ring(0.8, '#8c3b34'); ring(0.76, '#e3d9c4'); ring(0.7, '#5a6d84')
      q.fillStyle = '#cdb36c'; for (let k = 0; k < 16; k++) { q.save(); q.rotate((k * Math.PI) / 8); q.beginPath(); q.moveTo(-14, -0.42 * R); q.lineTo(0, -0.62 * R); q.lineTo(14, -0.42 * R); q.fill(); q.restore() } ring(0.4, '#cdb36c')
      q.fillStyle = '#8f4438'; q.beginPath(); q.moveTo(0, -0.3 * R); q.quadraticCurveTo(0.34 * R, -0.25 * R, 0.14 * R, 0.02 * R); q.lineTo(0.2 * R, 0.28 * R); q.lineTo(-0.2 * R, 0.28 * R); q.lineTo(-0.14 * R, 0.02 * R); q.quadraticCurveTo(-0.34 * R, -0.25 * R, 0, -0.3 * R); q.fill()
      q.globalAlpha = 0.35; q.strokeStyle = '#4b443a'; q.lineWidth = 1; for (let r = 0.05; r < 1; r += 0.035) { q.beginPath(); q.arc(0, 0, r * R, 0, 7); q.stroke(); const n = Math.round(r * 90); for (let k = 0; k < n; k++) { const a = (k / n) * 6.283; q.beginPath(); q.moveTo(Math.cos(a) * r * R, Math.sin(a) * r * R); q.lineTo(Math.cos(a) * (r + 0.035) * R, Math.sin(a) * (r + 0.035) * R); q.stroke() } } }, 1024, 1024)
    const o = new THREE.Mesh(new THREE.CircleGeometry(1.75, 48), new THREE.MeshStandardMaterial({ map: t, color: '#a39c90', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })); o.rotation.x = -Math.PI / 2; o.position.set(-24.2, 0.006, 11.1); o.receiveShadow = true; g.add(o)
  }
  // --- kiosk, clock, well, café terrace (positions from the tower photograph)
  { const [x, y] = [5, -100]; b.geo('greenPaint', new THREE.CylinderGeometry(1.25, 1.25, 2.6, 8).translate(0, 1.3, 0), M4(x, 0, -y)); b.geo('greenPaint', new THREE.CylinderGeometry(1.6, 1.55, 0.22, 8), M4(x, 2.68, -y)); b.geo('copper', new THREE.ConeGeometry(1.5, 0.95, 8), M4(x, 3.25, -y)); b.geo('gold', new THREE.SphereGeometry(0.13, 10, 8), M4(x, 3.8, -y)); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + Math.PI / 8; const f = (q: number) => M4(x + Math.sin(a) * q, 1.6, -y + Math.cos(a) * q, a), at = (w: number, h: number, u: number, v: number) => b.geo('greenPaint', box(w, h, 0.06), f(1.17).multiply(M4(u, v, 0))); b.geo('glass', new THREE.PlaneGeometry(0.7, 1.15), f(1.168)); at(0.06, 1.3, -0.38, -0.65); at(0.06, 1.3, 0.38, -0.65); at(0.82, 0.07, 0, 0.58); at(0.82, 0.07, 0, -0.65); at(0.035, 1.2, 0, -0.6); b.geo('greenPaint', box(0.78, 0.5, 0.035), f(1.165).multiply(M4(0, -1.35, 0))); b.geo('gold', box(0.8, 0.03, 0.03), f(1.18).multiply(M4(0, 0.8, 0))) } solids.push({ x, y, r: 1.4 }) }
  { const [x, y] = [2, -106]; for (const s of [-0.7, 0.7]) b.geo('greenPaint', new THREE.CylinderGeometry(0.06, 0.08, 3.3, 10).translate(0, 1.65, 0), M4(x + s, 0, -y)); b.geo('greenPaint', box(1.9, 0.75, 0.24), M4(x, 2.6, -y)); for (const s of [1, -1]) label('14:50', 1.6, 0.5, M4(x, 2.97, -y + s * 0.125, s > 0 ? 0 : Math.PI), '#ffb34a', '#0c0d0c'); solids.push({ x: x - 0.7, y, r: 0.15 }, { x: x + 0.7, y, r: 0.15 }) }
  { const [x, y] = [5, -116]; b.geo('marble', new THREE.CylinderGeometry(1.15, 1.25, 0.95, 8).translate(0, 0.475, 0), M4(x, 0, -y), pale); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; b.geo('black', new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6).translate(0, 0.95, 0), M4(x + Math.cos(a), 0.9, -y + Math.sin(a))); b.geo('black', new THREE.TorusGeometry(0.5, 0.025, 5, 12, Math.PI / 2), M4(x + Math.cos(a) * 0.5, 2.8, -y + Math.sin(a) * 0.5, -a)) } b.geo('black', new THREE.TorusGeometry(1, 0.03, 6, 24), M4(x, 2.8, -y, 0, Math.PI / 2)); b.geo('gold', new THREE.SphereGeometry(0.1, 8, 6), M4(x, 3.35, -y)); solids.push({ x, y, r: 1.35 }) }
  const cols = ['#e9e4d8', '#c9c2b2', '#e9e4d8', '#d9cfba']
  const parasol = (x: number, y: number, k: number) => { b.geo('metal', new THREE.CylinderGeometry(0.03, 0.03, 2.6, 8).translate(0, 1.3, 0), M4(x, 0, -y)); b.geo('awning', new THREE.ConeGeometry(1.75, 0.55, 8, 1, true), M4(x, 2.62, -y, 0.39), new THREE.Color(cols[k % 4])); b.geo('awning', new THREE.CylinderGeometry(1.75, 1.75, 0.18, 8, 1, true), M4(x, 2.27, -y, 0.39), new THREE.Color(cols[k % 4])); b.geo('marble', box(0.6, 0.09, 0.6), M4(x, 0, -y)); solids.push({ x, y, r: 0.3 }) }
  const table = (x: number, y: number, a: number) => { b.geo('metal', new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8).translate(0, 0.36, 0), M4(x, 0, -y)); b.geo('wood', new THREE.CylinderGeometry(0.38, 0.38, 0.03, 20), M4(x, 0.73, -y)); b.geo('black', new THREE.CylinderGeometry(0.22, 0.24, 0.02, 14), M4(x, 0.01, -y)); for (let k = 0; k < 3; k++) { const t = a + (k * Math.PI * 2) / 3, m = M4(x + Math.sin(t) * 0.72, 0, -y + Math.cos(t) * 0.72, t); const q = (g2: THREE.BufferGeometry, n: THREE.Matrix4, mk = 'black') => b.geo(mk, g2, m.clone().multiply(n)); q(box(0.42, 0.03, 0.4), M4(0, 0.44, 0), 'wood'); q(box(0.42, 0.42, 0.025), M4(0, 0.5, 0.2, 0, 0.12), 'wood'); for (const [u, v] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.18], [0.18, 0.18]]) q(box(0.025, 0.44, 0.025), M4(u, 0, v)) } solids.push({ x, y, r: 0.75 }) }
  for (let k = 0; k < 4; k++) { const t = k / 3, x = 25.2 + 1.8 * (1 - t), y = 28 - t * 14; parasol(x, y, k); table(x + 0.1, y - 1.7, k); table(x + 1.1, y + 0.2, k * 2 + 1) }
  // church information board near the start
  g.add(b.build(mats, { noCast: [] }))
  return { group: g, solids, walls, update: (t: number) => anim.forEach((f) => f(t)) }
}
/** Kistemplom tower: photo texture on a measured shaft with its characteristic bastion crown. */
export function buildKistemplom(mats: Record<string, THREE.Material>) {
  const b = new Batch(), W = new THREE.Color('#f3eee0'), q: P2[] = [[37, -310], [40, -321], [48, -318], [44.6, -307]], h = 28.5
  const o = q.map((p, i) => [p, q[(i + 1) % 4]] as [P2, P2]); for (const [a, c] of o) { b.wall('whiteStone', a, c, 0, 5.5, [0, 0, 8, 5.5], W); b.wall('f:kistemplom', a, c, 5.5, h, [0, 0, 1, 1]) }
  b.sweep('whiteStone', q, [[0, 5.2], [0.25, 5.3], [0.25, 5.6], [0, 5.7]], W); b.sweep('whiteStone', q, [[0, h - 0.2], [0.35, h], [0.35, h + 1.3], [-0.35, h + 1.3], [-0.35, h]], W); b.flat('roof2', [q], h + 0.1)
  for (const [x, y] of q) { b.geo('whiteStone', new THREE.CylinderGeometry(1.35, 1.15, 3.6, 12).translate(0, 1.4, 0), M4(x, h - 0.6, -y), W); for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; b.geo('whiteStone', box(0.6, 0.75, 0.42), M4(x + Math.cos(a) * 1.15, h + 2.6, -y + Math.sin(a) * 1.15, -a + Math.PI / 2), W) } }
  for (const [a, c] of o) for (let k = 1; k < 5; k++) b.geo('whiteStone', box(0.8, 0.8, 0.6), M4(a[0] + ((c[0] - a[0]) * k) / 5, h + 1.3, -(a[1] + ((c[1] - a[1]) * k) / 5), Math.atan2(c[1] - a[1], c[0] - a[0])), W)
  // nave windows: their rhythm is an approximation, no usable photograph shows the side walls
  const arch = (w: number, t: number) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, t); s.absarc(0, t, w, 0, Math.PI, false); s.lineTo(-w, 0); return s }
  const ring = arch(0.92, 3.3), hole = arch(0.68, 3.3); ring.holes.push(hole)
  for (const [a, c, n] of [[[-8.2, -318.8], [34.33, -303.36], 6], [[42.27, -329.31], [1.04, -344.26], 6]] as [P2, P2, number][]) {
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]), dx = (c[0] - a[0]) / L, dy = (c[1] - a[1]) / L, out: P2 = [-dy, dx], sgn = a[1] > -325 ? 1 : 1, ry = Math.atan2(out[0] * sgn, -out[1] * sgn)
    for (let k = 0; k < n; k++) {
      const t = ((k + 0.5) / n) * L, m = (o: number, z = 0) => M4(a[0] + dx * t + out[0] * o, 3.6 + z, -(a[1] + dy * t + out[1] * o), ry); b.geo('glass', new THREE.ShapeGeometry(hole), m(0.02)); b.geo('whiteStone', new THREE.ExtrudeGeometry(ring, { depth: 0.12, bevelEnabled: false }), m(0), W)
      for (const x of [-0.23, 0.23]) b.geo('frame', box(0.05, 3.9, 0.05), m(0.04).multiply(M4(x, 0, 0))); for (let j = 1; j < 5; j++) b.geo('frame', box(1.36, 0.05, 0.05), m(0.04).multiply(M4(0, j * 0.78, 0)))
    }
  }
  return { group: b.build(mats), wall: q }
}
