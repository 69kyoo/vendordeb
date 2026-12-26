import react from '@vitejs/plugin-react'
import { writeFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** Dev server only: lets `src/dev.ts` store the landing picture that the simulator rendered. */
const capture: Plugin = {
  name: 'capture', apply: 'serve',
  configureServer(s) {
    s.middlewares.use('/__capture', (req, res) => {
      const local = /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress ?? ''); if (req.method !== 'POST' || !local) { res.statusCode = 403; res.end(); return }
      const b: Buffer[] = []; req.on('data', (d) => b.push(d)).on('end', () => { writeFileSync('public/preview/landing.jpg', Buffer.concat(b)); res.end('ok') })
    })
  },
}
/** The tree generator carries twenty pictures inside its code. The four that the game shows become files of their own, the others are left out. */
const KEEP = ['bark.oak.color', 'bark.oak.normal', 'leaves.ash', 'leaves.oak'], EMPTY = '"data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"'
const treePictures: Plugin = {
  name: 'tree-pictures', apply: 'build',
  transform: {
    filter: { id: /ez-tree\.es\.js/ },
    handler(code) {
      const at = code.indexOf('bark: {\n    birch'), use = new Map<string, string>(), path: string[] = []; let kept = 0
      for (const l of code.slice(at, code.indexOf('};', at)).split('\n')) { const open = /(\w+): \{/.exec(l), pic = /(\w+): \w+\(([\w$]+)/.exec(l); if (pic) use.set(pic[2], [...path, pic[1]].join('.')); else if (open) path.push(open[1]); else if (l.includes('}')) path.pop() }
      const out = code.replace(/([\w$]+) = "data:image\/(\w+);base64,([A-Za-z0-9+/=]+)"/g, (_, v: string, type: string, data: string) => {
        const name = use.get(v); if (!name || !KEEP.includes(name)) return `${v} = ${EMPTY}`; kept++
        return `${v} = import.meta.ROLLDOWN_FILE_URL_${this.emitFile({ type: 'asset', name: `tree-${name.replaceAll('.', '-')}.${type === 'jpeg' ? 'jpg' : type}`, source: Buffer.from(data, 'base64') })}`
      }); if (kept !== KEEP.length) this.error('The tree generator has changed: its pictures were not found.'); return { code: out, map: null }
    },
  },
}
export default defineConfig({ plugins: [react(), capture, treePictures], build: { target: 'es2022', chunkSizeWarningLimit: 6000 }, server: { port: 5173 } })
