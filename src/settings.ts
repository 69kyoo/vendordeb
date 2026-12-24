import type { Settings } from './sim/types'
const KEY = 'vendordeb.settings', BASE: Settings = { sensitivity: 1, quality: 'high', volume: 0.6, invertY: false }
export function loadSettings(): Settings {
  try {
    const s = { ...BASE, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as Settings
    return { sensitivity: Math.min(3, Math.max(0.2, Number(s.sensitivity) || 1)), quality: ['low', 'medium', 'high'].includes(s.quality) ? s.quality : 'high', volume: Math.min(1, Math.max(0, Number(s.volume))) || 0, invertY: Boolean(s.invertY) }
  } catch { return { ...BASE } }
}
export const saveSettings = (s: Settings) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode */ } }
