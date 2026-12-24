import { useEffect, useRef } from 'react'
/** The background behaves like a gaze: moving the mouse turns your head across a wide view rendered by the simulator itself. */
export function Landing({ leaving, onPlay, onCredits }: { leaving: boolean; onPlay(): void; onCredits(): void }) {
  const view = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let raf = 0, tx = 0, ty = 0, x = 0, y = 0
    const move = (e: PointerEvent) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1 }
    const loop = (t: number) => { raf = requestAnimationFrame(loop); const s = t / 1000; x += (tx * 0.8 + Math.sin(s * 0.11) * 0.2 - x) * 0.028; y += (ty * 0.8 + Math.sin(s * 0.17) * 0.2 - y) * 0.028; view.current?.style.setProperty('transform', `translate3d(${(-x * 4.6).toFixed(3)}%,${(-y * 2.4).toFixed(3)}%,0)`) }
    if (!still) { window.addEventListener('pointermove', move); raf = requestAnimationFrame(loop) }
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', move) }
  }, [])
  return (
    <main className="landing" data-leaving={leaving}>
      <div className="landing-view"><div ref={view}><img src="/preview/landing.jpg" alt="" draggable={false} /></div></div>
      <p className="brand">VENDORDEB</p>
      <div className="pitch">
        <h1><span>Debrecen.</span> <span>A te szemszögedből.</span></h1>
        <p>Fedezd fel a várost úgy, ahogyan még soha nem láttad.</p>
        <button className="play" onClick={onPlay} disabled={leaving} autoFocus>PLAY</button>
      </div>
      <footer><span className="need">A sétához egér és billentyűzet kell.</span><button className="text" onClick={onCredits}>Források és licencek</button></footer>
    </main>
  )
}
