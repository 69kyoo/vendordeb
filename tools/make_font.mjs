/**
 * Lilita One (SIL OFL 1.1) has no Ő, ő, Ű and ű. This writes a tiny companion font with just those four, put together
 * from the font's own O, U and acute accent, to src/ui/vendordeb-hu.otf. It carries its own name, as the licence asks.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import opentype from 'opentype.js'
const b = readFileSync('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff'), f = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), E = f.unitsPerEm
const at = (c) => f.charToGlyph(c), path = (g) => g.getPath(0, 0, E).commands.map((c) => { const o = { ...c }; for (const k of ['y', 'y1', 'y2']) if (k in o) o[k] = -o[k]; return o })
const box = (l) => { const x = l.flatMap((c) => ('x' in c ? [c.x] : [])), y = l.flatMap((c) => ('y' in c ? [c.y] : [])); return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) } }
const move = (l, dx, dy, k = 1) => l.map((c) => { const o = { ...c }; for (const n of ['x', 'x1', 'x2']) if (n in o) o[n] = o[n] * k + dx; for (const n of ['y', 'y1', 'y2']) if (n in o) o[n] += dy; return o })
const make = (code, name, base, accented) => {
  const B = path(at(base)), A = path(at(accented)), top = box(B).y1, acc = path(at('\u00b4')), a = box(acc), full = box(A), K = 0.86, w = (a.x1 - a.x0) * K, gap = E * 0.012, mid = (box(B).x0 + box(B).x1) / 2 + w * 0.1, dy = full.y1 - a.y1, p = new opentype.Path()
  p.commands = [...B, ...move(acc, mid - w - gap / 2 - a.x0 * K, dy, K), ...move(acc, mid + gap / 2 - a.x0 * K, dy, K)]; console.log(name, { top, accent: [a.y0 + dy, a.y1 + dy] })
  return new opentype.Glyph({ name, unicode: code, advanceWidth: at(base).advanceWidth, path: p })
}
const font = new opentype.Font({ familyName: 'Vendordeb HU', styleName: 'Regular', unitsPerEm: E, ascender: f.ascender, descender: f.descender, copyright: f.names.copyright?.en ?? '', license: 'SIL Open Font License 1.1', glyphs: [new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: E / 2, path: new opentype.Path() }), make(0x150, 'Ohungarumlaut', 'O', 'Ó'), make(0x151, 'ohungarumlaut', 'o', 'ó'), make(0x170, 'Uhungarumlaut', 'U', 'Ú'), make(0x171, 'uhungarumlaut', 'u', 'ú')] })
writeFileSync('src/ui/vendordeb-hu.otf', Buffer.from(font.toArrayBuffer()))
