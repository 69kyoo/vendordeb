import type { Card, CityData, P2, Prompt } from './types'
interface Target { id: string; x: number; y: number; reach: number; verb: string; name: string; look: number; run(): Card | void }
/** Objects standing in the scene for which OpenStreetMap has data. Memorials that are not modelled get no prompt. */
const MODELLED = ['Kossuth Lajos|statue', 'Bocskai István|statue', 'Szabó Lőrinc|statue', 'Csokonai Vitéz Mihály|statue', 'Debreceni család|statue', 'Gályarabok emlékoszlopa|stele', 'Üvegpiramis|artwork', 'Főnix szobor|artwork'], REACH: Record<string, number> = { 'Kossuth Lajos': 8.4, 'Főnix szobor': 11.5, 'Üvegpiramis': 5.6 }
const GENERIC = 'A figura itt általános szobormodell, nem az eredeti alkotás mása.'
const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december']
export const hunDate = (d: string) => { const [y, m, n] = d.split('-').map(Number); return m ? `${y}. ${MONTHS[m - 1]}${n ? ` ${n}.` : ''}` : `${y}` }
/** Finds the one thing in reach that the player is facing. */
export class Interactions {
  private list: Target[] = []; current?: Target
  constructor(c: CityData, church: P2, sit: (x: number, y: number, yaw: number) => void) {
    for (const [i, [x, y, a]] of c.furniture.bench.entries()) { const ry = a + Math.PI / 2, dx = Math.sin(ry), dy = -Math.cos(ry); this.list.push({ id: `bench${i}`, x, y, reach: 1.75, look: 0.35, verb: 'Leülök', name: 'pad', run: () => sit(x + dx * 0.1, y + dy * 0.1, ry + Math.PI) }) }
    for (const [x, y, name, kind, artist, date, text] of c.info) {
      if (!MODELLED.includes(`${name}|${kind}`)) continue
      const lines = [artist && `Alkotó: ${artist.split(';').join(', ')}`, date && `Felavatás: ${hunDate(date)}`, text].filter(Boolean) as string[]
      this.list.push({ id: `info${x}`, x, y, reach: REACH[name] ?? 3.6, look: 0.6, verb: 'Megnézem', name, run: () => ({ title: name, lines: lines.length ? lines : ['Erről az alkotásról az OpenStreetMap csak a nevét és a helyét tartja nyilván.'], note: kind === 'statue' || name.startsWith('Főnix') ? GENERIC : undefined }) })
    }
    this.list.push({ id: 'church', x: church[0], y: church[1], reach: 8, look: 0.6, verb: 'Megnézem', name: 'Református Nagytemplom', run: () => ({ title: 'Református Nagytemplom', lines: CHURCH, note: 'Belső tér nincs a játékban.' }) })
  }
  find(p: P2, yaw: number): Prompt | undefined {
    const fx = -Math.sin(yaw), fy = Math.cos(yaw); let best = Infinity; this.current = undefined
    for (const t of this.list) { const dx = t.x - p[0], dy = t.y - p[1], d = Math.hypot(dx, dy); if (d > t.reach) continue; const facing = d < 0.3 ? 1 : (dx * fx + dy * fy) / d; if (facing < t.look) continue; const s = d / t.reach - facing * 0.5; if (s < best) { best = s; this.current = t } }
    return this.current && { id: this.current.id, verb: this.current.verb, name: this.current.name }
  }
}
const CHURCH = ['Református templom.', 'Építése 1805. április 8-án kezdődött, és 1824-ben fejeződött be.', 'Cím: Piac utca 4–6.']
