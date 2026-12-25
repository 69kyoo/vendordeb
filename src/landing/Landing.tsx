import { useEffect, useRef, useState } from 'react'
import { ROUTES, loadProgress } from '../sim/game'
import type { Settings } from '../sim/types'
import { Icon, Logo } from '../ui/Logo'
import { Options } from '../ui/Options'
import { Routes } from '../ui/Routes'
import { sfx } from '../ui/sfx'
const PLACES = 16
type Open = '' | 'routes' | 'options'
/** Main menu. Behind it the loaded game plays itself; where it is not loaded yet (phones, a failed start) a picture rendered by the game stands in. */
export function Landing({ alive, leaving, settings, onChange, onPlay, onCredits }: { alive: boolean; leaving: boolean; settings: Settings; onChange(s: Settings): void; onPlay(route?: string): void; onCredits(): void }) {
  const view = useRef<HTMLDivElement>(null), logo = useRef<HTMLDivElement>(null), nav = useRef<HTMLElement>(null), quiet = useRef(true), [open, setOpen] = useState<Open>(''), [done] = useState(loadProgress), times = ROUTES.filter((r) => done.best[r.id]).length
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let raf = 0, tx = 0, ty = 0, x = 0, y = 0
    const move = (e: PointerEvent) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1 }
    const loop = (t: number) => { raf = requestAnimationFrame(loop); const s = t / 1000; x += (tx * 0.8 + Math.sin(s * 0.11) * 0.2 - x) * 0.04; y += (ty * 0.8 + Math.sin(s * 0.17) * 0.2 - y) * 0.04; view.current?.style.setProperty('transform', `translate3d(${(-x * 1.6).toFixed(3)}%,${(-y * 1.2).toFixed(3)}%,0)`); logo.current?.style.setProperty('transform', `translate3d(${(x * 7).toFixed(2)}px,${(y * 5 + Math.sin(s * 1.1) * 4).toFixed(2)}px,0)`) }
    if (!still) { window.addEventListener('pointermove', move); raf = requestAnimationFrame(loop) }
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', move) }
  }, [])
  useEffect(() => { nav.current?.querySelector('button')?.focus({ preventScroll: true }); quiet.current = false }, [])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Escape' && open) { sfx('back'); setOpen('') } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [open])
  const key = (e: React.KeyboardEvent) => {
    const d = ['ArrowDown', 'ArrowRight', 's'].includes(e.key) ? 1 : ['ArrowUp', 'ArrowLeft', 'w'].includes(e.key) ? -1 : 0; if (!d) return
    e.preventDefault(); const l = [...nav.current!.querySelectorAll('button')], i = l.indexOf(document.activeElement as HTMLButtonElement); l[(i + d + l.length) % l.length].focus()
  }
  const button = (run: () => void) => ({ disabled: leaving, onFocus: () => { if (!quiet.current) sfx('move') }, onClick: () => { sfx('select'); run() } }), toggle = (p: Open) => () => setOpen(open === p ? '' : p)
  return (
    <main className="landing" data-alive={alive} data-leaving={leaving} data-open={Boolean(open)}>
      {!alive && <div className="landing-view"><div ref={view}><img src="/preview/landing.jpg" alt="" draggable={false} /></div></div>}
      <div className="front">
        <h1 aria-label="VENDORDEB"><div ref={logo}><Logo /></div></h1>
        <nav ref={nav} onKeyDown={key} aria-label="Főmenü">
          <div className="start"><i className="burst" /><button className="btn gold" {...button(() => onPlay())}><Icon n="play" /><span>Játék indítása</span></button><i className="burst" /></div>
          <button className="btn" aria-expanded={open === 'routes'} {...button(toggle('routes'))}><Icon n="flag" /><span>Időfutam</span></button>
          <button className="btn" aria-expanded={open === 'options'} {...button(toggle('options'))}><Icon n="gear" /><span>Beállítások</span></button>
        </nav>
      </div>
      {open && <div className="sheet-wrap" onClick={(e) => { if (e.target === e.currentTarget) setOpen('') }}><div className="dialog" role="dialog" aria-label={open === 'routes' ? 'Időfutam' : 'Beállítások'}><button className="shut" aria-label="Bezárás" onClick={() => { sfx('back'); setOpen('') }}>×</button>{open === 'routes' ? <Routes onPick={onPlay} /> : <><h2>Beállítások</h2><Options settings={settings} onChange={onChange} /></>}</div></div>}
      <footer>
        <div className="chip"><svg className="skyline" viewBox="0 0 120 70" aria-hidden="true"><path d="M8 70V36h3V26q0-9 9-11V4h2v11q9 2 9 11v10h3v8l26-14 26 14v-8h3V26q0-9 9-11V4h2v11q9 2 9 11v10h3v34Z" /></svg><Icon n="pin" /><p><b>Nagytemplom</b><span>Debrecen</span></p></div>
        {(done.found.length > 0 || times > 0) && <p className="tally">{done.found.length} / {PLACES} hely, {times} / {ROUTES.length} futam</p>}
        <p className="need">Egér és billentyűzet kell hozzá.</p>
        <button className="text" onClick={onCredits}>Források</button>
      </footer>
    </main>
  )
}
