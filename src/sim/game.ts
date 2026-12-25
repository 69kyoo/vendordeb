import type { CityData, P2 } from './types'
const KEY = 'vendordeb.progress'
export interface Landmark { id: string; name: string; x: number; y: number; r: number }
export type Medal = 'gold' | 'silver' | 'bronze' | ''
/** points[0] is the start line, the rest are gates. par: seconds for gold, silver and bronze. */
export interface Route { id: string; name: string; text: string; points: P2[]; par: [number, number, number] }
export interface Best { time: number; splits: number[] }
export interface Progress { found: string[]; best: Record<string, Best>; metres: number }
export interface Result { time: number; medal: Medal; previous?: number; record: boolean; /** Run with help from the trainer: never stored. */ practice: boolean }
export type Mode = 'free' | 'count' | 'run' | 'done'
/** Everything the HUD shows about the game apart from the running clock. */
export interface GameView { mode: Mode; route?: string; next: number; total: number; count: number; delta?: number; result?: Result; found: string[] }
/** A point the player marked on the map. ex, ey: where the walking route to it ends, which is outside when the point lies in a house. */
export interface Waypoint { x: number; y: number; name: string; ex: number; ey: number }
export type GameEvent = { type: 'mark'; on: boolean } | { type: 'arrive'; name: string } | { type: 'found'; name: string; n: number; of: number } | { type: 'count'; n: number } | { type: 'go' } | { type: 'gate'; n: number; of: number } | { type: 'finish'; medal: Medal; record: boolean }

