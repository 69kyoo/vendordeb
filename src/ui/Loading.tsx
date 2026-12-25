import { useEffect, useState } from 'react'
const TIPS = ['Sprint közben nyomd le a guggolást, és végigcsúszol a kövön.', 'A sövények fölött futásból is átugorhatsz: nyomd meg az ugrást, amikor eléred.', 'Csúszásból is lehet ugrani, a lendület megmarad.', 'Az M a térkép. A még fel nem fedezett helyeket üres jel mutatja.', 'Az állóképességed futás közben is visszatölt, csak a sprint fogyasztja.', 'Az időfutamban a T azonnal újraindítja a kört.', 'A V gombbal kívülről is láthatod magad.', 'Az F4 megnyitja a trainert: repülhetsz, teleportálhatsz, és éjszakát is csinálhatsz.']
export function Loading({ progress, label, done, error, onRetry, onBack }: { progress: number; label: string; done: boolean; error: string; onRetry(): void; onBack(): void }) {
  const n = Math.round(progress * 100), [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length))
  useEffect(() => { const t = setInterval(() => setTip((i) => (i + 1) % TIPS.length), 5200); return () => clearInterval(t) }, [])
  return (
    <section className="loading" data-done={done}>
      {error ? (
        <div className="fault" role="alert"><h2>Nem sikerült elindítani a játékot</h2><p>{error}</p><div><button className="play" onClick={onRetry}>Újraindítás</button><button className="text" onClick={onBack}>Vissza a főmenübe</button></div></div>
      ) : (
        <>
          <p className="tip" key={tip}>{TIPS[tip]}</p>
          <div className="load"><p>{label}</p><b>{n}%</b></div>
          <div className="bar" role="progressbar" aria-valuenow={n} aria-valuemin={0} aria-valuemax={100} aria-label="Betöltés"><i style={{ transform: `scaleX(${progress})` }} /></div>
        </>
      )}
    </section>
  )
}
