import { useEffect, useRef, type RefObject } from 'react'
import type { Simulator } from '../sim/Simulator'
import type { GameView } from '../sim/game'
import type { P2 } from '../sim/types'
import { arrow, bitmap, blip, gate, INK, PAPER, pin, route, shop, TILE } from './atlas'
/** Steps of the radar key: normal, close with shops, and a large one that looks far ahead. */
export type Reach = 'normal' | 'near' | 'wide'
export const REACH: Reach[] = ['normal', 'wide', 'near']
const METRES = { normal: 118, near: 62, wide: 290 }

/** The map in the corner: turns with the runner, who stands a little below the middle so that more is seen of what lies ahead. */
export function Radar({ sim, game, zoom }: { sim: RefObject<Simulator | null>; game: GameView; zoom: Reach }) {
  const ref = useRef<HTMLCanvasElement>(null), live = useRef(game), level = useRef(zoom); live.current = game; level.current = zoom
  useEffect(() => {
    let raf = 0, reach = 0; const c = ref.current!, g = c.getContext('2d')!
    const loop = () => {
      raf = requestAnimationFrame(loop); const s = sim.current; if (!s?.map) return
      const d = Math.min(2, devicePixelRatio), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (!w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
      const v = s.view(), G = live.current, want = METRES[level.current] + 6 * Math.min(8, v.speed); reach += (want - reach) * (reach ? 0.1 : 1)
      const z = w / reach, ox = w / 2, oy = h * 0.62, C = Math.cos(v.yaw), D = Math.sin(v.yaw), at = (x: number, y: number): P2 => { const dx = (x - v.x) * z, dy = -(y - v.y) * z; return [ox + dx * C - dy * D, oy + dx * D + dy * C] }
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = PAPER.land; g.fillRect(0, 0, w, h); g.save(); g.translate(ox, oy); g.rotate(v.yaw); g.scale(z / TILE.s, z / TILE.s); g.drawImage(bitmap(s.map), -(v.x - TILE.x0) * TILE.s, -(TILE.y1 - v.y) * TILE.s); g.restore()
      const r = level.current === 'wide' ? h * 0.042 : h * 0.062, m = r * 1.5
      /** Slides a point along the line to the runner until it is inside the frame. */
      const rim = ([a, b]: P2): [P2, boolean] => { const p = a - ox, q = b - oy, k = Math.min(1, p ? (p > 0 ? w - m - ox : ox - m) / Math.abs(p) : 1, q ? (q > 0 ? h - m - oy : oy - m) / Math.abs(q) : 1); return [[ox + p * k, oy + q * k], k < 1] }
      const R = G.mode === 'count' || G.mode === 'run' ? s.game.route : undefined
      if (R) { const next = R.points.slice(G.next, G.next + 3); route(g, [[ox, oy] as P2, ...next.map((p) => at(...p))], r * 0.5); next.map((p, i) => [rim(at(...p)), i] as const).reverse().forEach(([[p, off], i]) => { if (!off || !i) gate(g, ...p, r * (i ? 0.85 : 1.1), G.next + i, !i) }) }
      else {
        if (v.way.length > 1) route(g, v.way.map((p) => at(...p)), r * 0.5)
        if (level.current === 'near') for (const [x, y, , k] of s.map.pois) if (Math.abs(x - v.x) + Math.abs(y - v.y) < 90) { const [p, off] = rim(at(x, y)); if (!off) shop(g, ...p, r * 0.72, k) }
        for (const l of s.places) { const goal = v.target?.x === l.x && v.target.y === l.y, [p, off] = rim(at(l.x, l.y)); if (!off || goal) blip(g, ...p, r, l.id, G.found.includes(l.id)) }
        if (v.parked) { const [[a, b], off] = rim(at(...v.parked)); if (!off) { g.beginPath(); g.roundRect(a - r * 0.42, b - r * 0.7, r * 0.84, r * 1.4, r * 0.3); g.fillStyle = '#c8241c'; g.fill(); g.lineWidth = r * 0.16; g.strokeStyle = '#fff'; g.stroke() } }
        if (v.waypoint) pin(g, ...rim(at(v.waypoint.x, v.waypoint.y))[0], r)
      }
      const [n] = rim(at(v.x, v.y + 1e4)); g.beginPath(); g.arc(...n, r * 0.82, 0, 7); g.fillStyle = INK; g.fill(); g.fillStyle = '#fff'; g.font = `800 ${r * 1.15}px 'Archivo Variable', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('É', n[0], n[1] + r * 0.06)
      arrow(g, ox, oy, 0, h * 0.062)
    }
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf)
  }, [sim])
  return <canvas className="radar" ref={ref} aria-hidden="true" />
}