export const GATE = 4.6
const THERE = 7
export const ROUTES: Route[] = [
  { id: 'square', name: 'Főtéri kör', text: 'A templomtól a Főnix-szökőkút köré és vissza.', points: [[11, 13], [-12, -20], [-34, -44], [-32, -80], [-8, -96], [14, -62], [14, -24], [11, 13]], par: [45, 52, 66] },
  { id: 'church', name: 'Templomkerülő', text: 'Egy teljes kör a Nagytemplom körül, az Emlékkerten át.', points: [[-8, 44], [-46, 38], [-62, 66], [-60, 104], [-22, 118], [22, 108], [32, 70], [14, 40]], par: [46, 53, 68] },
  { id: 'piac', name: 'Piac utcai sprint', text: 'Le a Piac utcán, a Nagytemplomtól a Kistemplomig.', points: [[8, 24], [8, -30], [12, -84], [20, -136], [34, -190], [44, -240], [40, -280], [16, -304]], par: [59, 68, 86] },
  { id: 'deri', name: 'Déri tér és vissza', text: 'A hosszú kör: nyugatra a Déri térig, aztán vissza a főtérre.', points: [[-8, 44], [-62, 66], [-90, 100], [-140, 98], [-178, 118], [-140, 132], [-90, 100], [-40, 112], [22, 108], [32, 70], [14, 40]], par: [90, 104, 126] },
]
const NAMED: [string, string, string, number][] = [
  ['Kossuth Lajos|statue', 'kossuth', 'Kossuth-szobor', 11], ['Főnix szobor|artwork', 'fonix', 'Főnix-szökőkút', 14], ['Üvegpiramis|artwork', 'piramis', 'Üvegpiramis', 9], ['Szabó Lőrinc|statue', 'szabo', 'Szabó Lőrinc szobra', 7],
  ['Bocskai István|statue', 'bocskai', 'Bocskai-szobor', 8], ['Gályarabok emlékoszlopa|stele', 'galyarab', 'Gályarabok emlékoszlopa', 8], ['Debreceni család|statue', 'csalad', 'Debreceni család', 8], ['Csokonai Vitéz Mihály|statue', 'csokonai', 'Csokonai-szobor', 9], ['Hal köz – kis tér|sculpture', 'halkoz', 'Hal köz', 14],
]
/** Shopping centres: OSM building and the corner of its outline beside the main entrance. */
const HOUSES: [number, string, string, P2][] = [[135802973, 'forum', 'Fórum Debrecen', [327, 86]], [121177949, 'plaza', 'Debrecen Plaza', [81, 364]]]
/** Places to discover. Positions come from OpenStreetMap; nothing is placed where the city has nothing. */
export function landmarks(c: Pick<CityData, 'info' | 'squares' | 'kistemplom' | 'buildings' | 'streets'>, portal: P2): Landmark[] {
  const mid = (p: P2[]): P2 => p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length] as P2, [0, 0] as P2), out: Landmark[] = [{ id: 'nagytemplom', name: 'Nagytemplom', x: portal[0], y: portal[1], r: 13 }]
  for (const [key, id, name, r] of NAMED) { const i = c.info.find((q) => `${q[2]}|${q[3]}` === key); if (i) out.push({ id, name, x: i[0], y: i[1], r }) }
  for (const [n, id] of [['Déri tér', 'deri'], ['Dósa nádor tér', 'dosa']]) { const s = c.squares.find((q) => q[0] === n); if (s) { const [x, y] = mid(s[1][0]); out.push({ id, name: n, x, y, r: 16 }) } }
  const close = (l: P2[], [a, b]: P2) => l.reduce((s, q) => (Math.hypot(q[0] - a, q[1] - b) < Math.hypot(s[0] - a, s[1] - b) ? q : s))
  for (const [i, id, name, at] of HOUSES) { const b = c.buildings.find((q) => q.id === i); if (b) { const [x, y] = close(b.p, at); out.push({ id, name, x, y, r: 22 }) } }
  const kalvin = c.streets.filter((s) => s[0] === 'Kálvin tér').flatMap((s) => s[1]); if (kalvin.length) { const [x, y] = close(kalvin, [132, 69]); out.push({ id: 'kalvin', name: 'Kálvin tér', x, y, r: 18 }) }
  const [x, y] = mid(c.kistemplom); out.push({ id: 'kistemplom', name: 'Kistemplom', x, y, r: 22 }); return out
}
export const medal = (r: Route, t: number): Medal => (t <= r.par[0] ? 'gold' : t <= r.par[1] ? 'silver' : t <= r.par[2] ? 'bronze' : '')
export const clock = (t: number) => { const c = Math.max(0, Math.floor(t * 100 + 1e-6)), m = Math.floor(c / 6000); return `${m}:${String(Math.floor(c / 100) % 60).padStart(2, '0')},${String(c % 100).padStart(2, '0')}` }
export function cleanProgress(raw: unknown): Progress {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<Progress>, best: Progress['best'] = {}
  for (const r of ROUTES) { const b = s.best?.[r.id]; if (b && Number.isFinite(b.time) && b.time > 0) best[r.id] = { time: b.time, splits: Array.isArray(b.splits) && b.splits.length === r.points.length - 1 && b.splits.every(Number.isFinite) ? b.splits : [] } }
  return { found: Array.isArray(s.found) ? [...new Set(s.found.filter((x) => typeof x === 'string'))] : [], best, metres: Number.isFinite(s.metres) && s.metres! > 0 ? s.metres! : 0 }
}
export const loadProgress = (): Progress => { try { return cleanProgress(JSON.parse(localStorage.getItem(KEY) ?? '{}')) } catch { return cleanProgress({}) } }
const save = (p: Progress) => { try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* private mode */ } }

