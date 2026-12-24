import { useEffect, useRef, useState } from 'react'
import { ROUTES, loadProgress } from '../sim/game'
import type { Settings } from '../sim/types'
import { Menu } from '../ui/Menu'
import { Options } from '../ui/Options'
import { Routes } from '../ui/Routes'
import { sfx } from '../ui/sfx'
const PLACES = 12
/** The background behaves like a gaze: moving the mouse turns your head across a wide view rendered by the simulator itself. */
export function Landing({ leaving, settings, onChange, onPlay, onCredits }: { leaving: boolean; settings: Settings; onChange(s: Settings): void; onPlay(route?: string): void; onCredits(): void }) {
  const view = useRef<HTMLDivElement>(null), [open, setOpen] = useState<'' | 'routes' | 'options'>(''), [done] = useState(loadProgress), times = ROUTES.filter((r) => done.best[r.id]).length
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let raf = 0, tx = 0, ty = 0, x = 0, y = 0
    const move = (e: PointerEvent) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1 }
    const loop = (t: number) => { raf = requestAnimationFrame(loop); const s = t / 1000; x += (tx * 0.8 + Math.sin(s * 0.11) * 0.2 - x) * 0.028; y += (ty * 0.8 + Math.sin(s * 0.17) * 0.2 - y) * 0.028; view.current?.style.setProperty('transform', `translate3d(${(-x * 4.6).toFixed(3)}%,${(-y * 2.4).toFixed(3)}%,0)`) }
    if (!still) { window.addEventListener('pointermove', move); raf = requestAnimationFrame(loop) }
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', move) }
  }, [])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Escape' && open) { sfx('back'); setOpen('') } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [open])
  return (
    <main className="landing" data-leaving={leaving} data-open={Boolean(open)}>
      <div className="landing-view"><div ref={view}><img src="/preview/landing.jpg" alt="" draggable={false} /></div></div>
      <div className="front">
        <h1 className="brand">VENDORDEB</h1>
        <p className="sub">Debrecen. A te szemszögedből.</p>
        <Menu label="Főmenü" disabled={leaving} items={[
          { id: 'play', label: 'PLAY', note: done.found.length ? `${done.found.length} / ${PLACES} hely felfedezve` : 'Fedezd fel a várost', run: () => onPlay() },
          { id: 'race', label: 'Időfutam', note: times ? `${times} / ${ROUTES.length} pályán van időd` : `${ROUTES.length} pálya`, open: open === 'routes', run: () => setOpen((o) => (o === 'routes' ? '' : 'routes')) },
          { id: 'opt', label: 'Beállítások', open: open === 'options', run: () => setOpen((o) => (o === 'options' ? '' : 'options')) },
          { id: 'src', label: 'Források', run: onCredits },
        ]} />
      </div>
      {open === 'routes' && <Routes onPick={onPlay} />}
      {open === 'options' && <Options settings={settings} onChange={onChange} />}
      <footer><span><kbd>↑</kbd><kbd>↓</kbd> választás</span><span><kbd>Enter</kbd> indítás</span><span className="need">Egér és billentyűzet kell hozzá.</span></footer>
    </main>
  )
}
