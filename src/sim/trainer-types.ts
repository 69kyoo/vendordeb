/** The contract between the trainer's engine (src/sim/trainer.ts) and its menu (src/ui/Trainer.tsx). */
export type View = 'first' | 'close' | 'far' | 'front' | 'top'
export type SkyName = 'golden' | 'day' | 'morning' | 'sunset' | 'night'
export type WeatherName = 'after' | 'clear' | 'cloudy' | 'drizzle' | 'rain' | 'storm' | 'mist'
export interface TrainerState {
  /** Free flight through everything except the ground, along the view direction. */ fly: boolean
  /** Metres per second. Sprint triples it. */ flySpeed: number
  /** Walk through walls on foot. */ clip: boolean
  /** Endless stamina. */ breath: boolean
  /** Hard landings and crashes make the body limp. */ ragdoll: boolean
  /** Multipliers of the normal value. */ speed: number; jump: number; gravity: number; time: number
  view: View
  /** Degrees added to the normal field of view. */ fov: number
  /** Own body is drawn. */ body: boolean
  /** HUD is drawn (the trainer menu itself always is). */ hud: boolean
  sky: SkyName
  /** Hour of the day, 0 to 24. Below zero the chosen `sky` counts. */ clock: number
  /** How many minutes pass on that clock in a second. */ flow: number
  /** Rain clouds without rain, 0 to 1. */ clouds: number
  /** Multiplier of the normal breeze. */ wind: number
  /** Lightning and thunder. */ storm: boolean
  /** The city stands still while the player moves. */ frozen: boolean
  /** The car: endless nitro, multipliers of engine and grip. */ nitro: boolean; power: number; grip: number
  /** Parts of the picture, to find out what costs time. */ mirror: boolean; bloom: boolean; cull: boolean
  /** Multiplier of the normal haze. */ fog: number
  /** Rain left on the ground, 0 to 1. */ wet: number
  /** Falling rain, 0 to 1. */ rain: number
  houses: boolean; trees: boolean; birds: boolean; shadows: boolean
  /** Outlines of the collision shapes. */ solids: boolean
  /** Every small piece is drawn at any distance. */ detail: boolean
  /** Coordinates and render figures on screen. */ stats: boolean
}
export interface TrainerInfo { x: number; y: number; h: number; heading: number; speed: number; calls: number; triangles: number; /** Longest frame of the last second, in ms. */ worst: number; /** Share of the picture's width that is really drawn. */ share: number; /** Hour of the day. */ hour: number }
export interface Bench { name: string; /** Mean and longest time of a frame in ms. */ ms: number; worst: number; calls: number; triangles: number }
export interface TrainerApi {
  readonly state: Readonly<TrainerState>
  set<K extends keyof TrainerState>(k: K, v: TrainerState[K]): void
  /** Everything back to normal, feet on the ground. */ reset(): void
  /** Destinations: the start, the twelve places and a few high viewpoints (those switch flight on). */
  readonly places: readonly { id: string; name: string; high?: boolean }[]
  teleport(id: string): void
  /** To the marker on screen: next gate or nearest undiscovered place. False when there is none. */ toTarget(): boolean
  rise(metres: number): void
  land(): void
  readonly saved: boolean
  savePosition(): void
  loadPosition(): boolean
  /** Automatic flight around all places. Any movement key ends it. */
  readonly touring: boolean
  tour(on: boolean): void
  discoverAll(): void
  forgetAll(): void
  /** Sets everything that makes up a kind of weather. */ weather(k: WeatherName): void
  /** The body falls down limp, or is thrown through the air. False when it cannot now. */ tumble(thrown: boolean): boolean
  /** One flash of lightning now. */ bolt(): void
  /** Puts the car in front of the player, or the player into the car. False when there is no room or a run is on. */ car(sit: boolean): boolean
  /** Times the picture at six fixed places with the present settings, then returns. False during a run. */ measure(): Promise<boolean>
  readonly measuring: boolean
  readonly bench: readonly Bench[]
  clearBench(): void
  /** Text for a bug report: place, settings, speed, machine and errors. */ report(): string
  /** Goes to the place in such a text. False when there is none in it. */ goCode(text: string): boolean
  /** Downloads the current picture without the HUD. */ picture(): Promise<void>
  info(): TrainerInfo
  /** Called whenever state, saved or touring changes. Returns the unsubscribe function. */ subscribe(f: () => void): () => void
}
