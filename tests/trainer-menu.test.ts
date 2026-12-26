import { describe, expect, it, vi } from 'vitest'
import type { TrainerApi, TrainerState, WeatherName } from '../src/sim/trainer-types'
import { WEATHER } from '../src/sim/weather'
import { TITLES, clock, cycle, halfHour, rows, scroll, step, type PageId } from '../src/ui/trainer-menu'
const make = () => {
  const state: TrainerState = { ragdoll: true, clock: -1, flow: 0, clouds: 0, wind: 1, storm: false, frozen: false, nitro: false, power: 1, grip: 1, mirror: true, bloom: true, cull: true, rain: 0, fly: false, flySpeed: 15, clip: false, breath: false, speed: 1, jump: 1, gravity: 1, time: 1, view: 'first', fov: 0, body: true, hud: true, sky: 'day', fog: 1, wet: 1, houses: true, trees: true, birds: true, shadows: true, solids: false, detail: false, stats: false }
  const t = { state, set: (k: keyof TrainerState, v: never) => { (state as any)[k] = v }, places: [{ id: 'start', name: 'Rajt' }], saved: false, touring: false, measuring: false, bench: [], info: () => ({ hour: state.clock < 0 ? 14 : state.clock }), weather: (k: WeatherName) => Object.assign(state, WEATHER[k]), toTarget: () => false, loadPosition: () => false, savePosition() {}, forgetAll: vi.fn() } as unknown as TrainerApi; return { t, state }
}
describe('trainer menu', () => {
  it('covers every setting of the engine', () => { const { t, state } = make(), ids = (Object.keys(TITLES) as PageId[]).flatMap((p) => rows(p, t).map((r) => r.id)); for (const k of Object.keys(state)) expect(ids).toContain(k); expect(new Set(ids).size).toBe(ids.length) })
  it('explains every row and lets every row do something', () => { const { t } = make(); for (const p of Object.keys(TITLES) as PageId[]) for (const r of rows(p, t)) { expect(r.note.length).toBeGreaterThan(5); expect(Boolean(r.page || r.run || r.change)).toBe(true) } })
  it('switches boxes and steps through values', () => { const { t, state } = make(), row = (p: PageId, id: string) => rows(p, t).find((r) => r.id === id)!; row('player', 'fly').run!(); expect(state.fly).toBe(true); row('player', 'speed').change!(1); expect(state.speed).toBe(1.5); row('camera', 'view').change!(-1); expect(state.view).toBe('top'); row('camera', 'view').change!(1); expect(state.view).toBe('first') })
  it('names the weather, goes through all kinds and calls anything else its own', () => { const { t, state } = make(), mix = () => rows('weather', t).find((r) => r.id === 'mix')!; expect(mix().value).toBe('Eső után'); const seen = new Set<string>(); for (let i = 0; i < 7; i++) { seen.add(mix().value!); mix().change!(1) } expect(seen.size).toBe(7); expect(mix().value).toBe('Eső után'); state.wind = 4; expect(mix().value).toBe('egyéni') })
  it('shows and turns the clock by half hours round midnight', () => { expect(clock(17.5)).toBe('17:30'); expect(clock(23.999)).toBe('23:59'); expect(halfHour(17.5, 1)).toBe(18); expect(halfHour(17.6, 1)).toBe(18); expect(halfHour(17.6, -1)).toBe(17.5); expect(halfHour(23.5, 1)).toBe(0); expect(halfHour(0, -1)).toBe(23.5) })
  it('stops at the ends of a scale and goes round a list', () => { expect(step([1, 2, 5], 5, 1)).toBe(5); expect(step([1, 2, 5], 3, -1)).toBe(2); expect(cycle([['a', ''], ['b', '']], 'b', 1)).toBe('a') })
  it('keeps the selected row in view', () => { expect(scroll(0, 9, 20, 10)).toBe(0); expect(scroll(0, 10, 20, 10)).toBe(1); expect(scroll(8, 3, 20, 10)).toBe(3); expect(scroll(5, 0, 4, 4)).toBe(0) })
})
