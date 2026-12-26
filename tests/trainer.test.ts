import { readFileSync } from 'node:fs'
import { BOUNDS } from '../src/sim/bounds'
import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} })
import { addSolids, CollisionWorld } from '../src/sim/collision'
import { Game, ROUTES, cleanProgress, landmarks } from '../src/sim/game'
import { FLY_FAR, FLY_TOP, Player, RADIUS, RUN } from '../src/sim/player'
import { aimSun, HOUR, SKIES, skyAt, SUN } from '../src/sim/sky'
import { DEFAULTS, Rig, standSpot, tourPath, Trainer, type Stage } from '../src/sim/trainer'
import { churchWorld } from '../src/sim/world/church'
import { openMap } from '../src/sim/world/map'
import { cleanSettings } from '../src/settings'
import type { CityData, P2, Settings } from '../src/sim/types'
const city = JSON.parse(readFileSync('public/data/city.json', 'utf8')) as CityData
const S = { ...cleanSettings({}), headBob: 0, smoothing: 0 } as Settings
const HOUSE: P2[] = [[-10, 5], [10, 5], [10, 25], [-10, 25]]
const real = async () => {
  const W = new CollisionWorld(); for (const b of city.buildings) { W.addPolygon(b.p); b.holes?.forEach((h) => W.addPolygon(h)); W.addFootprint(b.p, b.holes) } W.addPolygon(city.church); W.addFootprint(city.church); city.beds.forEach((b) => W.addBarrier(b, 0.8, true))
  const b = readFileSync('public/data/map.vdm'); addSolids(W, (await openMap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)).head.solids); W.bounds = { ...BOUNDS }; return W
}
const make = (W = new CollisionWorld(), house = true) => {
  if (house) { W.addPolygon(HOUSE); W.addFootprint(HOUSE); W.bounds = { x0: -100, x1: 100, y0: -100, y1: 100 } }
  const store = vi.fn(), cam = new THREE.PerspectiveCamera(), p = new Player(cam, W, () => 0, () => S, () => true, () => true), g = new Game(landmarks(city, churchWorld(0, 6)), cleanProgress({}), () => {}, () => {}, store)
  const stage = { sky: vi.fn(), rain: vi.fn(), pour: vi.fn(), weather: vi.fn(), bolt: vi.fn(), motor: vi.fn(), fetchCar: vi.fn(() => true), tumble: vi.fn(() => true), bench: vi.fn(async () => { p.place([50, 50], 1); return [{ name: 'x', ms: 9, worst: 12, calls: 3, triangles: 9 }] }), perf: { worst: 20, share: 0.7 }, system: () => ['Hibák: nem volt'], layer: vi.fn(), moved: vi.fn(), redraw: vi.fn(), picture: vi.fn(async () => {}), renderer: { info: { render: { calls: 3, triangles: 9 } } } } satisfies Stage
  p.place([0, 0], 0); p.enabled = true; const t = new Trainer({ player: p, game: g, world: W, ground: () => 0, scene: new THREE.Scene(), church: city.church, stage })
  const run = (s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { t.update(1 / 60); p.update(1 / 60); g.update(p.pos, 1 / 60, !p.cheat.fly); t.view(cam, 1 / 60); each?.() } }
  return { p, t, g, cam, stage, store, run, W }
}
describe('flight', () => {
  it('goes through walls, triples with sprint and follows the view up', () => { const { p, t, run } = make(); t.set('fly', true); expect(p.gait).toBe('fly'); p.hold('forward'); run(2); expect(p.pos[1]).toBeGreaterThan(20); expect(p.speed).toBeCloseTo(14, 0); p.hold('sprint'); run(1); expect(p.speed).toBeCloseTo(42, 0); const h = p.feet; p.look(0, 1); run(1); expect(p.feet).toBeGreaterThan(h + 15) })
  it('never sinks below the ground and keeps its own limits', () => { const { p, t, run } = make(); t.set('fly', true); t.set('flySpeed', 300); p.hold('crouch'); let low = 9; run(1, () => (low = Math.min(low, p.feet))); expect(low).toBeGreaterThanOrEqual(0); p.hold('crouch', false); p.hold('jump'); p.hold('forward'); run(12); expect(p.feet).toBeLessThanOrEqual(FLY_TOP); expect(p.pos[1]).toBeLessThanOrEqual(FLY_FAR) })
  it('lands outside when switched off above a house or beyond the map', () => {
    for (const at of [[0, 15], [900, -700]] as P2[]) { const { p, t, run, W } = make(); t.set('fly', true); p.pos = [...at]; p.feet = p.level = 30; t.set('fly', false); expect(W.free(...p.pos, RADIUS)).toBe(true); run(4); expect(p.feet).toBe(0); expect(p.grounded).toBe(true); expect(W.free(...p.pos, RADIUS)).toBe(true); p.hold('back'); const o = [...p.pos]; run(1); expect(Math.hypot(p.pos[0] - o[0], p.pos[1] - o[1])).toBeGreaterThan(0.5) }
  })
  it('does not discover places from the air', () => { const { p, t, g, run } = make(undefined, false), k = g.places.find((l) => l.id === 'kossuth')!; t.set('fly', true); p.pos = [k.x, k.y]; run(0.2); expect(g.found).toBe(0); t.set('fly', false); run(0.2); expect(g.found).toBe(1) })
})
describe('on foot', () => {
  it('walks into a house with clip and is put outside when it ends', () => { const { p, t, run, W } = make(); t.set('clip', true); p.hold('forward'); run(3); expect(W.inBuilding(...p.pos)).toBe(true); t.set('clip', false); expect(W.free(...p.pos, RADIUS)).toBe(true) })
  it('multiplies speed, jump and gravity without racing legs', () => {
    const { p, t, run } = make(new CollisionWorld(), false); t.set('speed', 5); t.set('breath', true); p.hold('forward'); run(2); expect(p.speed).toBeCloseTo(RUN * 5, 0); const a = p.phase; run(1); expect(p.phase - a).toBeLessThan(2.2); expect(p.stamina).toBe(1); p.hold('forward', false); run(1)
    const top = () => { let m = 0; p.hold('jump'); run(3, () => (m = Math.max(m, p.feet))); return m }, normal = top(); t.set('jump', 2); expect(top()).toBeGreaterThan(normal * 3); t.set('jump', 1); t.set('gravity', 0.3); expect(top()).toBeGreaterThan(normal * 2.5)
  })
  it('still stops at walls at ten times the speed', () => { const { p, t, run } = make(); t.set('speed', 10); p.hold('forward'); p.hold('sprint'); run(2); expect(p.pos[1]).toBeLessThan(5) })
  it('resets everything', () => { const { p, t } = make(); t.set('fly', true); t.set('speed', 3); t.set('sky', 'night'); t.set('view', 'far'); p.pos = [0, 15]; p.feet = 40; t.reset(); expect(t.state).toEqual(DEFAULTS); expect(p.cheat.speed).toBe(1); expect(p.feet).toBe(0); expect(t.cheating).toBe(false) })
})
describe('views', () => {
  it('cycles with V and keeps the camera behind, above ground and out of houses', () => {
    const { p, t, cam, run } = make(); t.cycle(); expect(t.state.view).toBe('close'); t.cycle(); run(0.5); expect(t.state.view).toBe('far'); expect(-cam.position.z).toBeCloseTo(-5.5, 1)
    p.look(0, 1.2); run(1); expect(cam.position.y).toBeGreaterThanOrEqual(0.25); p.place([0, 3.5], Math.PI); run(1); expect(-cam.position.z).toBeLessThan(5); t.set('view', 'top'); run(0.1); expect(cam.position.y).toBeCloseTo(35, 0); t.cycle(); expect(t.state.view).toBe('first')
  })
  it('looks at the face from the front', () => { const { p, t, cam, run } = make(); t.set('view', 'front'); run(0.3); expect(-cam.position.z).toBeGreaterThan(p.pos[1] + 2); const d = cam.getWorldDirection(new THREE.Vector3()); expect(d.z).toBeGreaterThan(0.95) })
  it('does nothing in first person', () => { const cam = new THREE.PerspectiveCamera(); cam.position.set(1, 2, 3); new Rig(new CollisionWorld(), () => 0).update(cam, make().p, 'first', 0.1); expect(cam.position.toArray()).toEqual([1, 2, 3]) })
  it('moves the sun for every time of day', () => { for (const k of Object.values(SKIES)) { aimSun(k.az, k.el); expect(SUN.length()).toBeCloseTo(1); expect(SUN.y).toBeGreaterThan(0.1) } aimSun(SKIES.day.az, SKIES.day.el) })
})
describe('places', () => {
  it('puts the player on free ground at every place, facing it', async () => {
    const W = await real(), { p, t, g } = make(W, false); expect(t.places).toHaveLength(21)
    for (const q of t.places) { t.teleport(q.id); if (q.high) { expect(p.feet).toBeGreaterThan(30); expect(p.cheat.fly).toBe(true); continue } if (p.cheat.fly) t.set('fly', false); expect(W.free(...p.pos, RADIUS), q.id).toBe(true); const l = g.places.find((o) => o.id === q.id); if (l) expect(Math.hypot(l.x - p.pos[0], l.y - p.pos[1]), q.id).toBeLessThan(l.r * 1.5) }
    for (const l of g.places) expect(W.free(...standSpot(W, l), RADIUS)).toBe(true)
  })
  it('tours all sixteen places without touching the church', async () => {
    const W = await real(), { p, t, g, run } = make(W, false), { path, stops } = tourPath([11, 13], 0, g.places.map((l) => [l.x, l.y]), W, city.church); expect(stops).toHaveLength(16); for (let i = 1; i < stops.length; i++) expect(stops[i].i).toBeGreaterThanOrEqual(stops[i - 1].i)
    for (const s of stops) expect(Math.hypot(path[s.i].x - s.at[0], path[s.i].z + s.at[1])).toBeLessThan(2.5); t.tour(true); expect(t.touring).toBe(true); run(20); expect(p.feet).toBeGreaterThan(12); expect(g.found).toBe(0); p.hold('left'); run(0.1); expect(t.touring).toBe(false); expect(p.cheat.fly).toBe(true)
  })
  it('saves and restores a position, and rises and lands', () => { const { p, t, W } = make(); expect(t.loadPosition()).toBe(false); p.pos = [3, -4]; t.savePosition(); t.rise(50); expect(p.feet).toBeCloseTo(50, 0); t.loadPosition(); expect(p.pos).toEqual([3, -4]); expect(p.feet).toBe(0); expect(t.state.fly).toBe(false); t.rise(20); p.pos = [0, 15]; t.land(); expect(p.feet).toBe(0); expect(W.free(...p.pos, RADIUS)).toBe(true) })
  it('reports changes and lists or clears discoveries', () => { const { t, g, store } = make(), f = vi.fn(), off = t.subscribe(f); t.set('hud', false); expect(f).toHaveBeenCalledTimes(1); off(); t.set('hud', true); expect(f).toHaveBeenCalledTimes(1); t.discoverAll(); expect(g.found).toBe(16); t.forgetAll(); expect(g.found).toBe(0); expect(store).toHaveBeenCalledTimes(2); expect(t.toTarget()).toBe(true); expect(t.info().calls).toBe(3) })
})
describe('testing', () => {
  it('sets a whole weather and goes back', () => { const { t, stage } = make(); t.weather('storm'); expect(t.state).toMatchObject({ rain: 1, storm: true, wind: 4 }); expect(stage.pour).toHaveBeenLastCalledWith(1); expect(stage.weather).toHaveBeenLastCalledWith(1, 4); expect(t.cheating).toBe(false); t.weather('after'); expect(t.state).toEqual(DEFAULTS) })
  it('lets the clock run round midnight and gives it up for a named hour', () => { const { t, stage } = make(); t.set('sky', 'night'); t.set('flow', 60); expect(t.state.clock).toBe(23); for (let i = 0; i < 120; i++) t.flow(1 / 60); expect(t.state.clock).toBeCloseTo(1, 1); t.set('sky', 'night'); expect(t.state).toMatchObject({ clock: -1, flow: 0, sky: 'night' }); expect(stage.sky).toHaveBeenLastCalledWith(SKIES.night, 1) })
  it('meets every named light at its hour, never jumps and keeps the sun up', () => {
    for (const k of Object.keys(HOUR) as (keyof typeof HOUR)[]) { const a = skyAt(HOUR[k]); expect(a.sun, k).toBeCloseTo(SKIES[k].sun); expect(a.exposure).toBeCloseTo(SKIES[k].exposure) }
    let was = skyAt(0); for (let h = 0.05; h <= 24.001; h += 0.05) { const s = skyAt(h), d = Math.abs(((s.az - was.az + 540) % 360) - 180); expect(d, `${h}`).toBeLessThan(4); expect(Math.abs(s.el - was.el)).toBeLessThan(2.5); expect(Math.abs(s.sun - was.sun)).toBeLessThan(0.6); expect(s.el).toBeGreaterThan(5); was = s }
  })
  it('measures and brings the player back, in the air too', async () => { const { t, p } = make(); t.set('fly', true); t.set('view', 'far'); p.pos = [3, -4]; p.feet = p.level = 25; const m = t.measure(); expect(t.measuring).toBe(true); expect(await t.measure()).toBe(false); expect(await m).toBe(true); expect(p.pos).toEqual([3, -4]); expect(p.feet).toBeCloseTo(25); expect(t.state).toMatchObject({ fly: true, view: 'far' }); expect(t.bench).toHaveLength(1); t.clearBench(); expect(t.bench).toHaveLength(0) })
  it('writes a report whose place can be visited again', () => { const { t, p } = make(); p.place([7.5, -3.25], 0.6, -0.2); t.set('rain', 0.65); const r = t.report(); expect(r).toContain('rain=0.65'); expect(r).toContain('Hibák: nem volt'); p.place([0, 0], 0); expect(t.goCode(r)).toBe(true); expect(p.pos).toEqual([7.5, -3.25]); expect(p.yaw).toBeCloseTo(0.6); expect(p.pitch).toBeCloseTo(-0.2); expect(t.goCode('semmi')).toBe(false); expect(t.goCode('VD:99999,0,0,0,0,0')).toBe(false) })
  it('keeps car and measuring out of a timed run', async () => { const { t, g, stage } = make(undefined, false); g.start('square'); expect(t.car(true)).toBe(false); expect(await t.measure()).toBe(false); expect(stage.fetchCar).not.toHaveBeenCalled(); g.leave(); expect(t.car(false)).toBe(true) })
})
describe('practice runs', () => {
  const finish = (g: Game) => { for (const q of ROUTES[0].points.slice(1)) g.update(q, 1) }
  it('stores nothing when a cheat, a teleport or a tour was used', () => {
    for (const help of [(t: Trainer) => { t.set('speed', 2); t.set('speed', 1) }, (t: Trainer) => t.teleport('kossuth'), (t: Trainer) => { t.tour(true); t.tour(false); t.set('fly', false) }]) { const { t, g } = make(undefined, false); g.start('square'); g.update([999, 999], 3.1); help(t); finish(g); expect(g.result).toMatchObject({ practice: true, record: false }); expect(g.progress.best.square).toBeUndefined() }
  })
  it('counts an honest run, also after a practice one', () => { const { t, g, run } = make(undefined, false); t.set('breath', true); g.start('square'); run(3.2); expect(g.practice).toBe(true); t.set('breath', false); g.start('square'); run(3.2); finish(g); expect(g.result).toMatchObject({ practice: false, record: true }); expect(g.progress.best.square.time).toBeGreaterThan(0) })
})
