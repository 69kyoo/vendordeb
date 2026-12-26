export type P2 = [number, number]
export type Kind = 'shop' | 'food' | 'help' | 'stop' | 'fun'
export interface BuildingData {
  id: number; p: P2[]; holes?: P2[][]; /** Ground floor set back from the outline. */ base?: P2[]; h: number; roof: 'hip' | 'mansard' | 'flat'; rh: number
  style: 'key' | 'classic' | 'shop' | 'block' | 'house' | 'plain' | 'nave'; c: string; n?: number
  src: 'measured' | 'levels' | 'estimated'; name?: string; roof0?: number; roofN?: number; roofC: number
}
export interface CityData {
  origin: P2; churchRoof: P2; buildings: BuildingData[]
  regions: Record<string, P2[][][]>; curbs: P2[][]; /** Painted lines: kind and points. */ marks: [string, P2[]][]; /** Direction arrows: place, heading and which of L, S, R. */ arrows: [number, number, number, string][]; /** Middle of the moving lanes; `src` says where the number of lanes comes from. */ roads: { id: number; name: string; lanes: number; w: number; lw: number; src: 'osm' | 'imagery' | 'estimated'; l: P2[] }[]; zebra: [number, number, number, number][]
  tracks: P2[][]; trees: [number, number, number, number, string][]
  furniture: Record<string, any[][]>; fences: P2[][]; hedges: P2[][]; beds: P2[][]
  traffic: [number, P2[]][]; info: [number, number, string, string, string, string, string][]; /** Named shops and services: x, y, name, kind. */ pois: [number, number, string, Kind][]; streets: [string, P2[]][]; squares: [string, P2[][]][]; church: P2[]; kistemplom: P2[]
}
export type Quality = 'low' | 'medium' | 'high'
export type Action = 'forward' | 'back' | 'left' | 'right' | 'sprint' | 'run' | 'crouch' | 'jump' | 'interact'
export type Keys = Record<Action, string>
export interface Settings { sensitivity: number; smoothing: number; headBob: number; quality: Quality; /** Motion blur, 0 to 1. */ blur: number; volume: number; invertY: boolean; keys: Keys }
export type Gait = 'idle' | 'walk' | 'run' | 'sprint' | 'crouch' | 'air' | 'sit' | 'slide' | 'vault' | 'fly' | 'drive' | 'limp'
/** What the HUD needs to know about the walker, sent only when something changed. */
export interface Status { gait: Gait; stamina: number; tired: boolean; running: boolean }
export interface Prompt { id: string; verb: string; name: string }
export interface Card { title: string; lines: string[]; note?: string }
