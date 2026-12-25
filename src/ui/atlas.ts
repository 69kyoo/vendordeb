import { BOUNDS } from '../sim/bounds'
import type { CityData, Kind, P2 } from '../sim/types'
/** The street map of the game: drawn from the same OpenStreetMap data that the 3D city is built from. Everything is kept as paths in metres (y pointing down), so it stays sharp at any zoom. */
export const INK = '#23262d', AREA = BOUNDS
export const PAPER = { land: '#c9c3a6', yard: '#bdb796', walk: '#dcd6c4', square: '#f0dfb4', grass: '#86bd5c', tree: '#5b9a45', bed: '#e98fa0', water: '#45b4e6', road: '#ffffff', casing: '#7d8087', lane: '#f7f4ea', parking: '#d3d5da', cycle: '#e7b09a', rail: '#d8453a', house: '#a9a08d', wall: '#77705f', key: '#e0a052', church: '#ffc93c' }
const line = (p: Path2D, l: P2[], close: boolean) => { l.forEach(([x, y], i) => (i ? p.lineTo(x, -y) : p.moveTo(x, -y))); if (close) p.closePath() }
const area = (polys: P2[][][] = []) => { const p = new Path2D(); for (const q of polys) for (const r of q) line(p, r, true); return p }
type Sheet = Record<'yard' | 'walk' | 'square' | 'grass' | 'bed' | 'water' | 'road' | 'lane' | 'parking' | 'cycle' | 'rail' | 'tree' | 'house' | 'key' | 'church' | 'out', Path2D>
let cache: { city: CityData; sheet: Sheet; bitmap?: HTMLCanvasElement } | undefined
function sheetOf(city: CityData) {
  if (cache?.city === city) return cache; const R = city.regions, rail = new Path2D(), tree = new Path2D(), house = new Path2D(), key = new Path2D(), church = new Path2D(), out = new Path2D()
  for (const t of city.tracks) line(rail, t, false); for (const [x, y, , h] of city.trees) { const r = Math.min(3.4, 1.2 + h * 0.2); tree.moveTo(x + r, -y); tree.arc(x, -y, r, 0, 7) }
  for (const b of city.buildings) { const p = b.style === 'key' ? key : house; line(p, b.p, true); b.holes?.forEach((h) => line(p, h, true)) } line(church, city.church, true); line(church, city.kistemplom, true)
  out.rect(-5000, -5000, 10000, 10000); out.rect(AREA.x0, -AREA.y1, AREA.x1 - AREA.x0, AREA.y1 - AREA.y0)
  return (cache = { city, sheet: { yard: area(R.yard), walk: area([...(R.walk ?? []), ...(R.foot ?? []), ...(R.platform ?? [])]), square: area(R.square), grass: area(R.grass), bed: area([...(R.bed ?? []), ...city.beds.map((b) => [b])]), water: area(R.water), road: area(R.road), lane: area(R.lane), parking: area(R.parking), cycle: area(R.cycle), rail, tree, house, key, church, out } })
}
/** Draws the city into a context whose unit is one metre, origin at the city's origin. `px`: size of one screen pixel in metres. */
export function paint(g: CanvasRenderingContext2D, city: CityData, px: number) {
  const s = sheetOf(city).sheet, fill = (p: Path2D, c: string) => { g.fillStyle = c; g.fill(p, 'evenodd') }, edge = (p: Path2D, c: string, w: number) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(p) }, thin = Math.max(0.35, px * 1.1)
  g.lineJoin = g.lineCap = 'round'; fill(s.yard, PAPER.yard); fill(s.walk, PAPER.walk); fill(s.square, PAPER.square); fill(s.grass, PAPER.grass); fill(s.parking, PAPER.parking); fill(s.cycle, PAPER.cycle)
  // casings first, so that crossings stay open
  edge(s.lane, PAPER.casing, thin * 1.5); edge(s.road, PAPER.casing, thin * 2.4); fill(s.lane, PAPER.lane); fill(s.road, PAPER.road)
  fill(s.bed, PAPER.bed); fill(s.water, PAPER.water); edge(s.water, '#2583b4', thin * 0.8); edge(s.rail, PAPER.rail, Math.max(0.55, px * 1.2))
  g.fillStyle = PAPER.tree; g.globalAlpha = 0.75; g.fill(s.tree); g.globalAlpha = 1
  g.save(); g.translate(1.6, 1.9); for (const p of [s.house, s.key, s.church]) fill(p, 'rgb(50 44 30 / .34)'); g.restore()
  fill(s.house, PAPER.house); edge(s.house, PAPER.wall, thin * 0.7); fill(s.key, PAPER.key); edge(s.key, '#8c5a22', thin * 0.8); fill(s.church, PAPER.church); edge(s.church, '#7a5200', thin * 1.2)
  fill(s.out, 'rgb(35 38 45 / .46)')
}
/** One picture of the whole map for the radar, which turns and moves in every frame. */
export const TILE = { s: 4, x0: -430, y1: 480, w: 860, h: 960 }
export function bitmap(city: CityData) {
  const o = sheetOf(city); if (o.bitmap) return o.bitmap
  const c = (o.bitmap = document.createElement('canvas')); c.width = TILE.w * TILE.s; c.height = TILE.h * TILE.s; const g = c.getContext('2d')!; g.fillStyle = PAPER.land; g.fillRect(0, 0, c.width, c.height); g.setTransform(TILE.s, 0, 0, TILE.s, -TILE.x0 * TILE.s, TILE.y1 * TILE.s); paint(g, city, 0.45); return c
}

