import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { Simulator } from '../sim/Simulator'
import type { GameView } from '../sim/game'
import type { P2 } from '../sim/types'
import { arrow, blip, gate, hold, kindOf, minZoom, paint, PAPER, route, signPath, streetLabels, zoomAt, type Lens } from './atlas'
import { sfx } from './sfx'

/** The map of the pause menu: drag to move, wheel to zoom. The game stands still behind it. */
export function MapScreen({ sim, game, onBack, onResume }: { sim: RefObject<Simulator | null>; game: GameView; onBack(): void; onResume(): void }) {
  const ref = useRef<HTMLCanvasElement>(null), lens = useRef<Lens>(undefined), goal = useRef<Lens>(undefined), size = useRef<P2>([1, 1]), hover = useRef(''), [over, setOver] = useState(''), s = sim.current, city = s?.map, names = useMemo(() => (city ? streetLabels(city.streets) : []), [city])
  const act = useRef({ onBack, onResume }); act.current = { onBack, onResume }
  const go = (f: (l: Lens, w: number, h: number) => Lens) => { if (goal.current) goal.current = f(goal.current, ...size.current) }
  const zoom = (k: number) => go((l, w, h) => zoomAt(l, k, 0, 0, w, h)), show = (x: number, y: number) => { hover.current = ''; go((l, w, h) => hold({ x, y, z: Math.max(l.z, minZoom(w, h) * 3) }, w, h)) }
  useEffect(() => {
    if (!s || !city) return; const c = ref.current!, g = c.getContext('2d')!; let raf = 0, last = '', drag: P2 | undefined; const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const loop = () => {
      raf = requestAnimationFrame(loop); const d = Math.min(2, devicePixelRatio), cw = c.clientWidth, ch = c.clientHeight; if (!cw || !ch) return; const v = s.view()
      if (size.current[0] !== cw || size.current[1] !== ch) { size.current = [cw, ch]; const l = goal.current ?? { x: v.x, y: v.y, z: minZoom(cw, ch) * 1.9 }; goal.current = hold(l, cw, ch); lens.current ??= { ...goal.current, z: goal.current.z * (still ? 1 : 0.8) } }
      const L = lens.current!, G = goal.current!, e = still ? 1 : 0.22; L.x += (G.x - L.x) * e; L.y += (G.y - L.y) * e; L.z *= (G.z / L.z) ** e
      const key = [L.x.toFixed(2), L.y.toFixed(2), L.z.toFixed(3), cw, ch, d, hover.current, v.x.toFixed(1), v.y.toFixed(1), v.yaw.toFixed(2), document.fonts.status].join(); if (key === last) return; last = key
      if (c.width !== Math.round(cw * d) || c.height !== Math.round(ch * d)) { c.width = Math.round(cw * d); c.height = Math.round(ch * d) }
      const at = (x: number, y: number): P2 => [cw / 2 + (x - L.x) * L.z, ch / 2 - (y - L.y) * L.z]
      g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = PAPER.land; g.fillRect(0, 0, cw, ch); g.save(); g.translate(...at(0, 0)); g.scale(L.z, L.z); paint(g, city, 1 / L.z); g.restore()
      const taken: [number, number, number, number][] = [], room = (x: number, y: number, w: number, h: number) => { if (taken.some((t) => Math.abs(t[0] - x) < t[2] + w && Math.abs(t[1] - y) < t[3] + h)) return false; taken.push([x, y, w, h]); return true }
      const text = (t: string, px: number, col: string, halo: string, x = 0, y = 0) => { g.font = `700 ${px}px 'Archivo Variable', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * 0.3; g.strokeStyle = halo; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y) }
      const R = 14, places = s.places.map((l) => ({ l, on: game.found.includes(l.id), p: at(l.x, l.y) })); for (const { p } of places) taken.push([...p, R + 3, R + 3])
      for (const { l, on, p } of places) if (on) { g.font = `700 15px 'Archivo Variable', sans-serif`; const w = g.measureText(l.name).width / 2 + 4; if (l.id === hover.current || room(p[0], p[1] + R + 13, w, 9)) text(l.name, 15, '#fff', '#23262d', p[0], p[1] + R + 13) }
      for (const n of names) { g.font = `700 13px 'Archivo Variable', sans-serif`; const w = g.measureText(n.name).width; if (w > n.len * L.z * 0.95) continue; const [x, y] = at(n.x, n.y), bw = (Math.abs(Math.cos(n.a)) * w) / 2 + 7, bh = (Math.abs(Math.sin(n.a)) * w) / 2 + 7; if (x < -w || x > cw + w || y < -w || y > ch + w || !room(x, y, bw, bh)) continue; g.save(); g.translate(x, y); g.rotate(n.a); text(n.name, 13, '#3a3d45', '#fff'); g.restore() }
      const T = s.game.route; if (T) { route(g, T.points.map((p) => at(...p)), 5); T.points.slice(1).forEach((p, i) => gate(g, ...at(...p), 11, i + 1, i + 1 === game.next)) }
      for (const { l, on, p } of places) if (l.id !== hover.current) blip(g, ...p, R, l.id, on); const H = places.find(({ l }) => l.id === hover.current); if (H) { blip(g, ...H.p, R * 1.3, H.l.id, H.on); text(H.on ? H.l.name : 'Ismeretlen hely', 15, '#fff', '#23262d', H.p[0], H.p[1] + R + 17) }
      const me = at(v.x, v.y); g.beginPath(); g.arc(...me, 22, 0, 7); g.fillStyle = 'rgb(35 38 45 / .28)'; g.fill(); arrow(g, ...me, -v.yaw, 12)
    }
    raf = requestAnimationFrame(loop)
    const rel = (e: MouseEvent): P2 => { const b = c.getBoundingClientRect(); return [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2] }
    const wheel = (e: WheelEvent) => { e.preventDefault(); go((l, w, h) => zoomAt(l, Math.exp(-Math.max(-160, Math.min(160, e.deltaMode ? e.deltaY * 33 : e.deltaY)) * 0.0022), ...rel(e), w, h)) }
    const down = (e: PointerEvent) => { drag = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId) }, up = () => { drag = undefined }
    const move = (e: PointerEvent) => {
      if (drag) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; go((l, w, h) => hold({ ...l, x: l.x - dx / l.z, y: l.y + dy / l.z }, w, h)); lens.current = { ...goal.current! }; return }
      const L = lens.current; if (!L) return; const [x, y] = rel(e); let id = '', b = 18; for (const l of s.places) { const q = Math.hypot((l.x - L.x) * L.z - x, -(l.y - L.y) * L.z - y); if (q < b) { b = q; id = l.id } } if (id !== hover.current) { hover.current = id; setOver(id) }
    }
    const keys = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) { sfx('back'); act.current.onBack(); return } if (e.code === 'KeyM' && !e.repeat) { act.current.onResume(); return }
      const p = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, P2>)[e.code]; if (p) { e.preventDefault(); go((l, w, h) => hold({ ...l, x: l.x + (p[0] * 90) / l.z, y: l.y + (p[1] * 90) / l.z }, w, h)) }
      if (e.key === '+' || e.key === '-') zoom(e.key === '+' ? 1.3 : 1 / 1.3)
    }
    c.addEventListener('wheel', wheel, { passive: false }); c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); window.addEventListener('keydown', keys)
    return () => { cancelAnimationFrame(raf); c.removeEventListener('wheel', wheel); c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); window.removeEventListener('keydown', keys) }
  }, [s, city, game, names])
  const found = game.found.length, all = s?.places.length ?? 0
  return (
    <section className="map" role="dialog" aria-label="Térkép">
      <canvas ref={ref} data-over={Boolean(over)} role="img" aria-label="A bejárható terület térképe" />
      <aside className="legend">
        <h2>Térkép</h2><p><b>{found}</b> / {all} hely felfedezve</p>
        <ul>{s?.places.map((l) => { const on = game.found.includes(l.id); return <li key={l.id}><button data-on={on} onClick={() => { sfx('select'); show(l.x, l.y) }}><i style={{ background: on ? kindOf(l.id)[1] : undefined }}>{on ? <svg viewBox="-14 -14 28 28" aria-hidden="true"><path fillRule="evenodd" d={signPath(l.id)} /></svg> : '?'}</i>{on ? l.name : 'Ismeretlen hely'}</button></li> })}</ul>
        <button className="btn" onClick={() => { sfx('back'); onBack() }}>Vissza</button>
        <p className="note">Térképadatok: © OpenStreetMap közreműködők</p>
      </aside>
      <div className="zoom"><button aria-label="Nagyítás" onClick={() => zoom(1.5)}>+</button><button aria-label="Kicsinyítés" onClick={() => zoom(1 / 1.5)}>−</button><button aria-label="Ugrás hozzám" onClick={() => { const v = s?.view(); if (v) show(v.x, v.y) }}><svg viewBox="-14 -14 28 28" aria-hidden="true"><path d="M0-11 8 9 0 5l-8 4z" /></svg></button></div>
      <p className="hint"><span><kbd>görgő</kbd> nagyítás</span><span><kbd>húzás</kbd> mozgatás</span><span><kbd>M</kbd> játék</span><span><kbd>Esc</kbd> vissza</span></p>
    </section>
  )
}
