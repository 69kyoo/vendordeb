import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { P2, Quality } from '../types'
import { MIRROR_LAYER } from '../mirror'
type Span = [number, number]
interface Part { f: string; c: number; h?: number; n: number; i: number; o: number[]; s: number[]; p: Span; m: Span; x: Span; u?: Span; /** Far version: number of indices, and where they are. */ j?: number; y?: Span }
interface Head { palette: number[][]; chunks: Part[]; protos: { name: string; mats: number[][]; parts: Part[] }[]; solids: { n: string; top: number; p: P2[] }[] }
/** Distance up to which pieces of each size class are drawn. A piece disappears when it would cover only a few pixels. */
export const REACH = [Infinity, 260, 115, 48]
export const DETAIL: Record<Quality, number> = { low: 0.4, medium: 0.75, high: 1 }
export interface MapFile { head: Head; body: Uint8Array }
/** Unpacks public/data/map.vdm, written by tools/pack_map.mjs from the Blender scene. */
export async function openMap(buf: ArrayBuffer): Promise<MapFile> {
  const b = new Uint8Array(buf), raw = b[0] === 0x1f && b[1] === 0x8b ? new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : b
  if (String.fromCharCode(...raw.subarray(0, 4)) !== 'VDM1') throw new Error('A pályafájl sérült.')
  const n = new DataView(raw.buffer).getUint32(4, true); return { head: JSON.parse(new TextDecoder().decode(raw.subarray(8, 8 + n))), body: raw.subarray(8 + n) }
}
/** One row per colour: three colours with roughness, metalness and pattern in their alpha, then the pattern's sizes. */
export function paletteTexture(rows: number[][]) { const t = new THREE.DataTexture(new Float32Array(rows.flat()), 4, rows.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t }
function geometry(p: Part, body: Uint8Array) {
  const V = new Uint8Array(p.n * 8), N = new Uint8Array(p.n * 4), X = new Uint8Array(p.i * 4), at = (s: Span) => body.subarray(s[0], s[0] + s[1])
  MeshoptDecoder.decodeVertexBuffer(V, p.n, 8, at(p.p)); MeshoptDecoder.decodeVertexBuffer(N, p.n, 4, at(p.m)); MeshoptDecoder.decodeIndexBuffer(X, p.i, 4, at(p.x))
  const g = new THREE.BufferGeometry(), v = new THREE.InterleavedBuffer(new Uint16Array(V.buffer), 4), x = new Uint32Array(X.buffer)
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(v, 3, 0, true)); g.setAttribute('pal', new THREE.InterleavedBufferAttribute(v, 1, 3, false)); const nb = new THREE.InterleavedBuffer(new Int8Array(N.buffer), 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true)); g.setAttribute('shade', new THREE.InterleavedBufferAttribute(nb, 1, 3, true))
  if (p.u) { const U = new Uint8Array(p.n * 8); MeshoptDecoder.decodeVertexBuffer(U, p.n, 8, at(p.u)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U.buffer), 2)) }
  g.setIndex(p.n < 65536 ? new THREE.BufferAttribute(new Uint16Array(x), 1) : new THREE.BufferAttribute(x, 1))
  g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1, 1, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.5, 0.5), Math.sqrt(3) / 2); return g
}
/** The same corners joined by fewer triangles. */
function distant(g: THREE.BufferGeometry, p: Part, body: Uint8Array) {
  if (p.j === undefined) return undefined
  const X = new Uint8Array(p.j * 4), f = new THREE.BufferGeometry(); if (p.y) MeshoptDecoder.decodeIndexBuffer(X, p.j, 4, body.subarray(p.y[0], p.y[0] + p.y[1]))
  for (const k of Object.keys(g.attributes)) f.setAttribute(k, g.attributes[k]); const x = new Uint32Array(X.buffer); f.setIndex(p.n < 65536 ? new THREE.BufferAttribute(new Uint16Array(x), 1) : new THREE.BufferAttribute(x, 1)); f.boundingBox = g.boundingBox; f.boundingSphere = g.boundingSphere; return f
}
/** From here on the far version is drawn. */
const FAR = 70
interface Repeated { mesh: THREE.InstancedMesh; at: { m: THREE.Matrix4; x: number; z: number }[]; reach: number }
/** The square as modelled in Blender: static chunks per map cell plus repeated street furniture. */
export class TownMap {
  readonly group = new THREE.Group(); readonly houses = new THREE.Group(); private chunks: { mesh: THREE.Mesh; box: THREE.Box3; reach: number; near: THREE.BufferGeometry; far?: THREE.BufferGeometry; distant: boolean; casts: boolean }[] = []; private repeated: Repeated[] = []; private last = new THREE.Vector3(1e9, 0, 0); private k = 1
  constructor(private file: MapFile, private mats: Record<string, THREE.Material>) { this.group.add(this.houses) }
  get solids() { return this.file.head.solids }
  private mat(f: string) { const m = this.mats[f]; if (!m) throw new Error(`Hiányzó anyag: ${f}`); return m }
  private setup(o: THREE.Mesh, p: Part) { const thin = ['glass', 'pglass', 'water', 'waterG', 'foam'].includes(p.f); o.castShadow = !thin && p.c < 3; o.receiveShadow = p.f !== 'foam'; o.matrixAutoUpdate = false; /* what the wet ground mirrors: large pieces that rise above it */ if (p.c < 2 && p.o[1] + p.s[1] > 0.6) o.layers.enable(MIRROR_LAYER) }
  /** Yields the finished share so the loading screen can keep moving. */
  *build(): Generator<number> {
    const { head, body } = this.file, q = new THREE.Quaternion(); let n = 0
    for (const p of head.chunks) {
      const o = new THREE.Mesh(geometry(p, body), this.mat(p.f)), lo = new THREE.Vector3(...p.o), s = new THREE.Vector3(...p.s); o.matrix.compose(lo, q, s); this.setup(o, p); (p.h ? this.houses : this.group).add(o)
      this.chunks.push({ mesh: o, box: new THREE.Box3(lo, lo.clone().add(s)), reach: REACH[p.c], near: o.geometry, far: distant(o.geometry, p, body), distant: false, casts: o.castShadow }); if (++n % 60 === 0) yield n / head.chunks.length
    }
    for (const r of head.protos) for (const p of r.parts) {
      const o = new THREE.InstancedMesh(geometry(p, body), this.mat(p.f), r.mats.length), fit = new THREE.Matrix4().compose(new THREE.Vector3(...p.o), q, new THREE.Vector3(...p.s)); o.frustumCulled = false; this.setup(o, p); o.count = 0; this.group.add(o)
      this.repeated.push({ mesh: o, reach: REACH[p.c], at: r.mats.map((m) => { const w = new THREE.Matrix4().fromArray(m); return { x: m[12], z: m[14], m: w.multiply(fit) } }) })
    }
    this.file.body = new Uint8Array(); yield 1
  }
  /** Shadows are cast by the far version of everything: its edges are off by less than a texel of the shadow. */
  plain(on: boolean) { for (const c of this.chunks) if (c.far && c.mesh.visible) c.mesh.geometry = on || c.distant ? c.far : c.near }
  quality(q: Quality) { this.k = DETAIL[q]; this.last.set(1e9, 0, 0) }
  /** Trainer: everything at any distance. */ full = false
  refresh() { this.last.set(1e9, 0, 0) }
  /** Shows small pieces only near the viewer. */
  update(p: THREE.Vector3) {
    if (p.distanceToSquared(this.last) < 16) return
    this.last.copy(p); for (const c of this.chunks) { const d = c.box.distanceToPoint(p); c.mesh.visible = this.full || d < c.reach * this.k; c.distant = !!c.far && !this.full && d > FAR * this.k; c.mesh.geometry = c.distant ? c.far! : c.near; c.mesh.castShadow = c.casts && (c.reach >= 260 || d < 30); if (c.mesh.geometry.index!.count === 0) c.mesh.visible = false }
    for (const r of this.repeated) { let n = 0; const d = this.full ? Infinity : Math.min(r.reach, 420) * this.k; for (const a of r.at) if (Math.hypot(a.x - p.x, a.z - p.z) < d) r.mesh.setMatrixAt(n++, a.m); r.mesh.count = n; r.mesh.visible = n > 0; r.mesh.instanceMatrix.needsUpdate = true }
  }
}
