import * as THREE from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { P2, Quality } from '../types'
import { MIRROR_LAYER } from '../mirror'
import { Horizon, NONE } from '../occlusion'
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
/** Bare numbers of one part, before it is joined with the others of its material. */
interface Raw { v: Uint16Array; n: Int8Array; x: Uint32Array; far?: Uint32Array; u?: Float32Array; box: THREE.Box3 }
function unpack(p: Part, body: Uint8Array): Raw {
  const V = new Uint8Array(p.n * 8), N = new Uint8Array(p.n * 4), X = new Uint8Array(p.i * 4), at = (s: Span) => body.subarray(s[0], s[0] + s[1])
  MeshoptDecoder.decodeVertexBuffer(V, p.n, 8, at(p.p)); MeshoptDecoder.decodeVertexBuffer(N, p.n, 4, at(p.m)); MeshoptDecoder.decodeIndexBuffer(X, p.i, 4, at(p.x))
  const v = new Uint16Array(V.buffer), lo = [65535, 65535, 65535], hi = [0, 0, 0]; for (let i = 0; i < v.length; i += 4) for (let k = 0; k < 3; k++) { const q = v[i + k]; if (q < lo[k]) lo[k] = q; if (q > hi[k]) hi[k] = q }
  const f = (l: number[]) => new THREE.Vector3(...(l.map((q, k) => p.o[k] + (q / 65535) * p.s[k]) as [number, number, number])), out: Raw = { v, n: new Int8Array(N.buffer), x: new Uint32Array(X.buffer), box: new THREE.Box3(f(lo), f(hi)) }
  if (p.u) { const U = new Uint8Array(p.n * 8); MeshoptDecoder.decodeVertexBuffer(U, p.n, 8, at(p.u)); out.u = new Float32Array(U.buffer) }
  // the far version joins the same corners by fewer triangles
  if (p.j !== undefined) { const F = new Uint8Array(p.j * 4); if (p.y) MeshoptDecoder.decodeIndexBuffer(F, p.j, 4, at(p.y)); out.far = new Uint32Array(F.buffer) }
  return out
}
/** Gives every window a number of its own in place of the colour it does not need, so that each can be lit or dark at night. Panes less than 35 cm apart are one window. */
export function numberWindows(v: Uint16Array, x: Uint32Array, size: number[], seed: number) {
  const n = v.length / 4, up = Int32Array.from({ length: n }, (_, i) => i), root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }; for (let i = 0; i < x.length; i += 3) { up[root(x[i + 1])] = root(x[i]); up[root(x[i + 2])] = root(x[i]) }
  const by = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const r = root(i), q = [0, 1, 2].map((k) => (v[i * 4 + k] / 65535) * size[k]); let b = by.get(r); if (!b) by.set(r, (b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9])); for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], q[k]); b[k + 3] = Math.max(b[k + 3], q[k]) } }
  const l = [...by].sort((a, b) => a[1][0] - b[1][0]); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j][1][0] < l[i][1][3] + 0.35; j++) if ([1, 2].every((k) => l[j][1][k] < l[i][1][k + 3] + 0.35 && l[i][1][k] < l[j][1][k + 3] + 0.35)) up[root(l[j][0])] = root(l[i][0])
  for (let i = 0; i < n; i++) v[i * 4 + 3] = (Math.imul(root(i) + 1, 40503) + Math.imul(seed + 1, 30011)) & 0xffff
}
/** From here on the far version is drawn. */
const FAR = 70
/** What one pass draws of a batch. */
class List {
  readonly starts: Int32Array; readonly counts: Int32Array; n = 0; readonly tex: THREE.DataTexture; private ids: Uint32Array
  constructor(max: number) { const s = Math.max(1, Math.ceil(Math.sqrt(max))); this.starts = new Int32Array(max); this.counts = new Int32Array(max); this.ids = new Uint32Array(s * s); this.tex = new THREE.DataTexture(this.ids, s, s, THREE.RedIntegerFormat, THREE.UnsignedIntType); this.tex.needsUpdate = true }
  add(id: number, start: number, count: number) { const n = this.n++; this.starts[n] = start * 4; this.counts[n] = count; if (this.ids[n] !== id) { this.ids[n] = id; this.dirty = true } }
  private dirty = false; done() { if (this.dirty) { this.dirty = false; this.tex.needsUpdate = true } }
}
/** The parts of three.js' batch that are filled in here instead of by its own, slower and simpler culling. */
interface Inside { _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number; _indirectTexture: THREE.DataTexture; _matricesTexture: THREE.DataTexture }
/** Everything of one material in one draw call. The town decides what each pass sees. */
export class Batch extends THREE.BatchedMesh {
  readonly view: List; readonly low: List; readonly shade: List; mirror?: THREE.Camera
  constructor(raws: Raw[], places: THREE.Matrix4[], material: THREE.Material) {
    super(places.length, 1, 1, material); this.geometry.dispose(); const verts = raws.reduce((s, r) => s + r.v.length / 4, 0), v = new Uint16Array(verts * 4), n = new Int8Array(verts * 4), x = new Uint32Array(raws.reduce((s, r) => s + r.x.length + (r.far?.length ?? 0), 0)), u = raws[0].u && new Float32Array(verts * 2); let at = 0, ix = 0
    this.spans = raws.map((r) => { v.set(r.v, at * 4); n.set(r.n, at * 4); if (u && r.u) u.set(r.u, at * 2); const put = (l: Uint32Array) => { const s = ix; for (let i = 0; i < l.length; i++) x[ix++] = l[i] + at; return [s, l.length] as Span }, near = put(r.x), far = r.far ? put(r.far) : near; at += r.v.length / 4; return { near, far } })
    const g = new THREE.BufferGeometry(), vb = new THREE.InterleavedBuffer(v, 4), nb = new THREE.InterleavedBuffer(n, 4); g.setAttribute('position', new THREE.InterleavedBufferAttribute(vb, 3, 0, true)); g.setAttribute('pal', new THREE.InterleavedBufferAttribute(vb, 1, 3, false)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true)); g.setAttribute('shade', new THREE.InterleavedBufferAttribute(nb, 1, 3, true)); if (u) g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(new THREE.BufferAttribute(x, 1))
    g.boundingBox = this.boundingBox = new THREE.Box3(new THREE.Vector3(-1e4, -10, -1e4), new THREE.Vector3(1e4, 100, 1e4)); g.boundingSphere = this.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); this.geometry = g; this.frustumCulled = this.matrixAutoUpdate = false
    const M = (this as unknown as Inside)._matricesTexture; places.forEach((m, i) => m.toArray(M.image.data as unknown as number[], i * 16)); M.needsUpdate = true; this.view = new List(places.length); this.low = new List(places.length); this.shade = new List(places.length); this.use(this.view)
  }
  readonly spans: { near: Span; far: Span }[]
  private use(l: List) { const o = this as unknown as Inside; o._multiDrawStarts = l.starts; o._multiDrawCounts = l.counts; o._multiDrawCount = l.n; o._indirectTexture = l.tex }
  override onBeforeRender = (_r: THREE.WebGLRenderer, _s: THREE.Scene, c: THREE.Camera) => this.use(c === this.mirror ? this.low : this.view)
  override onBeforeShadow = () => this.use(this.shade)
}
/** A lamp on the map: its middle, height and strength, and every shining globe in three.js' axes. `down`: it has a shade and throws a cone. */
export interface Lamp { x: number; y: number; h: number; power: number; down: boolean; heads: [number, number, number][] }
/** Middles of the parts that glow, a globe at a time. */
function globes(raw: Raw, p: Part, palette: number[][]) {
  const l: { x: number; y: number; z: number; n: number }[] = []; for (let i = 0; i < raw.v.length; i += 4) { if (palette[raw.v[i + 3]]?.[15] !== 2) continue; const [x, y, z] = [0, 1, 2].map((k) => p.o[k] + (raw.v[i + k] / 65535) * p.s[k]), c = l.find((q) => Math.hypot(q.x / q.n - x, q.y / q.n - y, q.z / q.n - z) < 0.42); if (c) { c.x += x; c.y += y; c.z += z; c.n++ } else l.push({ x, y, z, n: 1 }) }
  return l.map((q) => new THREE.Vector3(q.x / q.n, q.y / q.n, q.z / q.n))
}
interface Piece { batch: Batch; id: number; near: Span; far: Span; box: THREE.Box3; spot: number; reach: number; /** Street furniture is measured from its middle. */ single: boolean; mirror: boolean; casts: boolean; shown: boolean; distant: boolean; dark: boolean }
/** The square as modelled in Blender: static chunks per map cell plus repeated street furniture, joined by material. */
export class TownMap {
  readonly group = new THREE.Group(); readonly houses = new THREE.Group(); readonly pieces: Piece[] = []; readonly batches: Batch[] = []; readonly lamps: Lamp[] = []; private last = new THREE.Vector3(1e9, 0, 0); private k = 1; private bySpot: Piece[][] = []
  constructor(private file: MapFile, private mats: Record<string, THREE.Material>, private horizon = new Horizon(NONE)) { this.group.add(this.houses) }
  get solids() { return this.file.head.solids }
  private mat(f: string) { const m = this.mats[f]; if (!m) throw new Error(`Hiányzó anyag: ${f}`); return m }
  /** Yields the finished share so the loading screen can keep moving. */
  *build(): Generator<number> {
    const { head, body } = this.file, q = new THREE.Quaternion(), fit = (p: Part) => new THREE.Matrix4().compose(new THREE.Vector3(...p.o), q, new THREE.Vector3(...p.s)), sets = new Map<string, { p: Part; raw: Raw; at: { m: THREE.Matrix4; box: THREE.Box3; single: boolean; lamp?: boolean }[] }[]>(); let n = 0
    const put = (p: Part, raw: Raw, at: { m: THREE.Matrix4; box: THREE.Box3; single: boolean; lamp?: boolean }[]) => { const key = `${p.f}|${p.h ? 1 : 0}`, l = sets.get(key); if (l) l.push({ p, raw, at }); else sets.set(key, [{ p, raw, at }]) }
    for (const p of head.chunks) { const raw = unpack(p, body); if (p.f === 'glass') numberWindows(raw.v, raw.x, p.s, n); put(p, raw, [{ m: fit(p), box: raw.box, single: false }]); if (++n % 60 === 0) yield (0.8 * n) / head.chunks.length }
    for (const r of head.protos) { const lamp = /lámpa|Kandeláber/.test(r.name) && !/Jelző/.test(r.name), heads: THREE.Vector3[] = []; for (const p of r.parts) { const raw = unpack(p, body), f = fit(p); if (lamp && p.f === 'uber') heads.push(...globes(raw, p, head.palette)); put(p, raw, r.mats.map((m) => { const w = new THREE.Matrix4().fromArray(m); return { box: raw.box.clone().applyMatrix4(w), m: w.multiply(f), single: true, lamp } })) }
      if (heads.length) for (const m of r.mats) { const w = new THREE.Matrix4().fromArray(m), l = heads.map((h) => h.clone().applyMatrix4(w)), c = l.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(l.length); this.lamps.push({ x: c.x, y: -c.z, h: Math.max(2.5, c.y), power: l.length > 2 ? 1.25 : 1, down: l.length <= 2, heads: l.map((v) => v.toArray()) }) } }
    this.file.body = new Uint8Array(); let done = 0
    for (const [key, l] of sets) {
      const [f, house] = key.split('|'), thin = ['glass', 'pglass', 'water', 'waterG', 'foam'].includes(f), b = new Batch(l.map((o) => o.raw), l.flatMap((o) => o.at.map((a) => a.m)), this.mat(f)); b.castShadow = !thin; b.receiveShadow = f !== 'foam'; b.layers.enable(MIRROR_LAYER); (house === '1' ? this.houses : this.group).add(b); this.batches.push(b); let id = 0
      l.forEach(({ p, at }, i) => { for (const a of at) { const { min, max } = a.box, o: Piece = { batch: b, id: id++, ...b.spans[i], box: a.box, spot: this.horizon.add(min.x, -max.z, max.x, -min.z, max.y, REACH[p.c]), reach: a.single ? Math.min(REACH[p.c], 420) : REACH[p.c], single: a.single, /* what the wet ground mirrors: large pieces that rise above it, and lamps */ mirror: (p.c < 2 || !!a.lamp) && p.o[1] + p.s[1] > 0.6, casts: !thin && p.c < 3, shown: false, distant: false, dark: false }; this.pieces.push(o); this.bySpot[o.spot] = [o] } })
      yield 0.8 + (0.2 * ++done) / sets.size
    }
  }
  /** The shadow is drawn next: by the far version of everything, whose edges are off by less than a texel. `part` is the piece of the map it covers. */
  cast(part?: THREE.Frustum) {
    for (const b of this.batches) b.shade.n = 0
    for (const o of this.pieces) if (o.dark && o.far[1] && (!part || part.intersectsBox(o.box))) o.batch.shade.add(o.id, ...o.far)
    for (const b of this.batches) b.shade.done()
  }
  quality(q: Quality) { this.k = DETAIL[q]; this.last.set(1e9, 0, 0) }
  /** Trainer: everything at any distance. */ full = false
  refresh() { this.last.set(1e9, 0, 0) }
  /** Shows small pieces only near the viewer. */
  update(p: THREE.Vector3) {
    if (p.distanceToSquared(this.last) < 16) return
    this.last.copy(p); for (const o of this.pieces) { const d = o.single ? Math.hypot((o.box.min.x + o.box.max.x) / 2 - p.x, (o.box.min.z + o.box.max.z) / 2 - p.z) : o.box.distanceToPoint(p); o.distant = !this.full && d > FAR * this.k; o.shown = this.full || d < o.reach * this.k; o.dark = o.casts && o.shown && (o.reach >= 260 || d < (o.single ? o.reach : 30)) }
  }
  private frustum = new THREE.Frustum(); private under = new THREE.Frustum(); private m = new THREE.Matrix4()
  /** Picks what the camera and its mirror image see, nearest first, so that whatever is covered costs as little as possible. The horizon must know this frame's eye. */
  select(c: THREE.Camera, mirror?: THREE.Camera) {
    const H = this.horizon, of = (f: THREE.Frustum, k: THREE.Camera) => f.setFromProjectionMatrix(this.m.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse)); of(this.frustum, c); if (mirror) of(this.under, mirror); for (const b of this.batches) { b.view.n = b.low.n = 0; b.mirror = mirror }
    for (let i = 0; i < H.count; i++) {
      const s = H.order[i], l = this.bySpot[s]; if (!l) continue
      for (const o of l) { if (!o.shown) continue; const g = o.distant ? o.far : o.near; if (!g[1]) continue; if (this.full || (!H.hid[s] && this.frustum.intersectsBox(o.box))) o.batch.view.add(o.id, ...g); if (mirror && o.mirror && !H.hidLow[s] && this.under.intersectsBox(o.box)) o.batch.low.add(o.id, ...g) }
    }
    for (const b of this.batches) { b.view.done(); b.low.done() }
  }
}
