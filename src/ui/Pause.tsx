import { useEffect, useState } from 'react'
import type { GameView } from '../sim/game'
import type { Settings } from '../sim/types'
import { Menu, type Item } from './Menu'
import { Options } from './Options'
import { Routes } from './Routes'
import { sfx } from './sfx'

interface Props { settings: Settings; game: GameView; onChange(s: Settings): void; onResume(): void; onRestart(): void; onRace(id: string): void; onLeave(): void; onMap(): void; onTrainer(): void; onCredits(): void; onQuit(): void }
export function Pause({ settings, game, onChange, onResume, onRestart, onRace, onLeave, onMap, onTrainer, onCredits, onQuit }: Props) {
  const [open, setOpen] = useState<'' | 'options' | 'routes'>(''), racing = game.mode !== 'free'
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Escape' && open) { sfx('back'); setOpen('') } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [open])
  const toggle = (p: 'options' | 'routes') => () => setOpen((o) => (o === p ? '' : p))
  const items: Item[] = [
    { id: 'go', label: 'Folytatás', run: onResume },
    racing ? { id: 'again', label: 'Futam újra', run: onRestart } : { id: 'map', label: 'Térkép', run: onMap },
    racing ? { id: 'leave', label: 'Futam feladása', run: onLeave } : { id: 'race', label: 'Időfutam', open: open === 'routes', run: toggle('routes') },
    { id: 'opt', label: 'Beállítások', open: open === 'options', run: toggle('options') },
    { id: 'trainer', label: 'Trainer', note: 'F4', run: onTrainer },
    ...(racing ? [] : [{ id: 'start', label: 'Vissza a templomhoz', run: onRestart }]),
    { id: 'quit', label: 'Főmenü', run: onQuit },
  ]
  return (
    <section className="pause" role="dialog" aria-label="Szünet">
      <nav className="menu">
        <p className="brand small">Szünet</p>
        <Menu items={items} label="Szünet" />
        <button className="text" onClick={onCredits}>Források és licencek</button>
      </nav>
      {open === 'options' && <Options settings={settings} onChange={onChange} />}
      {open === 'routes' && <Routes onPick={onRace} />}
    </section>
  )
}
