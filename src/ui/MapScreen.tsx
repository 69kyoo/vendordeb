import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { Simulator } from '../sim/Simulator'
import type { GameView } from '../sim/game'
import type { Kind, P2 } from '../sim/types'
import { arrow, blip, cycle, gate, groupPath, GROUPS, hold, kindOf, minZoom, paint, PAPER, pin, route, shop, signPath, streetLabels, WAY, zoomAt, type Lens } from './atlas'
import { sfx } from './sfx'
const STORE = 'vendordeb.map', KINDS = Object.keys(GROUPS) as Kind[]
type Shown = Record<Kind, boolean>
const loadShown = (): Shown => { let s: Partial<Shown> = {}; try { s = JSON.parse(localStorage.getItem(STORE) ?? '{}') ?? {} } catch { /* private mode */ } return Object.fromEntries(KINDS.map((k) => [k, s[k] !== false])) as Shown }
const metres = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`)

/** The map of the pause menu: drag to move, wheel or pinch to zoom, click to set a waypoint. The game stands still behind it. */
export function MapScreen({ sim, game, onBack, onResume }: { sim: RefObject<Simulator | null>; game: GameView; onBack(): void; onResume(): void }) {
  const ref = useRef<HTMLCanvasElement>(null), lens = useRef<Lens>(undefined), goal = useRef<Lens>(undefined), size = useRef<P2>([1, 1]), hover = useRef(''), [over, setOver] = useState(''), [here, setHere] = useState(''), [way, setWay] = useState(''), [shown, setShown] = useState<Shown>(loadShown), live = useRef(shown), step = useRef<Partial<Record<Kind, number>>>({}), aim = useRef(false), s = sim.current, city = s?.map, names = useMemo(() => (city ? streetLabels(city.streets) : []), [city])
  live.current = shown
  const act = useRef({ onBack, onResume }); act.current = { onBack, onResume }
  const go = (f: (l: Lens, w: number, h: number) => Lens) => { if (goal.current) goal.current = f(goal.current, ...size.current) }
  const zoom = (k: number) => go((l, w, h) => zoomAt(l, k, 0, 0, w, h)), show = (x: number, y: number, z = 3) => go((l, w, h) => hold({ x, y, z: Math.max(l.z, minZoom(w, h) * z) }, w, h))
  const point = (id: string) => { hover.current = id; setOver(id) }
  const toggle = (k: Kind) => { const n = { ...shown, [k]: !shown[k] }; setShown(n); try { localStorage.setItem(STORE, JSON.stringify(n)) } catch { /* private mode */ } }
  /** Steps through the shops of a kind, nearest first. */
  const next = (k: Kind, d: number) => { if (!s || !city) return; const v = s.view(), i = cycle(city.pois, k, [v.x, v.y], step.current[k] ?? -1, d); if (i < 0) return; step.current[k] = i; if (!shown[k]) toggle(k); point(`poi${i}`); show(city.pois[i][0], city.pois[i][1], 5) }
  const mark = (x?: number, y?: number, name?: string) => { s?.mark(x, y, name); const w = s?.game.waypoint; setWay(w ? w.name || 'Megjelölt pont' : '') }
  /** What a click on the map means: a mark at the thing under the pointer, or no mark when the old one is hit. */
  const press = useRef((_: P2, __ = 16) => {}); press.current = ([px, py], near = 16) => {
    const L = lens.current; if (!L || !s || !city) return; const x = L.x + px / L.z, y = L.y - py / L.z, w = s.game.waypoint; if (w && Math.hypot(w.x - x, w.y - y) * L.z < near) { mark(); return }
    const l = s.places.find((q) => q.id === hover.current), p = hover.current.startsWith('poi') ? city.pois[+hover.current.slice(3)] : undefined, b = s.world.bounds
    if (l) mark(l.x, l.y, game.found.includes(l.id) ? l.name : 'Ismeretlen hely'); else if (p) mark(p[0], p[1], p[2]); else if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) mark(x, y); else sfx('back')
  }
  useEffect(() => { const w = s?.game.waypoint; setWay(w ? w.name || 'Megjelölt pont' : '') }, [s])
  useEffect(() => {
    if (!s || !city) return; const c = ref.current!, g = c.getContext('2d')!; let raf = 0, last = '', moved = 0, lastTap = 0; const touch = new Map<number, P2>(), still = matchMedia('(prefers-reduced-motion: reduce)').matches; let onMap: { id: string; x: number; y: number }[] = []
    const loop = () => {
      raf = requestAnimationFrame(loop); const d = Math.min(2, devicePixelRatio), cw = c.clientWidth, ch = c.clientHeight; if (!cw || !ch) return; const v = s.view()
      if (size.current[0] !== cw || size.current[1] !== ch) { size.current = [cw, ch]; const l = goal.current ?? { x: v.x, y: v.y, z: minZoom(cw, ch) * 2.4 }; goal.current = hold(l, cw, ch); lens.current ??= { ...goal.current, z: goal.current.z * (still ? 1 : 0.8) } }
      const L = lens.current!, G = goal.current!, e = still ? 1 : 0.22; L.x += (G.x - L.x) * e; L.y += (G.y - L.y) * e; L.z *= (G.z / L.z) ** e
      const w = v.waypoint, key = [L.x.toFixed(2), L.y.toFixed(2), L.z.toFixed(3), cw, ch, d, hover.current, v.x.toFixed(1), v.y.toFixed(1), v.yaw.toFixed(2), w?.x, w?.y, aim.current, KINDS.map((k) => +live.current[k]).join(''), document.fonts.status].join(); if (key === last) return; last = key
      if (c.width !== Math.round(cw * d) || c.height !== Math.round(ch * d)) { c.width = Math.round(cw * d); c.height = Math.round(ch * d) }
      const at = (x: number, y: number): P2 => [cw / 2 + (x - L.x) * L.z, ch / 2 - (y - L.y) * L.z], inside = ([x, y]: P2, m = 20) => x > -m && y > -m && x < cw + m && y < ch + m
      g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = PAPER.land; g.fillRect(0, 0, cw, ch); g.save(); g.translate(...at(0, 0)); g.scale(L.z, L.z); paint(g, city, 1 / L.z); g.restore()
      const taken: [number, number, number, number][] = [], room = (x: number, y: number, w: number, h: number) => { if (taken.some((t) => Math.abs(t[0] - x) < t[2] + w && Math.abs(t[1] - y) < t[3] + h)) return false; taken.push([x, y, w, h]); return true }
      const font = (px: number) => { g.font = `700 ${px}px 'Archivo Variable', sans-serif` }, text = (t: string, px: number, col: string, halo: string, x = 0, y = 0) => { font(px); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * 0.3; g.strokeStyle = halo; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y) }
      const R = 14, places = s.places.map((l) => ({ l, on: game.found.includes(l.id), p: at(l.x, l.y) })); for (const { p } of places) taken.push([...p, R + 3, R + 3])
      for (const { l, on, p } of places) if (on) { font(15); const w = g.measureText(l.name).width / 2 + 4; if (l.id === hover.current || room(p[0], p[1] + R + 13, w, 9)) text(l.name, 15, '#fff', '#23262d', p[0], p[1] + R + 13) }
      for (const n of names) { font(13); const w = g.measureText(n.name).width; if (w > n.len * L.z * 0.95) continue; const [x, y] = at(n.x, n.y), bw = (Math.abs(Math.cos(n.a)) * w) / 2 + 7, bh = (Math.abs(Math.sin(n.a)) * w) / 2 + 7; if (!inside([x, y], w) || !room(x, y, bw, bh)) continue; g.save(); g.translate(x, y); g.rotate(n.a); text(n.name, 13, '#3a3d45', '#fff'); g.restore() }
      // shops and services appear as soon as there is room for them, their names only from close up
      const r = Math.min(11, 5 + L.z * 1.2), list = city.pois.map((q, i) => ({ q, i, id: `poi${i}`, p: at(q[0], q[1]) })).filter(({ q, p, id }) => (live.current[q[3]] || id === hover.current) && inside(p)), drawn = list.filter(({ p, id }) => id === hover.current || room(p[0], p[1], r + 1, r + 1))
      onMap = drawn.map(({ id, q }) => ({ id, x: q[0], y: q[1] })); if (L.z > 3.4) for (const { q, p, id } of drawn) if (id !== hover.current) { font(12); const w = g.measureText(q[2]).width / 2 + 3; if (room(p[0], p[1] + r + 9, w, 7)) text(q[2], 12, '#23262d', '#fff', p[0], p[1] + r + 9) }
      const T = s.game.route; if (T) { route(g, T.points.map((p) => at(...p)), 5); T.points.slice(1).forEach((p, i) => gate(g, ...at(...p), 11, i + 1, i + 1 === game.next)) } else if (v.way.length > 1) route(g, v.way.map((p) => at(...p)), 5)
      for (const { q, p, id } of drawn) if (id !== hover.current) shop(g, ...p, r, q[3])
      for (const { l, on, p } of places) if (l.id !== hover.current) blip(g, ...p, R, l.id, on); const H = places.find(({ l }) => l.id === hover.current), Q = drawn.find(({ id }) => id === hover.current)
      const me = at(v.x, v.y); g.beginPath(); g.arc(...me, 22, 0, 7); g.fillStyle = 'rgb(35 38 45 / .28)'; g.fill(); arrow(g, ...me, -v.yaw, 12); if (w) pin(g, ...at(w.x, w.y), 11)
      if (H) { blip(g, ...H.p, R * 1.3, H.l.id, H.on); text(H.on ? H.l.name : 'Ismeretlen hely', 15, '#fff', '#23262d', H.p[0], H.p[1] + R + 17) } if (Q) { shop(g, ...Q.p, Math.max(12, r * 1.25), Q.q[3]); text(Q.q[2], 15, '#fff', '#23262d', Q.p[0], Q.p[1] + 27) }
      if (aim.current) { g.strokeStyle = '#23262d'; g.lineWidth = 2; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(cw / 2 + a * 8, ch / 2 + b * 8); g.lineTo(cw / 2 + a * 24, ch / 2 + b * 24) } g.stroke() }
    }
    raf = requestAnimationFrame(loop)
    /** Finds what is at a point of the screen, given from its centre, and names the street there. */
    const look = ([x, y]: P2, reach = 18) => {
      const L = lens.current; if (!L) return; let id = '', b = reach; for (const l of [...onMap, ...s.places]) { const q = Math.hypot((l.x - L.x) * L.z - x, -(l.y - L.y) * L.z - y); if (q < b) { b = q; id = l.id } } if (id !== hover.current) point(id)
      const X = L.x + x / L.z, Y = L.y - y / L.z, v = s.view(); setHere(`${s.placeName(X, Y) || 'Belváros'}, ${metres(Math.hypot(X - v.x, Y - v.y))} tőled`)
    }
    const rel = (e: MouseEvent): P2 => { const b = c.getBoundingClientRect(); return [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2] }
    const wheel = (e: WheelEvent) => { e.preventDefault(); aim.current = false; go((l, w, h) => zoomAt(l, Math.exp(-Math.max(-160, Math.min(160, e.deltaMode ? e.deltaY * 33 : e.deltaY)) * 0.0032), ...rel(e), w, h)) }
    const down = (e: PointerEvent) => { if (!touch.size) moved = 0; touch.set(e.pointerId, rel(e)); if (touch.size > 1) moved = 99; c.setPointerCapture(e.pointerId); aim.current = false }
    const up = (e: PointerEvent) => {
      const had = touch.delete(e.pointerId); if (!had || e.type === 'pointercancel' || touch.size || moved > 5) return
      if (e.timeStamp - lastTap < 350) return; lastTap = e.timeStamp; const finger = e.pointerType === 'touch'; look(rel(e), finger ? 26 : 18); press.current(rel(e), finger ? 26 : 16) // the second half of a double click must not take the mark away again
    }
    const move = (e: PointerEvent) => {
      const old = touch.get(e.pointerId), now = rel(e); if (!old) { look(now); return }
      const other = [...touch].find(([id]) => id !== e.pointerId)?.[1]; touch.set(e.pointerId, now); const dx = now[0] - old[0], dy = now[1] - old[1]; moved += Math.hypot(dx, dy); if (moved <= 5) return
      if (other) { const m = (a: P2): P2 => [(a[0] + other[0]) / 2, (a[1] + other[1]) / 2], k = Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(1, Math.hypot(old[0] - other[0], old[1] - other[1])); go((l, w, h) => zoomAt(l, k, ...m(now), w, h)) }
      const part = other ? 0.5 : 1; go((l, w, h) => hold({ ...l, x: l.x - (dx * part) / l.z, y: l.y + (dy * part) / l.z }, w, h)); lens.current = { ...goal.current! }
    }
    const keys = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) { sfx('back'); act.current.onBack(); return } if (e.code === 'KeyM' && !e.repeat) { act.current.onResume(); return }
      const p = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, P2>)[e.code]; if (p) { e.preventDefault(); aim.current = true; go((l, w, h) => hold({ ...l, x: l.x + (p[0] * 60) / l.z, y: l.y + (p[1] * 60) / l.z }, w, h)); requestAnimationFrame(() => look([0, 0])) }
      if (e.key === '+' || e.key === '-') zoom(e.key === '+' ? 1.4 : 1 / 1.4); if (e.code === 'Delete' && !e.repeat) mark()
      if (e.code === 'Enter' && !e.repeat && !(e.target instanceof HTMLButtonElement)) { aim.current = true; look([0, 0]); press.current([0, 0]) }
    }
    const menu = (e: Event) => e.preventDefault()
    c.addEventListener('wheel', wheel, { passive: false }); c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('contextmenu', menu); window.addEventListener('keydown', keys)
    return () => { cancelAnimationFrame(raf); c.removeEventListener('wheel', wheel); c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.removeEventListener('contextmenu', menu); window.removeEventListener('keydown', keys) }
  }, [s, city, game, names])
  const found = game.found.length, all = s?.places.length ?? 0, left = way && s ? s.view().left : 0
  return (
    <section className="map" role="dialog" aria-label="Térkép">
      <canvas ref={ref} data-over={Boolean(over)} role="img" aria-label="A bejárható terület térképe" />
      <aside className="legend">
        <h2>Térkép</h2>
        {way && <div className="way"><i style={{ background: WAY }} /><p><b>{way}</b><span>{metres(left)} gyalog</span></p><button onClick={() => { sfx('back'); mark() }}>Törlés</button></div>}
        <ul className="kinds">{city && KINDS.map((k) => <li key={k}>
          <button aria-pressed={shown[k]} data-on={shown[k]} onClick={() => { sfx('select'); toggle(k) }}><i style={{ background: GROUPS[k].color }}><svg viewBox="-14 -14 28 28" aria-hidden="true"><path fillRule="evenodd" d={groupPath(k)} /></svg></i>{GROUPS[k].name}</button>
          <button className="turn" aria-label={`${GROUPS[k].name}: előző`} onClick={() => { sfx('select'); next(k, -1) }}>‹</button><button className="turn" aria-label={`${GROUPS[k].name}: következő`} onClick={() => { sfx('select'); next(k, 1) }}>›</button></li>)}</ul>
        <p><b>{found}</b> / {all} hely felfedezve</p>
        <ul>{s?.places.map((l) => { const on = game.found.includes(l.id); return <li key={l.id}><button data-on={on} onClick={() => { sfx('select'); point(l.id); show(l.x, l.y) }}><i style={{ background: on ? kindOf(l.id)[1] : undefined }}>{on ? <svg viewBox="-14 -14 28 28" aria-hidden="true"><path fillRule="evenodd" d={signPath(l.id)} /></svg> : '?'}</i>{on ? l.name : 'Ismeretlen hely'}</button></li> })}</ul>
        <button className="btn" onClick={() => { sfx('back'); onBack() }}>Vissza</button>
        <p className="note">Térképadatok: © OpenStreetMap közreműködők</p>
      </aside>
      <div className="zoom"><button aria-label="Nagyítás" onClick={() => zoom(1.7)}>+</button><button aria-label="Kicsinyítés" onClick={() => zoom(1 / 1.7)}>−</button><button aria-label="Ugrás hozzám" onClick={() => { const v = s?.view(); if (v) { point(''); show(v.x, v.y) } }}><svg viewBox="-14 -14 28 28" aria-hidden="true"><path d="M0-11 8 9 0 5l-8 4z" /></svg></button></div>
      <p className="hint">{here && <strong>{here}</strong>}<span><kbd>görgő</kbd> nagyítás</span><span><kbd>húzás</kbd> mozgatás</span><span><kbd>kattintás</kbd> útpont</span><span><kbd>M</kbd> játék</span><span><kbd>Esc</kbd> vissza</span></p>
    </section>
  )
}