/** Colour of routes and of the player's mark. */ export const WAY = '#b45cff'
/** Own symbols, drawn in a box from -10 to 10. */
const SIGN = {
  church: 'M-1-10h2v2h2v2h-2v3l7 5v8H2V5a2 2 0 0 0-4 0v5h-6V2l7-5v-3h-2v-2h2z', statue: 'M0-9a2.6 2.6 0 1 1 0 5.2A2.6 2.6 0 0 1 0-9M-3.4-3h6.8l1 6H2v2h3v2h1.500v2h-13V7H-5V5h3V3h-2.400z',
  fountain: 'M-1.200-9h2.400v3C4-9 8-7 8-2H5.600c0-3-2-4-4.400-3v7H8c0 4-2 5.500-4 6v1h-8V8c-2-.500-4-2-4-6h6.800v-7c-2.400-1-4.400 0-4.400 3H-8c0-5 4-7 6.800-4z', pyramid: 'M0-8.500 9 7H-9zM0-4.500-4.800 4.600H0z', column: 'M-5-8.500H5v2.500H3.400V5H5v2h1.500v2h-13V7H-5V5h1.600V-6H-5z', park: 'M0-9.500a5.500 5.500 0 0 1 4.600 8.500A4.500 4.500 0 0 1 2.500 5H1.200v4.500h-2.400V5h-1.300a4.500 4.500 0 0 1-2.100-6A5.500 5.500 0 0 1 0-9.500z',
  bag: 'M-6.500-3.500h13L8 8.500H-8zM-3.800-3.500a3.800 3.800 0 0 1 7.600 0h-1.800a2 2 0 0 0-4 0z', cup: 'M-7.500-6H4v2h1.500a3.800 3.800 0 0 1 0 7.600H3.800A4.500 4.500 0 0 1 0 6h-3.500a4 4 0 0 1-4-4zM4-2v3.600h1.400a1.800 1.800 0 0 0 0-3.600zM-8.500 7.500H5V9H-8.500z', plus: 'M-2.300-8h4.600v5.700H8v4.600H2.300V8h-4.600V2.300H-8v-4.600h5.700z',
  bus: 'M-6-8.500H6a2 2 0 0 1 2 2V5.500H6.300V8.500h-3v-3h-6.600v3h-3v-3H-8v-12a2 2 0 0 1 2-2zM-5.700-6v5.500H5.700V-6z', star: 'M0-9.500 2.700-3.300 9.500-2.700 4.400 1.800 5.900 8.500 0 5-5.900 8.500-4.400 1.800-9.500-2.700-2.700-3.300z',
}
/** Shops and services on the map: name of the group, symbol and colour. */
export const GROUPS: Record<Kind, { name: string; sign: keyof typeof SIGN; color: string }> = { shop: { name: 'Boltok', sign: 'bag', color: '#c4447c' }, food: { name: 'Étel és ital', sign: 'cup', color: '#c2571a' }, help: { name: 'Szolgáltatás', sign: 'plus', color: '#287a6d' }, fun: { name: 'Kultúra', sign: 'star', color: '#7a54c0' }, stop: { name: 'Megálló, parkoló', sign: 'bus', color: '#2c66b8' } }
export const groupPath = (k: Kind) => SIGN[GROUPS[k].sign]
const KIND: Record<string, [keyof typeof SIGN, string]> = { nagytemplom: ['church', '#d9860a'], kistemplom: ['church', '#d9860a'], fonix: ['fountain', '#1f8fd0'], piramis: ['pyramid', '#1f8fd0'], galyarab: ['column', '#8a5bc7'], deri: ['park', '#2f9a4d'], dosa: ['park', '#2f9a4d'], forum: ['bag', '#d23f6f'], plaza: ['bag', '#d23f6f'], kalvin: ['bag', '#d23f6f'], halkoz: ['fountain', '#1f8fd0'] }
export const kindOf = (id: string) => KIND[id] ?? (['statue', '#8a5bc7'] as [keyof typeof SIGN, string])
export const signPath = (id: string) => SIGN[kindOf(id)[0]]
const signs: Record<string, Path2D> = {}
/** The badge of a place; a question mark until it is found. */
export function blip(g: CanvasRenderingContext2D, x: number, y: number, r: number, id: string, on: boolean) {
  g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = on ? kindOf(id)[1] : INK; g.fill(); g.lineWidth = r * 0.2; g.strokeStyle = on ? '#fff' : '#ffb21a'; g.stroke(); g.beginPath(); g.arc(0, 0, r * 1.16, 0, 7); g.lineWidth = r * 0.12; g.strokeStyle = INK; g.stroke()
  if (on) { g.scale(r / 15, r / 15); g.fillStyle = '#fff'; g.fill((signs[id] ??= new Path2D(signPath(id))), 'evenodd') } else { g.fillStyle = '#ffb21a'; g.font = `800 ${r * 1.35}px 'Archivo Variable', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, r * 0.08) } g.restore()
}
/** A shop or service: a small coloured tile, so that it cannot be mistaken for a place to discover. */
export function shop(g: CanvasRenderingContext2D, x: number, y: number, r: number, k: Kind) {
  g.save(); g.translate(x, y); g.beginPath(); g.roundRect(-r, -r, r * 2, r * 2, r * 0.5); g.fillStyle = GROUPS[k].color; g.fill(); g.lineWidth = r * 0.2; g.strokeStyle = '#fff'; g.stroke(); g.scale(r / 14, r / 14); g.fillStyle = '#fff'; g.fill((signs[k] ??= new Path2D(groupPath(k))), 'evenodd'); g.restore()
}
/** The player's own mark. */
export function pin(g: CanvasRenderingContext2D, x: number, y: number, r: number) { for (const [k, c] of [[1.2, INK], [1, WAY], [0.62, '#fff'], [0.34, WAY]] as const) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.fillStyle = c; g.fill() } }
export function gate(g: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, next: boolean) {
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = next ? '#ffb21a' : '#fff'; g.fill(); g.lineWidth = r * 0.26; g.strokeStyle = INK; g.stroke(); g.fillStyle = INK; g.font = `800 ${r * 1.2}px 'Archivo Variable', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), x, y + r * 0.08); g.restore()
}
export function route(g: CanvasRenderingContext2D, pts: P2[], w: number) { for (const [c, k] of [[INK, 1.7], [WAY, 1]] as const) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = c; g.lineWidth = w * k; g.stroke() } }
export function arrow(g: CanvasRenderingContext2D, x: number, y: number, a: number, k: number) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -1.25 * k); g.lineTo(0.9 * k, k); g.lineTo(0, 0.5 * k); g.lineTo(-0.9 * k, k); g.closePath(); g.lineJoin = 'round'; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = k * 0.5; g.stroke(); g.fill(); g.restore() }

