// Downloads CC0 PBR sets from Poly Haven into public/textures (run once: node tools/fetch-polyhaven.mjs)
import { writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
const SETS = ['asphalt_02','concrete_pavers_02','leafy_grass','grey_plaster_03','clay_roof_tiles_02','grey_roof_tiles_02','granite_tile','worn_asphalt','concrete_pavement_02','painted_plaster_wall','white_plaster_02','brown_mud_leaves_01']
// what lies under the walker's feet is seen from half a metre away, so colour and normals come in 2k
const FINE = ['concrete_pavement_02','concrete_pavers_02','asphalt_02']
const H = { headers: { 'User-Agent': 'asset-fetch/1.0' } }
const only = process.argv.slice(2)
for (const s of only.length ? only : SETS) {
  const f = await (await fetch(`https://api.polyhaven.com/files/${s}`, H)).json()
  for (const [k, out] of [['Diffuse','diff'],['nor_gl','nor'],['arm','arm']]) {
    const u = f[k]?.[FINE.includes(s) && k !== 'arm' ? '2k' : '1k']?.jpg?.url; if (!u) { console.log('missing', s, k); continue }
    const p = new URL(`../public/textures/${s}_${out}.jpg`, import.meta.url)
    if (existsSync(p)) continue
    await writeFile(p, Buffer.from(await (await fetch(u, H)).arrayBuffer()))
  }
  console.log(s)
}
