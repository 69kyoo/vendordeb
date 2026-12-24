export type P2 = [number, number]
export interface BuildingData {
  id: number; p: P2[]; holes?: P2[][]; h: number; roof: 'hip' | 'mansard' | 'flat'; rh: number
  style: 'key' | 'classic' | 'shop' | 'block' | 'house' | 'plain' | 'nave'; c: string; n?: number
  src: 'measured' | 'levels' | 'estimated'; name?: string; roof0?: number; roofN?: number; roofC: number
}
export interface CityData {
  origin: P2; churchRoof: P2; buildings: BuildingData[]
  regions: Record<string, P2[][][]>; curbs: P2[][]; marks: P2[][]; zebra: [number, number, number, number][]
  tracks: P2[][]; trees: [number, number, number, number, string][]
  furniture: Record<string, any[][]>; fences: P2[][]; hedges: P2[][]; beds: P2[][]
  streets: [string, P2[]][]; squares: [string, P2[][]][]; church: P2[]; kistemplom: P2[]
}
export type Quality = 'low' | 'medium' | 'high'
export interface Settings { sensitivity: number; quality: Quality; volume: number; invertY: boolean }
