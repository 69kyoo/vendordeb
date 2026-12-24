import { rng } from './geo'
/** Entirely synthesised ambience: breeze, distant town, birds, fountain, footsteps. No recordings are used. */
export class Ambience {
  private ctx?: AudioContext; private out?: GainNode; private fountain?: GainNode; private noise?: AudioBuffer; private timer = 0; private r = rng(77); volume = 0.6
  start() {
    if (this.ctx) { void this.ctx.resume(); return }
    const c = (this.ctx = new AudioContext()), o = (this.out = c.createGain()); o.gain.value = 0; o.connect(c.destination); o.gain.linearRampToValueAtTime(this.volume, c.currentTime + 4)
    const b = (this.noise = c.createBuffer(1, c.sampleRate * 5, c.sampleRate)), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = l * 0.97 + w * 0.03; d[i] = l * 5 + w * 0.05 }
    const layer = (type: BiquadFilterType, f: number, q: number, g: number, lfo = 0, depth = 0) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = this.r() * 2; const k = c.createBiquadFilter(); k.type = type; k.frequency.value = f; k.Q.value = q; const a = c.createGain(); a.gain.value = g; s.connect(k).connect(a).connect(o); s.start(); if (lfo) { const w = c.createOscillator(), m = c.createGain(); w.frequency.value = lfo; m.gain.value = depth; w.connect(m).connect(a.gain); w.start() } return a }
    layer('lowpass', 420, 0.3, 0.05, 0.07, 0.025); layer('bandpass', 1900, 0.4, 0.02, 0.11, 0.013); layer('lowpass', 130, 0.7, 0.12, 0.03, 0.03); this.fountain = layer('highpass', 1500, 0.3, 0)
    const bird = () => { if (!this.ctx) return; if (c.state === 'running') this.bird(); this.timer = window.setTimeout(bird, 1200 + this.r() * 5200) }; bird()
  }
  private bird() {
    const c = this.ctx!, n = 2 + Math.floor(this.r() * 5), f = 2600 + this.r() * 2200, p = c.createStereoPanner(), g = 0.006 + this.r() * 0.014; p.pan.value = this.r() * 1.8 - 0.9; p.connect(this.out!); let t = c.currentTime + 0.05
    for (let i = 0; i < n; i++) { const o = c.createOscillator(), a = c.createGain(), l = 0.05 + this.r() * 0.09; o.frequency.setValueAtTime(f * (0.9 + this.r() * 0.3), t); o.frequency.exponentialRampToValueAtTime(f * (0.75 + this.r() * 0.6), t + l); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.012); a.gain.exponentialRampToValueAtTime(1e-4, t + l); o.connect(a).connect(p); o.start(t); o.stop(t + l + 0.02); t += l + 0.03 + this.r() * 0.07 }
  }
  step(surface: string) {
    const c = this.ctx; if (!c || !this.noise || c.state !== 'running') return
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime, soft = surface === 'grass' || surface === 'bed'; s.buffer = this.noise
    f.type = 'bandpass'; f.frequency.value = (soft ? 700 : 1500) * (0.85 + this.r() * 0.3); f.Q.value = soft ? 0.4 : 0.9; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(soft ? 0.05 : 0.09, t + 0.008); g.gain.exponentialRampToValueAtTime(1e-4, t + (soft ? 0.16 : 0.09)); s.connect(f).connect(g).connect(this.out!); s.start(t, this.r() * 4, 0.2)
  }
  setFountainDistance(d: number) { if (this.fountain && this.ctx) this.fountain.gain.setTargetAtTime(0.5 / (1 + (d / 5) ** 2), this.ctx.currentTime, 0.4) }
  setVolume(v: number) { this.volume = v; if (this.ctx && this.out) { this.out.gain.cancelScheduledValues(this.ctx.currentTime); this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1) } }
  suspend() { void this.ctx?.suspend() }
  dispose() { clearTimeout(this.timer); void this.ctx?.close(); this.ctx = undefined }
}
