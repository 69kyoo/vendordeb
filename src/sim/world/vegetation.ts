import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { MIRROR_LAYER } from '../mirror'
import { Impostors, type Model } from './impostor'
import { Tree } from '@dgreenheck/ez-tree'
import { ccw, inPolygon, rng } from '../geo'
import { shared } from '../materials'
import type { GroundMask } from '../mask'
import { Horizon, NONE } from '../occlusion'
import type { CityData, P2, Quality } from '../types'

const WIND = `
#ifdef USE_INSTANCING
 vec3 wo=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
#else
 vec3 wo=position;
#endif
float ph=wo.x*.31+wo.z*.27;float amp=(WINDAMP)*uG;
transformed.x+=(sin(uT*1.1+ph+position.y*.12)*.6+sin(uT*2.9+position.x*1.3+ph)*.4)*amp;
transformed.z+=(cos(uT*.9+ph*1.7+position.y*.1)*.6+sin(uT*3.3+position.z*1.1)*.4)*amp;`
/** Leaf cards: wind sway, soft normals, light shining through the leaves. */
function leafMaterial(map: THREE.Texture, color: string, amp: string, translucency = 0.5) {
  const m = new THREE.MeshStandardMaterial({ map, color, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = shared.time; s.uniforms.uG = shared.gust
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uG;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${WIND.replace('WINDAMP', amp)}`)
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
{float bk=saturate(-dot(normal,directionalLights[0].direction));reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.95,1.,.35)*bk*${(translucency * 0.32).toFixed(3)};
// light that has already gone through or bounced off other leaves
reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*vec3(1.75,1.7,1.45)+directionalLights[0].color*diffuseColor.rgb*vec3(.05,.06,.02);}
#endif`)
  }
  m.customProgramCacheKey = () => `leaf${amp}${translucency}`
  return m
}
/** Crown outline of the clipped-looking limes in the tower photograph: widest low down, tapering to a rounded top. Radius over height, both as shares of the tree's height. */
const outline = (t: number) => 0.35 * Math.sqrt(Math.min(1, Math.max(0, (t - 0.1) / 0.16))) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.3) / 0.72), 1.7)), 0.62)
/** Bends a generated tree smoothly into that outline: height bins of the leaves give the present radius, everything is scaled by the ratio. */
function shapeCrown(leaves: THREE.BufferGeometry, branches: THREE.BufferGeometry, h: number) {
  const p = leaves.attributes.position, N = 16, bins: number[][] = Array.from({ length: N }, () => []); let low = Infinity
  for (let i = 0; i < p.count; i++) low = Math.min(low, p.getY(i))
  const lift = (y: number) => (y < low ? (y / Math.max(low, 0.01)) * 0.12 * h : (0.12 + (0.88 * (y - low)) / (h - low)) * h) // foliage starts lower on the trunk
  for (let i = 0; i < p.count; i++) bins[Math.min(N - 1, Math.max(0, Math.floor((lift(p.getY(i)) / h) * N)))].push(Math.hypot(p.getX(i), p.getZ(i)))
  const now = bins.map((b) => (b.length ? b.sort((a, c) => a - c)[Math.floor(b.length * 0.88)] : 0)), k = now.map((r, i) => (r > 0 ? Math.min(2.2, Math.max(0.35, (outline((i + 0.5) / N) * h) / r)) : 1))
  const at = (t: number) => { const u = Math.min(N - 1, Math.max(0, t * N - 0.5)), i = Math.floor(u); return k[i] + (k[Math.min(N - 1, i + 1)] - k[i]) * (u - i) }
  for (const g of [leaves, branches]) { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = lift(q.getY(i)), t = y / h, f = t < 0.12 ? 1 + (at(0.12) - 1) * Math.max(0, t / 0.12) ** 2 : at(t); q.setXYZ(i, q.getX(i) * f, y, q.getZ(i) * f) } q.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere() }
}
interface Lod { branch: THREE.InstancedMesh; leaves: THREE.InstancedMesh }
interface Item { /** Place in the horizon. */ spot: number; /** Far enough to be a picture; the solid tree then only casts its shadow. */ flat: boolean; m: THREE.Matrix4; x: number; z: number; h: number; c: THREE.Color }
/** `sets`: the trees that each level of detail shows from here. */
interface Species { lods: Lod[]; height: number; items: Item[]; sets: Item[][] }

