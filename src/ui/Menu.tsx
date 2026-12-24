import { useEffect, useRef } from 'react'
import { sfx } from './sfx'
export interface Item { id: string; label: string; note?: string; open?: boolean; run(): void }
/** The game's menu list. The selected line sits on a slanted plate; mouse and arrow keys move the same selection. */
export function Menu({ items, label, disabled }: { items: Item[]; label: string; disabled?: boolean }) {
  const ref = useRef<HTMLUListElement>(null), quiet = useRef(true)
  useEffect(() => { ref.current?.querySelector('button')?.focus({ preventScroll: true }); quiet.current = false }, [])
  const key = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowDown' || e.key === 's' ? 1 : e.key === 'ArrowUp' || e.key === 'w' ? -1 : 0; if (!d) return
    e.preventDefault(); const l = [...ref.current!.querySelectorAll('button')], i = l.indexOf(document.activeElement as HTMLButtonElement); l[(i + d + l.length) % l.length].focus()
  }
  return (
    <ul className="menu-list" ref={ref} onKeyDown={key} aria-label={label}>
      {items.map((i) => <li key={i.id}><button disabled={disabled} aria-expanded={i.open} onMouseEnter={(e) => e.currentTarget.focus({ preventScroll: true })} onFocus={() => { if (!quiet.current) sfx('move') }} onClick={() => { sfx('select'); i.run() }}><span>{i.label}</span>{i.note && <small>{i.note}</small>}</button></li>)}
    </ul>
  )
}
