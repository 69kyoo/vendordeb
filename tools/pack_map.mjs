// blender/web/raw.* -> public/data/map.vdm: simplifies, orders, quantizes and compresses the Blender scene for the browser.
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { MeshoptEncoder as E, MeshoptSimplifier as S } from 'meshoptimizer'
await Promise.all([E.ready, S.ready])
const raw = readFileSync('blender/web/raw.bin'), head = JSON.parse(readFileSync('blender/web/raw.json', 'utf8')), blobs = []; let at = 0, before = 0, after = 0, distant = 0, verts = 0
const blob = (b) => { const o = at; blobs.push(b); at += b.length; const pad = (4 - (at % 4)) % 4; if (pad) { blobs.push(Buffer.alloc(pad)); at += pad } return [o, b.length] }
const slice = (T, o, n) => new T(raw.buffer.slice(raw.byteOffset + o, raw.byteOffset + o + n * T.BYTES_PER_ELEMENT))
const ERR = [0.006, 0.004, 0.003, 0.002] // metres, per size class
const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength)
function pack(c, uniform) {
  let o = c.at; const pos = slice(Float32Array, o, c.nv * 3); o += c.nv * 12; const nor = slice(Int8Array, o, c.nv * 4); o += c.nv * 4; const pal = slice(Uint32Array, o, c.nv); o += c.nv * 4
  let uv; if (c.uv) { uv = slice(Float32Array, o, c.nv * 2); o += c.nv * 8 } let idx = slice(Uint32Array, o, c.ni); before += c.ni / 3
  if (c.fam === 'uber') [idx] = S.simplify(idx, pos, 3, 0, ERR[c.cls], ['ErrorAbsolute'])
  if (!idx.length) return
  after += idx.length / 3; idx = new Uint32Array(idx)
  // seen from more than 70 m: nothing thinner than half a pixel survives
  let far; if (!uniform && c.fam === 'uber') { [far] = S.simplify(idx, pos, 3, 0, 0.05, ['ErrorAbsolute', 'Prune']); far = far.length < idx.length * 0.8 ? new Uint32Array(far) : undefined }
  const [remap, n] = E.reorderMesh(idx, true, true); verts += n; if (far) { far = far.map((i) => remap[i]); distant += far.length / 3 } else distant += idx.length / 3
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < c.nv; i++) if (remap[i] !== 0xffffffff) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i * 3 + k]); hi[k] = Math.max(hi[k], pos[i * 3 + k]) }
  let size = hi.map((v, k) => Math.max(v - lo[k], 0.01)); if (uniform) size = size.map(() => Math.max(...size)); else size = [Math.max(size[0], size[2]), size[1], Math.max(size[0], size[2])]
  const Q = new Uint16Array(n * 4), N = new Int8Array(n * 4), U = uv && new Float32Array(n * 2)
  // 1 mm is plenty for walls and ornaments, the ground needs its thin layers kept apart
  const step = size.map((s) => Math.max(1, Math.floor(65535 / (s / (uniform || s < 1 ? 0.0002 : 0.0008)))))
  for (let i = 0; i < c.nv; i++) { const j = remap[i]; if (j === 0xffffffff) continue; for (let k = 0; k < 3; k++) { Q[j * 4 + k] = Math.min(65535, Math.round(Math.round(((pos[i * 3 + k] - lo[k]) / size[k]) * 65535 / step[k]) * step[k])); N[j * 4 + k] = nor[i * 4 + k] } Q[j * 4 + 3] = pal[i]; N[j * 4 + 3] = nor[i * 4 + 3]; if (U) { U[j * 2] = uv[i * 2]; U[j * 2 + 1] = uv[i * 2 + 1] } }
  const f = (v) => +v.toFixed(5), h = { f: c.fam, c: c.cls, h: c.house, n, i: idx.length, o: lo.map(f), s: size.map(f), p: blob(E.encodeVertexBuffer(bytes(Q), n, 8)), m: blob(E.encodeVertexBuffer(bytes(N), n, 4)), x: blob(E.encodeIndexBuffer(bytes(idx), idx.length, 4)) }
  if (far) { h.j = far.length; if (far.length) h.y = blob(E.encodeIndexBuffer(bytes(far), far.length, 4)) }
  if (U) h.u = blob(E.encodeVertexBuffer(bytes(U), n, 8)); return h
}
const chunks = head.chunks.filter((c) => !(c.fam === 'foam' && c.cls === 3)).map((c) => pack(c, false)).filter(Boolean), protos = head.protos.map((p) => ({ name: p.name, mats: p.mats, parts: p.parts.map((c) => pack(c, true)).filter(Boolean) }))
const json = Buffer.from(JSON.stringify({ palette: head.palette, chunks, protos, solids: head.solids })), pad = (4 - (json.length % 4)) % 4, len = Buffer.alloc(8); len.write('VDM1', 0, 'latin1'); len.writeUInt32LE(json.length + pad, 4)
writeFileSync('public/data/map.vdm', gzipSync(Buffer.concat([len, json, Buffer.alloc(pad, 32), ...blobs]), { level: 9 }))
mkdirSync('public/textures/map', { recursive: true }); copyFileSync('blender/web/shade.png', 'public/textures/map/shade.png'); for (const f of ['dial_dark.png', 'dial_light.png', 'medallion.png']) copyFileSync(`blender/assets/${f}`, `public/textures/map/${f}`)
const by = {}; for (const c of chunks) { const k = `${c.f}/${c.c}`; by[k] = (by[k] ?? 0) + c.i / 3 }
console.log({ before, after, distant, verts, chunks: chunks.length, json: json.length, MB: +(statSync('public/data/map.vdm').size / 1e6).toFixed(2), solids: head.solids.length }, by); for (const p of protos) console.log(p.name, p.mats.length, p.parts.map((c) => `${c.f}/${c.c}:${c.i / 3}`).join(' '))
