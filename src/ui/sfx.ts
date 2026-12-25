/** Interface and event sounds, synthesised so that nothing has to be downloaded. */
export type Sfx = 'move' | 'select' | 'back' | 'found' | 'gate' | 'count' | 'go' | 'finish' | 'record' | 'slide' | 'vault' | 'rise' | 'dive' | 'enter'
let ctx: AudioContext | undefined, out: GainNode | undefined, level = 0.7, noise: AudioBuffer | undefined
const wake = () => { if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = level * 0.5; const c = ctx.createDynamicsCompressor(); out.connect(c).connect(ctx.destination) } else if (ctx.state === 'suspended') void ctx.resume() }
// browsers allow sound only after a real key press or click
if (typeof window !== 'undefined') for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, wake, true)
export const sfxVolume = (v: number) => { level = v; if (ctx && out) out.gain.setTargetAtTime(v * 0.5, ctx.currentTime, 0.05) }
function tone(f: number, at: number, len: number, gain: number, type: OscillatorType = 'triangle', to = f) {
  const c = ctx!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, t + len); o.connect(g).connect(out!); o.start(t); o.stop(t + len + 0.02)
}
function rush(from: number, to: number, len: number, gain: number) {
  const c = ctx!, t = c.currentTime; if (!noise) { noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1 }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0004, t + len); s.connect(f).connect(g).connect(out!); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02)
}
export function sfx(k: Sfx, step = 0) {
  if (!ctx || !out || ctx.state !== 'running' || level <= 0) return
  if (k === 'move') tone(520, 0, 0.05, 0.1, 'square'); else if (k === 'select') { tone(440, 0, 0.09, 0.22); tone(880, 0.045, 0.16, 0.2) } else if (k === 'back') tone(440, 0, 0.13, 0.2, 'triangle', 240)
  else if (k === 'found') [523, 659, 784, 1175].forEach((f, i) => tone(f, i * 0.085, 0.6, 0.2)); else if (k === 'gate') { const f = 587 * 2 ** (Math.min(step, 9) * 2 / 12); tone(f, 0, 0.2, 0.26); tone(f * 1.5, 0.06, 0.3, 0.18) }
  else if (k === 'count') tone(392, 0, 0.22, 0.3, 'square'); else if (k === 'go') { tone(784, 0, 0.55, 0.32, 'square'); rush(500, 3200, 0.5, 0.25) }
  else if (k === 'finish') [523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.7, 0.24)); else if (k === 'record') [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, 0.9, 0.24)); else if (k === 'slide') rush(900, 260, 0.75, 0.42); else if (k === 'vault') rush(300, 1500, 0.3, 0.26)
  else if (k === 'rise') { rush(160, 1100, 2.6, 0.4); tone(65, 0, 2.4, 0.3, 'sine', 130) } else if (k === 'dive') { rush(2600, 240, 2.6, 0.7); tone(170, 0, 2.4, 0.34, 'sine', 48) } else if (k === 'enter') { tone(82, 0, 0.9, 0.4, 'sine', 41); [392, 587, 784].forEach((f, i) => tone(f, 0.05 + i * 0.07, 0.9, 0.12)) }
}
/** Test helper. */ export const sfxDebug = () => ({ ctx, out })
