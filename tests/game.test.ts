import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Game, ROUTES, clock, cleanProgress, landmarks, medal, type GameEvent } from '../src/sim/game'
import type { CityData, P2 } from '../src/sim/types'
const city = JSON.parse(readFileSync('public/data/city.json', 'utf8')) as CityData
const make = (saved: unknown = {}) => { const ev: GameEvent[] = [], g = new Game(landmarks(city, [-10, 48]), cleanProgress(saved), () => {}, (e) => ev.push(e), () => {}); return { g, ev } }
const race = (g: Game, id: string, per: number) => { const r = g.start(id)!; for (let i = 0; i < 31; i++) g.update(r.points[0], 0.1); for (const p of r.points.slice(1)) { for (let t = 0; t < per - 0.05; t += 0.1) g.update([999, 999], 0.1); g.update(p, 0) } return r }
describe('game', () => {
  it('finds all sixteen real places in the map data', () => { const l = landmarks(city, [-10, 48]); expect(l).toHaveLength(16); expect(new Set(l.map((q) => q.id)).size).toBe(16) })
  it('discovers a place once and remembers it', () => { const { g, ev } = make(), k = g.places.find((l) => l.id === 'kossuth')!; for (let i = 0; i < 5; i++) g.update([k.x, k.y], 0.1); expect(ev.filter((e) => e.type === 'found')).toHaveLength(1); expect(g.progress.found).toContain('kossuth'); expect(g.target([k.x, k.y] as P2)?.name).not.toBe('Kossuth-szobor') })
  it('counts down before the clock starts', () => { const { g, ev } = make(); g.start('square'); g.update([0, 0], 1.5); expect(g.time).toBe(0); expect(g.mode).toBe('count'); g.update([0, 0], 1.6); expect(g.mode).toBe('run'); expect(ev.at(-1)?.type).toBe('go') })
  it('needs every gate in order and records the best time', () => { const { g, ev } = make(); g.start('square'); g.update([0, 0], 3.1); g.update(ROUTES[0].points[3], 0.1); expect(g.next).toBe(1); race(g, 'square', 5); expect(g.mode).toBe('done'); expect(g.result!.record).toBe(true); const t = g.result!.time; race(g, 'square', 6); expect(g.result!.record).toBe(false); expect(g.delta).toBeGreaterThan(0); expect(g.progress.best.square.time).toBe(t); expect(ev.filter((e) => e.type === 'finish')).toHaveLength(2) })
  it('awards medals by time and formats the clock', () => { const r = ROUTES[0]; expect(medal(r, r.par[0])).toBe('gold'); expect(medal(r, r.par[2] + 1)).toBe(''); expect(clock(65.239)).toBe('1:05,23') })
  it('sends the player to their own mark first and clears it on arrival', () => {
    const { g, ev } = make(); g.mark({ x: 200, y: 150, name: 'Nagypiac', ex: 190, ey: 128 }); expect(g.target([0, 0])?.name).toBe('Nagypiac'); g.start('square'); expect(g.target([0, 0])?.name).toBe(''); g.update([190, 128], 0.1); expect(g.waypoint).toBeDefined()
    g.leave(); g.update([190, 124], 0.1); expect(g.waypoint).toBeUndefined(); expect(ev.at(-1)).toEqual({ type: 'arrive', name: 'Nagypiac' })
  })
  it('survives damaged saves', () => { expect(cleanProgress({ found: 'x', best: { square: { time: 'a' } }, metres: -4 })).toEqual({ found: [], best: {}, metres: 0 }) })
})