export class Vegetation {
  readonly group = new THREE.Group(); readonly trunks: { x: number; y: number; r: number }[] = []
  private species: Species[] = []; private last = new THREE.Vector3(1e9, 0, 0); private grass?: THREE.InstancedMesh; private grassLast = new THREE.Vector2(1e9, 0)
  private leafMap!: THREE.Texture; private near: number; private mid: number
  constructor(private c: CityData, private mask: GroundMask, q: Quality, private horizon = new Horizon(NONE)) { this.near = q === 'high' ? 42 : q === 'medium' ? 26 : 12; this.mid = q === 'low' ? 60 : 130 }

  /** Without the temporal picture the browser's own edge smoothing takes care of the leaves. */
  quality(q: Quality) { this.near = q === 'high' ? 42 : q === 'medium' ? 26 : 12; this.mid = q === 'low' ? 60 : 110; this.card = q === 'high' ? 85 : q === 'medium' ? 65 : 45; this.last.set(1e9, 0, 0); for (const m of this.cards) if (m.alphaToCoverage !== (q === 'low')) { m.alphaToCoverage = q === 'low'; m.needsUpdate = true } }
  private cards: THREE.Material[] = []; private hedge: { mesh: THREE.Mesh; spot: number }[] = []; private models: Model[] = []; private flat?: Impostors; /** From here on trees are pictures. */ private card = 85;
  /** Generates one species at a time so the loading screen can keep updating. */
  *generate(q: Quality): Generator<void> {
    const defs = [
      { preset: 'Ash Medium', seed: 11, tint: '#a9bf7c', crown: 1 }, { preset: 'Aspen Medium', seed: 4, tint: '#adc079', crown: 1 }, { preset: 'Oak Medium', seed: 21, tint: '#d3dfae', crown: 1 },
    ]
    for (let k = 0; k < defs.length; k++) {
      const d = defs[k], trees = this.c.trees.filter((t) => t[2] === k), sp: Species = { lods: [], height: 1, items: [], sets: [] }
      for (let l = 0; l < 4; l++) {
        const t = new Tree(); t.loadPreset(d.preset); const o = t.options as any; o.seed = d.seed
        o.bark.type = k === 1 ? 'oak' : o.bark.type; o.leaves.type = ['ash', 'oak', 'oak'][k]; const f = [1, 0.42, 0.2, 0.075][l]
        o.leaves.count = Math.max(2, Math.round(Math.max(o.leaves.count, 14) * 1.3 * f)); o.leaves.size *= [1.4, 2.1, 3, 4.8][l] * (k < 2 ? 1.5 : 1)
        o.branch.radius[0] *= 0.55; o.branch.radius[1] *= 0.8
        if (l) for (const i of [0, 1, 2, 3]) { if (o.branch.sections[i]) o.branch.sections[i] = Math.max(2, Math.round(o.branch.sections[i] / (l + 1))); if (o.branch.segments[i]) o.branch.segments[i] = Math.max(3, Math.round(o.branch.segments[i] / (l + 0.6))) }
        t.generate()
        const bm = t.branchesMesh as THREE.Mesh, lm = t.leavesMesh as THREE.Mesh, src = lm.material as THREE.MeshPhongMaterial, bs = bm.material as THREE.MeshPhongMaterial
        lm.geometry.computeBoundingBox(); if (k < 2) shapeCrown(lm.geometry, bm.geometry, lm.geometry.boundingBox!.max.y); const bb = lm.geometry.boundingBox!; if (l === 0) { sp.height = bb.max.y; if (k === 0) this.leafMap = src.map! }
        if (l === 3) { const i = bm.geometry.index!; bm.geometry.setIndex([...i.array].slice(0, Math.ceil(i.count / 12) * 3)) } // trunk and thick limbs come first
        // spherical normals give the crown a soft, volumetric shading
        const p = lm.geometry.attributes.position, n = lm.geometry.attributes.normal, cy = (bb.min.y + bb.max.y) * 0.45, v = new THREE.Vector3(), w = new THREE.Vector3()
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.y -= cy; v.normalize(); w.fromBufferAttribute(n, i); v.multiplyScalar(0.75).addScaledVector(w, 0.35).normalize(); n.setXYZ(i, v.x, v.y, v.z) }
        // little light reaches the middle and the underside of a crown
        const deep = new Float32Array(p.count * 3), R = Math.max(bb.max.x, bb.max.z, 0.01); for (let i = 0; i < p.count; i++) { const y = (p.getY(i) - bb.min.y) / (bb.max.y - bb.min.y || 1), q = Math.min(1, Math.hypot(p.getX(i), p.getZ(i)) / (R * 0.75)), v = 0.62 + 0.38 * Math.min(1, Math.max(q * q, y ** 3) * (0.72 + 0.4 * y)); deep.fill(v, i * 3, i * 3 + 3) } lm.geometry.setAttribute('color', new THREE.BufferAttribute(deep, 3))
        const leaf = leafMaterial(src.map!, d.tint, '.012*position.y'); leaf.vertexColors = true; this.cards.push(leaf); if (l === 0) this.models.push({ leaves: lm.geometry, bark: bm.geometry, leafMap: src.map!, barkMap: bs.map!, tint: d.tint, barkTint: '#b3a899' }); const bark = new THREE.MeshStandardMaterial({ map: bs.map, normalMap: bs.normalMap, color: '#b3a899', roughness: 0.95 })
        const cap = Math.max(1, trees.length), branch = new THREE.InstancedMesh(bm.geometry, bark, cap), leaves = new THREE.InstancedMesh(lm.geometry, leaf, cap)
        for (const m of [branch, leaves]) { m.frustumCulled = false; m.layers.enable(MIRROR_LAYER); m.castShadow = m.receiveShadow = true; m.count = 0; this.group.add(m); const seen = { n: 0 }; m.userData.seen = seen; m.onBeforeShadow = () => { m.count = m.userData.all }; m.onAfterShadow = () => { m.count = seen.n } }
        leaves.receiveShadow = l < 2; sp.lods.push({ branch, leaves }); yield
      }
      for (const [x, y, , h] of trees) {
        const r = rng(Math.round(x * 91 + y * 57)), s = (h / sp.height), wd = s * d.crown * (0.92 + r() * 0.2)
        sp.items.push({ x, z: -y, h, flat: false, spot: this.horizon.add(x - h * 0.45, y - h * 0.45, x + h * 0.45, y + h * 0.45, h * 1.05), m: new THREE.Matrix4().compose(new THREE.Vector3(x, -0.03, -y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28), new THREE.Vector3(wd, s, wd)), c: new THREE.Color().setHSL(0.21 + r() * 0.05, 0.25 + r() * 0.2, 0.74 + r() * 0.16) })
        this.trunks.push({ x, y, r: 0.28 })
      }
      this.species.push(sp)
    }
    this.hedges(); this.initGrass(q); yield
  }
  /** Photographs the trees for the distance as soon as their textures are there. Without them the trees stay solid everywhere. */
  async flatten(r: THREE.WebGLRenderer) {
    const maps = this.models.flatMap((m) => [m.leafMap, m.barkMap]), until = performance.now() + 15000; while (maps.some((t) => !(t.image as HTMLImageElement | undefined)?.width)) { if (performance.now() > until) { console.warn('A fák képei nem töltődtek be.'); return } await new Promise((f) => setTimeout(f, 30)) }
    this.flat = new Impostors(r, this.models, this.c.trees.length); this.cards.push(this.flat.material); this.group.add(this.flat.mesh); this.last.set(1e9, 0, 0)
  }
  dispose() { this.flat?.dispose() }
  /** Clipped hedges around the beds seen in the tower photograph, plus OSM hedges. */
  private hedges() {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], r = rng(5), up = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Color()
    const card = (x: number, y: number, z: number, nx: number, ny: number, nz: number, s: number, k: THREE.Color) => {
      up.set(nx + (r() - 0.5) * 1.1, ny + (r() - 0.5) * 1.1, nz + (r() - 0.5) * 1.1).normalize(); a.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(up).normalize().multiplyScalar(s); b.crossVectors(up, a)
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(x + a.x * q[i][0] + b.x * q[i][1], y + a.y * q[i][0] + b.y * q[i][1], z + a.z * q[i][0] + b.z * q[i][1]); nor.push(nx * 0.7, ny * 0.7 + 0.35, nz * 0.7); uv.push((q[i][0] + 1) / 2, (q[i][1] + 1) / 2); col.push(k.r, k.g, k.b) }
    }
    const boxes: THREE.BufferGeometry[] = [], core = new THREE.MeshStandardMaterial({ color: '#2f4419', roughness: 1 })
    const run = (p: P2, q: P2, w: number, h: number) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.3) return
      const dx = (q[0] - p[0]) / L, dy = (q[1] - p[1]) / L, m = new THREE.BoxGeometry(L + w * 0.7, h - 0.1, w - 0.16); boxes.push(m.rotateY(Math.atan2(dy, dx)).translate((p[0] + q[0]) / 2, (h - 0.1) / 2, -(p[1] + q[1]) / 2))
      const n = Math.round(L * (2 * h + w) * 105)
      for (let i = 0; i < n; i++) { const t = (r() * (L + w) - w / 2), s = r() * (2 * h + w); let o: number, y: number, nn: number, ny = 0; if (s < h) { o = -w / 2; y = s; nn = -1 } else if (s < 2 * h) { o = w / 2; y = s - h; nn = 1 } else { o = (r() - 0.5) * w; y = h; nn = 0; ny = 1 }
        c.setHSL(0.24 + r() * 0.05, 0.42, (0.4 + r() * 0.2) * (0.55 + 0.45 * (y / h))); card(p[0] + dx * t - dy * o, y, -(p[1] + dy * t + dx * o), -dy * nn, ny, -dx * nn, 0.1 + r() * 0.05, c) }
    }
    const inset = (poly: P2[], d: number) => { const p = ccw(poly), cx = p.reduce((s, v) => s + v[0], 0) / p.length, cy = p.reduce((s, v) => s + v[1], 0) / p.length; return p.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy); return [x + ((cx - x) / l) * d, y + ((cy - y) / l) * d] as P2 }) }
    for (const poly of this.c.beds) {
      const p = inset(poly, 0.45); p.forEach((v, i) => run(v, p[(i + 1) % p.length], 0.62, 0.78))
      const inn = inset(poly, 0.8), xs = inn.map((v) => v[0]), ys = inn.map((v) => v[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), flowers = ['#c43a3a', '#f2efe9', '#e8b23a', '#d8628a']
      for (let i = 0; i < (x1 - x0) * (y1 - y0) * 60; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0); if (!inPolygon(x, y, inn)) continue; const f = r() < 0.16; if (f) c.set(flowers[Math.floor(vh(x, y) * 4)]); else c.setHSL(0.25, 0.45, 0.42 + r() * 0.2); card(x, 0.12 + r() * (f ? 0.32 : 0.2), -y, 0, 1, 0, f ? 0.05 : 0.09, c) }
    }
    // flower beds without a hedge: white tulips edged with yellow by the statue (outline from OSM), a low mixed bed by the south-east pool (place read off a photograph)
    const bp: number[] = [], bn: number[] = [], bc: number[] = [], tri = (v: number[][], ny: number) => { for (const q of v) { bp.push(...q); bn.push(0, ny, 0); bc.push(c.r, c.g, c.b) } }
    const sow = (poly: P2[], per: number, kind: 'tulip' | 'mixed') => {
      const p = ccw(poly), inn = inset(p, 0.25), core = inset(p, 1.1), xs = p.map((v) => v[0]), ys = p.map((v) => v[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0
      for (let i = 0; i < W * H * per; i++) {
        const x = x0 + r() * W, y = y0 + r() * H, z = -y; if (!inPolygon(x, y, inn)) continue; const edge = !inPolygon(x, y, core), tall = kind === 'tulip' ? (edge ? 0.24 : 0.34) + r() * 0.08 : 0.14 + r() * 0.24
        for (let k = 0; k < 4; k++) { const a = r() * 6.283, l = tall * (0.65 + r() * 0.35), d = 0.05 + r() * 0.07, w = kind === 'tulip' ? 0.018 : 0.03; c.setHSL(0.27 + r() * 0.05, 0.4, 0.16 + r() * 0.12); tri([[x - Math.sin(a) * w, 0, z + Math.cos(a) * w], [x + Math.sin(a) * w, 0, z - Math.cos(a) * w], [x + Math.cos(a) * d, l, z + Math.sin(a) * d]], 1) }
        if (kind === 'tulip' && r() < 0.12) continue
        c.set(kind === 'tulip' ? (edge ? '#f0bf22' : r() < 0.95 ? '#f6f3ea' : '#eec6cf') : ['#d8b13a', '#b8433a', '#a8643c', '#e4d27a'][Math.floor(vh(Math.floor(x * 1.3), Math.floor(y * 1.3)) * 4)]).multiplyScalar(0.8 + r() * 0.2)
        const R = kind === 'tulip' ? 0.028 : 0.04, up = kind === 'tulip' ? 0.065 : 0.03, t = r() * 6 // a small cup of four petals
        for (let k = 0; k < 4; k++) { const a = t + k * 1.571, b = a + 1.571; tri([[x, tall, z], [x + Math.cos(a) * R, tall + up, z + Math.sin(a) * R], [x + Math.cos(b) * R, tall + up, z + Math.sin(b) * R]], 0.9) }
      }
    }
    for (const q of this.c.regions.bed ?? []) if (Math.hypot(q[0][0][0] + 39.9, q[0][0][1] - 23.2) < 2) sow(q[0], 46, 'tulip')
    sow([[36.2, -118.6], [41.2, -120.2], [38.4, -125.6]], 70, 'mixed')
    const bloom = new THREE.BufferGeometry(); bloom.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bloom.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); bloom.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3))
    const flowers = new THREE.Mesh(bloom, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 })); flowers.receiveShadow = true; this.group.add(flowers)
    // hanging baskets on the big lamps and the planters: trailing foliage with blossoms
    const bunch = (x: number, y: number, z: number, R: number, n: number, sag: number) => { for (let i = 0; i < n; i++) { const t = r() * 6.283, v = r() * 1.5 - 0.5, q = Math.sqrt(Math.max(0, 1 - v * v)), k = R * (0.8 + r() * 0.35), f = r() < 0.3; if (f) c.set(r() < 0.75 ? '#d23a55' : '#f3e9ea'); else c.setHSL(0.24 + r() * 0.05, 0.42, 0.42 + r() * 0.2 + v * 0.1); card(x + Math.cos(t) * q * k, y + (v < 0 ? v * R * sag : v * R * 0.75), z + Math.sin(t) * q * k, Math.cos(t) * q, Math.max(v, 0), Math.sin(t) * q, f ? 0.045 : 0.075 + r() * 0.03, c) } }
    for (const [x, y, a = 0] of this.c.furniture.lampC) for (let k = 0; k < 6; k++) { const t = a + (k * Math.PI) / 3; bunch(x + Math.cos(t) * 0.74, 3.74, -y - Math.sin(t) * 0.74, 0.27, 110, 1.3) }
    for (const [x, y] of this.c.furniture.planter) bunch(x, 0.72, -y, 0.56, 420, 0.5)
    for (const h of this.c.hedges) for (let i = 0; i + 1 < h.length; i++) run(h[i], h[i + 1], 0.7, 1.1)
    // a mesh per 40 m, so that hedges behind the viewer cost nothing
    const cells = new Map<string, number[]>(); for (let i = 0; i < pos.length / 3; i += 6) { const k = `${Math.floor(pos[i * 3] / 40)},${Math.floor(pos[i * 3 + 2] / 40)}`; let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(i) }
    const m = leafMaterial(this.leafMap, '#ffffff', '.004'); m.vertexColors = true; m.alphaTest = 0.35; this.cards.push(m); const inner = new THREE.Mesh(mergeGeometries(boxes)!, core); inner.castShadow = inner.receiveShadow = true; this.group.add(inner)
    for (const l of cells.values()) {
      const g = new THREE.BufferGeometry(); for (const [name, src, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]] as [string, number[], number][]) { const a = new Float32Array(l.length * 6 * size); l.forEach((i, k) => { for (let j = 0; j < 6 * size; j++) a[k * 6 * size + j] = src[i * size + j] }); g.setAttribute(name, new THREE.BufferAttribute(a, size)) }
      const o = new THREE.Mesh(g, m), { min, max } = (g.computeBoundingBox(), g.boundingBox!); o.receiveShadow = true; this.group.add(o); this.hedge.push({ mesh: o, spot: this.horizon.add(min.x, -max.z, max.x, -min.z, max.y) })
    }
  }
  /** Grass blades exist only around the player and are re-scattered while walking. */
  private initGrass(q: Quality) {
    const n = q === 'high' ? 26000 : q === 'medium' ? 12000 : 0; if (!n) return
    const p: number[] = [], nn: number[] = [], cc: number[] = [], r = rng(9)
    for (let i = 0; i < 11; i++) { const a = r() * 6.28, x = (r() - 0.5) * 0.17, z = (r() - 0.5) * 0.17, h = 0.04 + r() * 0.045, w = 0.0042, lx = (r() - 0.5) * 0.06, lz = (r() - 0.5) * 0.06, c = Math.cos(a) * w, s = Math.sin(a) * w; p.push(x - c, 0, z - s, x + c, 0, z + s, x + lx, h, z + lz); nn.push(0, 1, 0, 0, 1, 0, 0, 1, 0); cc.push(0.62, 0.66, 0.55, 0.62, 0.66, 0.55, 1, 1, 0.9) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3))
    this.grass = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#a3b95c', vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), n); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.grass.count = 0; this.group.add(this.grass)
  }
  private scatterGrass(px: number, pz: number) {
    const g = this.grass!, R = 13, N = g.instanceMatrix.count, step = Math.sqrt((Math.PI * R * R) / N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), t = new THREE.Vector3(); let k = 0
    const i0 = Math.floor((px - R) / step), i1 = Math.ceil((px + R) / step), j0 = Math.floor((pz - R) / step), j1 = Math.ceil((pz + R) / step)
    for (let i = i0; i < i1 && k < N; i++) for (let j = j0; j < j1 && k < N; j++) {
      const h = vh(i * 1.37, j * 2.11), x = (i + h) * step, z = (j + vh(j * 0.71, i * 3.3)) * step, d = Math.hypot(x - px, z - pz); if (d > R || this.mask.at(x, -z) !== 'grass' || this.mask.at(x + 0.7, -z) !== 'grass' || this.mask.at(x - 0.7, -z) !== 'grass' || this.mask.at(x, 0.7 - z) !== 'grass' || this.mask.at(x, -0.7 - z) !== 'grass') continue
      const f = (0.75 + h * 0.7) * Math.min(1, (R - d) / 5); m.compose(t.set(x, 0, z), q.setFromAxisAngle(Y, h * 40), s.set(1.25, f, 1.25)); g.setMatrixAt(k++, m)
    }
    g.count = k; g.instanceMatrix.needsUpdate = true
  }
  /** Re-sorts trees into detail levels when the player has moved far enough. Returns true when shadows must be redrawn. */
  update(p: THREE.Vector3) {
    if (this.grass && Math.hypot(p.x - this.grassLast.x, p.z - this.grassLast.y) > 2.2) { this.grassLast.set(p.x, p.z); this.scatterGrass(p.x, p.z) }
    if (p.distanceToSquared(this.last) < 36) return false
    this.last.copy(p)
    for (const s of this.species) {
      s.sets = [[], [], [], []]
      for (const t of s.items) { const d = Math.hypot(t.x - p.x, t.z - p.z); t.flat = !!this.flat && d > Math.max(this.card, (p.y - t.h) * 2.4); /* a picture taken from the side is no use from above */ s.sets[d < this.near ? 0 : d < this.mid ? 1 : d < this.mid * 1.5 ? 2 : 3].push(t) }
    }
    this.fresh = true; return true
  }
  private frustum = new THREE.Frustum(); private beside = new THREE.Frustum(); private view = new THREE.Matrix4(); private seenFrom = new THREE.Matrix4(); private ball = new THREE.Sphere(); private fresh = true
  /** What hides the trees has changed. */ refresh() { this.fresh = true }
  /** Puts the trees in view first in every buffer. The camera draws only those, the shadow draws all. */
  cull(c: THREE.Camera, other?: THREE.Camera) {
    c.updateMatrixWorld(); this.view.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); if (!this.fresh && this.view.equals(this.seenFrom)) return
    this.fresh = false; this.seenFrom.copy(this.view); this.frustum.setFromProjectionMatrix(this.view); if (other) this.beside.setFromProjectionMatrix(this.view.multiplyMatrices(other.projectionMatrix, other.matrixWorldInverse))
    const H = this.horizon; for (const g of this.hedge) g.mesh.visible = !H.hid[g.spot]
    this.flat?.begin()
    this.species.forEach((s, kind) => s.lods.forEach((L, l) => {
      const all = s.sets[l] ?? []; let a = 0, b = all.length
      for (const t of all) { this.ball.center.set(t.x, t.h / 2, t.z); this.ball.radius = t.h * 0.75; const seen = (!H.hid[t.spot] && this.frustum.intersectsSphere(this.ball)) || (other && !H.hidLow[t.spot] && this.beside.intersectsSphere(this.ball)), k = seen && !t.flat ? a++ : --b; if (seen && t.flat) this.flat!.add(kind, t.m, t.c); L.branch.setMatrixAt(k, t.m); L.leaves.setMatrixAt(k, t.m); L.leaves.setColorAt(k, t.c) }
      for (const m of [L.branch, L.leaves]) { m.count = m.userData.seen.n = a; m.userData.all = all.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }
    })); this.flat?.end()
  }
}
const vh = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
