import { useEffect, useState } from 'react'
const Keys = ({ drag }: { drag: boolean }) => (
  <dl>
    <div><dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>séta</dd></div>
    <div><dt><kbd>Egér</kbd></dt><dd>{drag ? 'körülnézés lenyomott gombbal' : 'körülnézés'}</dd></div>
    <div><dt><kbd>Shift</kbd></dt><dd>gyorsabb séta</dd></div>
    <div><dt><kbd>Esc</kbd></dt><dd>{drag ? 'szünet' : 'szünet, egér elengedése'}</dd></div>
  </dl>
)
export const Guide = Keys
export function Hud({ credit, place, fps, dim, drag }: { credit: string; place: string; fps: number; dim: boolean; drag: boolean }) {
  const [guide, setGuide] = useState(true), [stats, setStats] = useState(false)
  useEffect(() => { const t = setTimeout(() => setGuide(false), 14000), k = (e: KeyboardEvent) => { if (e.code === 'KeyH') setGuide((g) => !g); if (e.code === 'F2') { e.preventDefault(); setStats((s) => !s) } }; window.addEventListener('keydown', k); return () => { clearTimeout(t); window.removeEventListener('keydown', k) } }, [])
  return (
    <div className="hud" data-dim={dim}>
      <p className="where" key={place}>{place}</p>
      <div className="guide" data-on={guide}><Keys drag={drag} /><p>A <kbd>H</kbd> billentyűvel bármikor előhozod.</p></div>
      {credit && <p className="credit">{credit}</p>}
      {stats && <p className="fps">{Math.round(fps)} FPS</p>}
    </div>
  )
}