export interface Label { name: string; x: number; y: number; a: number; len: number }
/** Where street names are written: the middle of the straightest stretch inside the playable area, one per street and never upside down. */
export function streetLabels(streets: CityData['streets']): Label[] {
  const best = new Map<string, Label>(), inside = ([x, y]: P2) => x > AREA.x0 && x < AREA.x1 && y > AREA.y0 && y < AREA.y1
  for (const [name, l] of streets) for (let i = 0; i + 1 < l.length; i++) {
    let j = i + 1; const dir = (p: P2, q: P2) => Math.atan2(q[1] - p[1], q[0] - p[0]), d0 = dir(l[i], l[j]); while (j + 1 < l.length && Math.abs(Math.sin(dir(l[j], l[j + 1]) - d0)) < 0.13 && Math.cos(dir(l[j], l[j + 1]) - d0) > 0) j++
    const cut = (p: P2, q: P2): P2 => { let r = p; for (let k = 1; k <= 40 && !inside(r); k++) r = [p[0] + ((q[0] - p[0]) * k) / 40, p[1] + ((q[1] - p[1]) * k) / 40]; return r }, p = cut(l[i], l[j]), q = cut(l[j], l[i]); if (!inside(p) || !inside(q)) continue
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len <= (best.get(name)?.len ?? 0)) continue; let a = -dir(p, q); if (Math.cos(a) < 0) a += Math.PI; best.set(name, { name, x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, a: Math.atan2(Math.sin(a), Math.cos(a)), len })
  }
  return [...best.values()].sort((a, b) => b.len - a.len)
}
/** The part of the map on screen: centre in metres and pixels per metre. */
export interface Lens { x: number; y: number; z: number }
export const MAX_ZOOM = 16
export const minZoom = (w: number, h: number) => Math.min(w / (AREA.x1 - AREA.x0), h / (AREA.y1 - AREA.y0)) * 0.94
/** Keeps the view on the playable area. */
export function hold(l: Lens, w: number, h: number): Lens {
  const z = Math.max(minZoom(w, h), Math.min(MAX_ZOOM, l.z)), lim = (v: number, a: number, b: number, half: number) => (b - a < half * 2 ? Math.max(b - half, Math.min(a + half, v)) : Math.max(a + half * 0.5, Math.min(b - half * 0.5, v)))
  return { z, x: lim(l.x, AREA.x0, AREA.x1, w / z / 2), y: lim(l.y, AREA.y0, AREA.y1, h / z / 2) }
}
/** The next shop or service of a kind, going outwards from a point; `from` is the one shown now. */
export function cycle(pois: CityData['pois'], k: Kind, p: P2, from: number, step: number) { const l = pois.map((_, i) => i).filter((i) => pois[i][3] === k).sort((a, b) => Math.hypot(pois[a][0] - p[0], pois[a][1] - p[1]) - Math.hypot(pois[b][0] - p[0], pois[b][1] - p[1])), i = l.indexOf(from); return l.length ? l[i < 0 ? (step > 0 ? 0 : l.length - 1) : (i + step + l.length) % l.length] : -1 }
/** Zoom about a point of the screen, given from its centre in pixels: what is under it stays there. */
export const zoomAt = (l: Lens, k: number, px: number, py: number, w: number, h: number): Lens => { const z = Math.max(minZoom(w, h), Math.min(MAX_ZOOM, l.z * k)), d = 1 / l.z - 1 / z; return hold({ z, x: l.x + px * d, y: l.y - py * d }, w, h) }
