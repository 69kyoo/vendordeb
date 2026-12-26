import * as THREE from 'three'
import { BOUNDS } from './bounds'
import type { Lamp } from './world/map'
/** Reach of a street lamp in metres. */
export const REACH = 20
/**
 * The light of all street lamps seen from above, one point per metre, instead of hundreds of real lamps. Red: strength (square root), green and
 * blue: where the lamp stands from here, alpha: its height. Walls between a lamp and a point keep it dark. `walls` as in occlusion.ts.
 */
export function lampMap(lamps: Lamp[], walls: Float32Array, B = BOUNDS) {
  const W = B.x1 - B.x0, H = B.y1 - B.y0, sum = new Float32Array(W * H * 4), out = new Uint8Array(W * H * 4)
  for (const l of lamps) {
    const near: number[] = []; for (let k = 0; k < walls.length; k += 5) if (Math.min(walls[k], walls[k + 2]) < l.x + REACH && Math.max(walls[k], walls[k + 2]) > l.x - REACH && Math.min(walls[k + 1], walls[k + 3]) < l.y + REACH && Math.max(walls[k + 1], walls[k + 3]) > l.y - REACH) near.push(k)
    for (let j = Math.max(0, Math.floor(l.y - REACH - B.y0)); j < Math.min(H, l.y + REACH - B.y0); j++) for (let i = Math.max(0, Math.floor(l.x - REACH - B.x0)); i < Math.min(W, l.x + REACH - B.x0); i++) {
      const dx = l.x - (B.x0 + i + 0.5), dy = l.y - (B.y0 + j + 0.5), r = dx * dx + dy * dy, w = 1 - r / (REACH * REACH); if (w <= 0) continue
      let dark = false; for (const k of near) { const ax = walls[k] - l.x, ay = walls[k + 1] - l.y, ex = walls[k + 2] - walls[k], ey = walls[k + 3] - walls[k + 1], d = -dx * ey + dy * ex; if (Math.abs(d) < 1e-9) continue; const t = (ax * ey - ay * ex) / d, u = (ax * -dy + ay * dx) / d; if (t > 0 && t < 1 && u >= 0 && u <= 1) { dark = true; break } } if (dark) continue
      const e = (l.power * w * w * l.h * l.h) / (r + l.h * l.h), o = (j * W + i) * 4; sum[o] += e; sum[o + 1] += dx * e; sum[o + 2] -= dy * e; sum[o + 3] += l.h * e
    }
  }
  for (let o = 0; o < out.length; o += 4) { const e = sum[o]; out[o + 1] = out[o + 2] = 128; if (!e) continue; out[o] = Math.min(255, Math.sqrt(e / 4) * 255); out[o + 1] = 128 + (sum[o + 1] / e / REACH) * 127; out[o + 2] = 128 + (sum[o + 2] / e / REACH) * 127; out[o + 3] = Math.min(255, (sum[o + 3] / e / 12) * 255) }
  const t = new THREE.DataTexture(out, W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}
