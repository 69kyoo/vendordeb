import type { P2 } from '../types'
/** Local frame of the Great Church: u runs east along the main front, w towards the viewer standing on Kossuth tér. Plan: OSM way 135454615. */
export const CHURCH = { cx: -7, cy: 57.65, ux: 0.938, uy: 0.347, base: 0.6 }
export const churchWorld = (u: number, w: number): P2 => [CHURCH.cx + u * CHURCH.ux + w * CHURCH.uy, CHURCH.cy + u * CHURCH.uy - w * CHURCH.ux]
