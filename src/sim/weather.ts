import type { TrainerState, WeatherName } from './trainer-types'
/** What a kind of weather is made of. */
export type Mix = Pick<TrainerState, 'clouds' | 'rain' | 'fog' | 'wet' | 'wind' | 'storm'>
export const WEATHER: Record<WeatherName, Mix> = {
  after: { clouds: 0, rain: 0, fog: 1, wet: 1, wind: 1, storm: false },
  clear: { clouds: 0, rain: 0, fog: 0.5, wet: 0, wind: 0.5, storm: false },
  cloudy: { clouds: 0.75, rain: 0, fog: 1, wet: 0, wind: 2, storm: false },
  drizzle: { clouds: 0.5, rain: 0.35, fog: 1, wet: 0.75, wind: 1, storm: false },
  rain: { clouds: 1, rain: 0.65, fog: 1, wet: 1, wind: 1, storm: false },
  storm: { clouds: 1, rain: 1, fog: 2, wet: 1.25, wind: 4, storm: true },
  mist: { clouds: 0.5, rain: 0, fog: 8, wet: 0.5, wind: 0, storm: false },
}
/** The weather whose parts are all set right now, if there is one. */
export const weatherOf = (s: Mix) => (Object.keys(WEATHER) as WeatherName[]).find((n) => (Object.keys(WEATHER[n]) as (keyof Mix)[]).every((k) => WEATHER[n][k] === s[k]))
/** Lightning far or near: a flash of two pulses, and thunder that follows after the sound's way here. */
export class Storm {
  private due = 3; private t = 9; /** Strength of the light now, 0 to 1. */ light = 0
  constructor(private thunder: (delay: number, near: number) => void, private random = Math.random) {}
  bolt() { const near = this.random(); this.t = 0; this.power = 0.45 + 0.55 * near; this.thunder(0.5 + 4 * (1 - near), near) } private power = 1
  update(dt: number, on: boolean) {
    if (on && (this.due -= dt) < 0) { this.due = 7 + 11 * this.random(); this.bolt() } this.t += dt
    const p = (at: number, k: number) => (this.t < at ? 0 : k * Math.exp(-(this.t - at) * 11)); this.light = this.t > 1.2 ? 0 : this.power * Math.min(1, p(0, 0.7) + p(0.16, 1)); return this.light
  }
}
