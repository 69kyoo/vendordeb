export function Loading({ progress, label, done, error, onRetry, onBack }: { progress: number; label: string; done: boolean; error: string; onRetry(): void; onBack(): void }) {
  const n = Math.round(progress * 100)
  return (
    <section className="loading" data-done={done} aria-live="polite">
      {error ? (
        <div className="fault"><h2>Nem sikerült elindítani a sétát</h2><p>{error}</p><div><button className="play small" onClick={onRetry}>Újraindítás</button><button className="text" onClick={onBack}>Vissza a kezdőlapra</button></div></div>
      ) : (
        <>
          <div className="count"><b>{n}</b><span>%</span></div>
          <p>{label}</p>
          <div className="bar" role="progressbar" aria-valuenow={n} aria-valuemin={0} aria-valuemax={100} aria-label="Betöltés"><i style={{ transform: `scaleX(${progress})` }} /></div>
        </>
      )}
    </section>
  )
}
