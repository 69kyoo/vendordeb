import type { Action, Keys, Settings } from './sim/types'
const KEY = 'vendordeb.settings'
export const KEYS: Keys = { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', run: 'KeyR', crouch: 'KeyC', jump: 'Space', interact: 'KeyE' }
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false } }
const base = (): Settings => ({ sensitivity: 1, smoothing: 0.15, headBob: calm() ? 0 : 1, quality: 'high', blur: calm() ? 0 : 0.6, volume: 0.7, invertY: false, keys: { ...KEYS } })
const num = (v: unknown, lo: number, hi: number, d: number) => { const n = Number(v); return v === null || v === undefined || v === '' || Number.isNaN(n) ? d : Math.min(hi, Math.max(lo, n)) }
/** Rebinding never leaves two actions on one key: the other action takes over the old key. */
export function bind(keys: Keys, a: Action, code: string): Keys {
  const o = { ...keys }, other = (Object.keys(o) as Action[]).find((k) => k !== a && o[k] === code); if (other) o[other] = o[a]; o[a] = code; return o
}
export function cleanSettings(raw: unknown): Settings {
  const b = base(), s = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>, keys = { ...KEYS }
  for (const k of Object.keys(KEYS) as Action[]) { const v = s.keys?.[k]; if (typeof v === 'string' && /^[A-Za-z0-9]{2,20}$/.test(v) && v !== 'Escape') keys[k] = v }
  return {
    sensitivity: num(s.sensitivity, 0.2, 3, b.sensitivity), smoothing: num(s.smoothing, 0, 1, b.smoothing), headBob: num(s.headBob, 0, 1, b.headBob), blur: num(s.blur, 0, 1, b.blur), volume: num(s.volume, 0, 1, b.volume),
    quality: ['low', 'medium', 'high'].includes(s.quality as string) ? s.quality! : b.quality, invertY: Boolean(s.invertY), keys: new Set(Object.values(keys)).size === Object.keys(keys).length ? keys : { ...KEYS },
  }
}
export function loadSettings(): Settings { try { return cleanSettings(JSON.parse(localStorage.getItem(KEY) ?? '{}')) } catch { return base() } }
export const saveSettings = (s: Settings) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode */ } }
const NAMES: Record<string, string> = { Space: 'Szóköz', ShiftLeft: 'Bal Shift', ShiftRight: 'Jobb Shift', ControlLeft: 'Bal Ctrl', ControlRight: 'Jobb Ctrl', AltLeft: 'Bal Alt', AltRight: 'AltGr', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', CapsLock: 'Caps Lock', Tab: 'Tab', Enter: 'Enter', Backspace: '⌫', Quote: 'Á', Semicolon: 'É', BracketLeft: 'Ő', BracketRight: 'Ú', Backslash: 'Ű', Backquote: '0', Digit0: 'Ö', Minus: 'Ü', Equal: 'Ó', KeyZ: 'Y', KeyY: 'Z', IntlBackslash: 'Í', Comma: ',', Period: '.', Slash: '-' }
let layout: { get(code: string): string | undefined } | undefined
void (navigator as any)?.keyboard?.getLayoutMap?.().then((m: any) => { layout = m }).catch(() => undefined)
/** Key name as printed on the user's own keyboard where the browser can tell, otherwise the Hungarian layout. */
export const keyName = (c: string) => { const l = /^(Key|Digit|Quote|Semi|Brack|Back(s|q)|Minus|Equal|Intl|Comma|Period|Slash)/.test(c) && c !== 'Backspace' ? layout?.get(c) : undefined; return l ? l.toUpperCase() : NAMES[c] ?? c.replace(/^(Key|Digit|Numpad)/, (m) => (m === 'Numpad' ? 'Num ' : '')) }