/** Rules only: discoveries and timed runs. Knows nothing about rendering, so it can be tested alone. */
export class Game {
  mode: Mode = 'free'; route?: Route; next = 1; time = 0; count = 0; delta?: number; result?: Result; /** The trainer helped during this run. */ practice = false; waypoint?: Waypoint
  private splits: number[] = []; private left = 0
  constructor(readonly places: Landmark[], readonly progress: Progress, private changed: (v: GameView) => void, private event: (e: GameEvent) => void, private store: (p: Progress) => void = save) {}
  view(): GameView { return { mode: this.mode, route: this.route?.id, next: this.next, total: (this.route?.points.length ?? 1) - 1, count: this.count, delta: this.delta, result: this.result, found: [...this.progress.found] } }
  private tell() { this.changed(this.view()) }
  start(id: string) { const r = ROUTES.find((q) => q.id === id); if (!r) return; this.route = r; this.practice = false; this.mode = 'count'; this.left = 3; this.count = 3; this.next = 1; this.time = 0; this.splits = []; this.delta = this.result = undefined; this.event({ type: 'count', n: 3 }); this.tell(); return r }
  /** Marks a point on the map, or takes the mark away. */
  mark(w?: Waypoint) { if (!w && !this.waypoint) return; this.waypoint = w; this.event({ type: 'mark', on: Boolean(w) }) }
  leave() { this.mode = 'free'; this.route = this.result = this.delta = undefined; this.tell() }
  /** Where the player is being sent: the next gate, their own waypoint, or the closest place not yet seen. */
  target(p: P2): { x: number; y: number; name: string } | undefined {
    if (this.route && (this.mode === 'count' || this.mode === 'run')) { const [x, y] = this.route.points[this.next]; return { x, y, name: '' } }
    if (this.waypoint) return this.waypoint
    let b = Infinity, t: Landmark | undefined; for (const l of this.places) if (!this.progress.found.includes(l.id)) { const d = Math.hypot(l.x - p[0], l.y - p[1]); if (d < b) { b = d; t = l } } return t
  }
  /** `foot` is false while flying: gates still count, places do not. */
  update(p: P2, dt: number, foot = true) {
    if (this.mode === 'count') { this.left -= dt; const n = Math.ceil(this.left); if (n !== this.count) { this.count = Math.max(0, n); if (n > 0) this.event({ type: 'count', n }); else { this.mode = 'run'; this.event({ type: 'go' }) } this.tell() } }
    else if (this.mode === 'run') { this.time += dt; const g = this.route!.points[this.next]; if (Math.hypot(g[0] - p[0], g[1] - p[1]) < GATE) this.pass() }
    const w = this.waypoint; if (w && this.mode !== 'count' && this.mode !== 'run' && Math.min(Math.hypot(w.x - p[0], w.y - p[1]), Math.hypot(w.ex - p[0], w.ey - p[1])) < THERE) { this.waypoint = undefined; this.event({ type: 'arrive', name: w.name }) }
    if (foot) for (const l of this.places) if (!this.progress.found.includes(l.id) && Math.hypot(l.x - p[0], l.y - p[1]) < l.r) { this.progress.found.push(l.id); this.store(this.progress); this.event({ type: 'found', name: l.name, n: this.found, of: this.places.length }); this.tell() }
  }
  get found() { return this.places.filter((l) => this.progress.found.includes(l.id)).length }
  /** Trainer: marks every place as seen, or none. */ setFound(all: boolean) { this.progress.found = all ? this.places.map((l) => l.id) : []; this.store(this.progress); this.tell() }
  walked(m: number) { this.progress.metres += m; this.store(this.progress) }
  private pass() {
    const r = this.route!, old = this.progress.best[r.id], total = r.points.length - 1; this.splits.push(this.time); this.delta = old?.splits.length ? this.time - old.splits[this.next - 1] : undefined
    if (this.next < total) { this.event({ type: 'gate', n: this.next, of: total }); this.next++; this.tell(); return }
    const practice = this.practice, record = !practice && (!old || this.time < old.time); this.result = { time: this.time, medal: medal(r, this.time), previous: old?.time, record, practice }; if (record) { this.progress.best[r.id] = { time: this.time, splits: [...this.splits] }; this.store(this.progress) }
    this.mode = 'done'; this.event({ type: 'finish', medal: this.result.medal, record }); this.tell()
  }
}
