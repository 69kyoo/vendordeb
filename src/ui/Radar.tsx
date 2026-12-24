import { useEffect, useRef, type RefObject } from 'react'
import type { Simulator } from '../sim/Simulator'
import type { GameView } from '../sim/game'
import type { CityData, P2 } from '../sim/types'
const S = 3, X0 = -345, Y1 = 345, W = 690, H = 760
let plan: { city: CityData; c: HTMLCanvasElement } | undefined
/** The city plan, drawn once from the same map data that the 3D city is built from. */
function drawn(city: CityData) {
  if (plan?.city === city) return plan.c
  const c = document.createElement('canvas'); c.width = W * S; c.height = H * S; const g = c.getContext('2d')!; g.fillStyle = '#1b2b28'; g.fillRect(0, 0, c.width, c.height)
  const path = (rings: P2[][]) => { g.beginPath(); for (const r of rings) { r.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, (x - X0) * S, (Y1 - y) * S)); g.closePath() } }, fill = (polys: P2[][][] | undefined, col: string) => { g.fillStyle = col; for (const p of polys ?? []) { path(p); g.fill('evenodd') } }
  const R = city.regions; fill(R.grass, '#2f4a35'); fill(R.road, '#43534f'); fill(R.lane, '#3a4a46'); fill(R.foot, '#34443f'); fill(R.walk, '#34443f'); fill(R.square, '#4d5d57'); fill(R.tram, '#5c6a63'); fill(R.water, '#5fa3b8')
  g.strokeStyle = '#93a39b'; g.lineWidth = 0.5 * S; for (const l of city.tracks) { g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, (x - X0) * S, (Y1 - y) * S)); g.stroke() }
  g.lineWidth = 0.35 * S; g.strokeStyle = '#0c1614'; for (const b of city.buildings) { path([b.p, ...(b.holes ?? [])]); g.fillStyle = '#7d8c83'; g.fill('evenodd'); g.stroke() }
  for (const p of [city.church, city.kistemplom]) { path([p]); g.fillStyle = '#f2d98a'; g.fill(); g.stroke() }
  plan = { city, c }; return c
}
const mark = (g: CanvasRenderingContext2D, x: number, y: number, r: number, on: boolean, col = '#ffd35a') => { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.beginPath(); g.rect(-r, -r, 2 * r, 2 * r); g.fillStyle = on ? col : '#0c1614'; g.fill(); g.lineWidth = r * 0.5; g.strokeStyle = on ? '#0c1614' : col; g.stroke(); g.restore() }
const arrow = (g: CanvasRenderingContext2D, k: number) => { g.beginPath(); g.moveTo(0, -1.25 * k); g.lineTo(0.85 * k, k); g.lineTo(0, 0.5 * k); g.lineTo(-0.85 * k, k); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#0c1614'; g.lineWidth = k * 0.28; g.stroke(); g.fill() }
type Props = { sim: RefObject<Simulator | null>; game: GameView }

export function Radar({ sim, game }: Props) {
  const ref = useRef<HTMLCanvasElement>(null), live = useRef(game); live.current = game
  useEffect(() => {
    let raf = 0; const c = ref.current!, g = c.getContext('2d')!
    const loop = () => {
      raf = requestAnimationFrame(loop); const s = sim.current; if (!s?.map) return
      const d = Math.min(2, devicePixelRatio), w = c.clientWidth; if (!w) return; const n = Math.round(w * d); if (c.width !== n) c.width = c.height = n
      const v = s.view(), G = live.current, half = n / 2, z = n / (92 + 4.5 * Math.min(8, v.speed)), at = (x: number, y: number): P2 => { const dx = (x - v.x) * z, dy = -(y - v.y) * z, C = Math.cos(v.yaw), D = Math.sin(v.yaw); return [half + dx * C - dy * D, half + dx * D + dy * C] }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, n, n); g.save(); g.beginPath(); g.arc(half, half, half, 0, 7); g.clip(); g.fillStyle = '#1b2b28'; g.fillRect(0, 0, n, n)
      g.translate(half, half); g.rotate(v.yaw); g.scale(z / S, z / S); g.drawImage(drawn(s.map), -(v.x - X0) * S, -(Y1 - v.y) * S); g.restore()
      const route = G.mode === 'count' || G.mode === 'run' ? s.game.route : undefined, r = n * 0.03, rim = half - r * 2
      const pin = (x: number, y: number, on: boolean, always = false, k = 1) => { let [a, b] = at(x, y); const u = a - half, q = b - half, l = Math.hypot(u, q); if (l > rim) { if (!always) return; a = half + (u / l) * rim; b = half + (q / l) * rim } mark(g, a, b, r * k, on) }
      if (route) { g.beginPath(); g.moveTo(half, half); g.strokeStyle = 'rgb(255 211 90 / .75)'; g.lineWidth = r * 0.5; g.save(); g.arc(half, half, half, 0, 7); g.restore(); g.beginPath(); g.moveTo(half, half); route.points.slice(G.next, G.next + 3).forEach((p) => g.lineTo(...at(...p))); g.save(); const clip = new Path2D(); clip.arc(half, half, half, 0, 7); g.clip(clip); g.stroke(); g.restore(); route.points.slice(G.next, G.next + 3).forEach((p, i) => pin(p[0], p[1], i === 0, i === 0, i ? 0.7 : 1.1)) }
      else { for (const l of s.places) pin(l.x, l.y, G.found.includes(l.id), false, 0.85); if (v.target) pin(v.target.x, v.target.y, false, true) }
      const N = at(v.x, v.y + 1), nx = N[0] - half, ny = N[1] - half, nl = Math.hypot(nx, ny) || 1; g.fillStyle = '#f4f0e4'; g.font = `700 ${Math.round(n * 0.075)}px 'Archivo Variable', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('É', half + (nx / nl) * (half - r * 1.9), half + (ny / nl) * (half - r * 1.9))
      g.save(); g.translate(half, half); arrow(g, n * 0.042); g.restore()
    }
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf)
  }, [sim])
  return <canvas className="radar" ref={ref} aria-hidden="true" />
}

/** Full plan of the walkable area. The game keeps running behind it. */
export function BigMap({ sim, game }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let raf = 0; const c = ref.current!, g = c.getContext('2d')!
    const loop = () => {
      raf = requestAnimationFrame(loop); const s = sim.current; if (!s?.map) return
      const d = Math.min(2, devicePixelRatio), h = Math.round(c.clientHeight * d), w = Math.round(c.clientWidth * d); if (!h || !w) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      const v = s.view(), z = h / H, at = (x: number, y: number): P2 => [(x - X0) * z, (Y1 - y) * z]; g.drawImage(drawn(s.map), 0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
      const text = (t: string, x: number, y: number, size: number, col: string) => { g.font = `650 ${size * d}px 'Archivo Variable', sans-serif`; const m = g.measureText(t).width / 2 + 6 * d; x = Math.max(m, Math.min(w - m, x)); g.lineWidth = 4 * d; g.strokeStyle = 'rgb(12 22 20 / .85)'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y) }
      if (s.game.route) { g.strokeStyle = '#ffd35a'; g.lineWidth = 3 * d; g.beginPath(); s.game.route.points.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, ...at(...p))); g.stroke() }
      for (const l of s.places) { const on = game.found.includes(l.id), [x, y] = at(l.x, l.y); mark(g, x, y, 5 * d, on); text(on ? l.name : '?', x, y + 15 * d, 13, on ? '#f4f0e4' : '#ffd35a') }
      g.save(); g.translate(...at(v.x, v.y)); g.rotate(-v.yaw); arrow(g, 9 * d); g.restore()
    }
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf)
  }, [sim, game])
  return (
    <div className="bigmap"><div className="sheet"><canvas ref={ref} style={{ aspectRatio: `${W} / ${H}` }} role="img" aria-label="A bejárható terület térképe" />
      <div className="legend"><h2>Térkép</h2><p><b>{game.found.length}</b> / {sim.current?.places.length ?? 0} hely felfedezve</p><ul>{sim.current?.places.map((l) => <li key={l.id} data-on={game.found.includes(l.id)}>{game.found.includes(l.id) ? l.name : 'Ismeretlen hely'}</li>)}</ul><p className="note"><kbd>M</kbd> bezárás</p><p className="note">Térképadatok: © OpenStreetMap közreműködők</p></div></div></div>
  )
}
