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
export default defineConfig({ plugins: [react(), capture], build: { target: 'es2022', chunkSizeWarningLimit: 6000 }, server: { port: 5173 } })
