/** The contract between the trainer's engine (src/sim/trainer.ts) and its menu (src/ui/Trainer.tsx). */
export type View = 'first' | 'close' | 'far' | 'front' | 'top'
export type SkyName = 'golden' | 'day' | 'morning' | 'sunset' | 'night'
export interface TrainerState {
  /** Free flight through everything except the ground, along the view direction. */ fly: boolean
  /** Metres per second. Sprint triples it. */ flySpeed: number
  /** Walk through walls on foot. */ clip: boolean
  /** Endless stamina. */ breath: boolean
  /** Multipliers of the normal value. */ speed: number; jump: number; gravity: number; time: number
  view: View
  /** Degrees added to the normal field of view. */ fov: number
  /** Own body is drawn. */ body: boolean
  /** HUD is drawn (the trainer menu itself always is). */ hud: boolean
  sky: SkyName
  /** Multiplier of the normal haze. */ fog: number
  /** Rain left on the ground, 0 to 1. */ wet: number
  /** Falling rain, 0 to 1. */ rain: number
  houses: boolean; trees: boolean; birds: boolean; shadows: boolean
  /** Outlines of the collision shapes. */ solids: boolean
  /** Every small piece is drawn at any distance. */ detail: boolean
  /** Coordinates and render figures on screen. */ stats: boolean
}
export interface TrainerInfo { x: number; y: number; h: number; heading: number; speed: number; calls: number; triangles: number }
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
  /** Downloads the current picture without the HUD. */ picture(): Promise<void>
  info(): TrainerInfo
  /** Called whenever state, saved or touring changes. Returns the unsubscribe function. */ subscribe(f: () => void): () => void
}
