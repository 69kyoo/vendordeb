/**
 * Draws the VENDORDEB wordmark: Lilita One (SIL OFL) turned into outlines, bent so that the first letter and the
 * end are taller, and written to src/ui/logo-paths.ts. Run it again only when the shape of the logo changes.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import opentype from 'opentype.js'
const b = readFileSync('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff'), font = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
const SIZE = 300, WORD = 'VENDORDEB', SPLIT = 6, SCALE = [1.24, 0.98, 1, 1, 1.02, 1.02, 1.17, 1.02, 1.06], TILT = [-5, -2, 2, -1.5, 1.5, -1, 2, -1.5, 3]
const wide = font.getAdvanceWidth(WORD, SIZE), glyphs = font.stringToGlyphs(WORD), out = []
let x = 0
glyphs.forEach((g, i) => {
  const s = SCALE[i], w = (g.advanceWidth / font.unitsPerEm) * SIZE * s, p = g.getPath(0, 0, SIZE * s), a = (TILT[i] * Math.PI) / 180, cx = x + w / 2, u = (cx / (wide * 1.05)) * 2 - 1, base = 26 * u * u - 12 * u + (s - 1) * 60, h = SIZE * 0.36 * s
  const f = (px, py) => { const X = px - w / 2, Y = py + h; return [cx + X * Math.cos(a) - Y * Math.sin(a), base - h + X * Math.sin(a) + Y * Math.cos(a)].map((n) => n.toFixed(1)).join(' ') }
  out.push(p.commands.map((c) => (c.type === 'Z' ? 'Z' : c.type === 'Q' ? `Q${f(c.x1, c.y1)} ${f(c.x, c.y)}` : c.type === 'C' ? `C${f(c.x1, c.y1)} ${f(c.x2, c.y2)} ${f(c.x, c.y)}` : `${c.type}${f(c.x, c.y)}`)).join(''))
  x += w + 5
})
writeFileSync('src/ui/logo-paths.ts', `/** Written by tools/make_logo.mjs. */\nexport const WHITE = ${JSON.stringify(out.slice(0, SPLIT))}\nexport const GOLD = ${JSON.stringify(out.slice(SPLIT))}\nexport const WIDTH = ${Math.round(x)}\n`)
console.log('width', Math.round(x))
