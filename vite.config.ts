import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { statSync } from 'node:fs'
import { join } from 'node:path'

export default defineConfig({
  plugins: [react(), {
    name: 'public-guide-indexes',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url || request.method !== 'GET' && request.method !== 'HEAD') return next()
        const url = new URL(request.url, 'http://vite.local')
        const base = server.config.base
        const pathname = base !== '/' && url.pathname.startsWith(base) ? url.pathname.slice(base.length - 1) : url.pathname
        if (!/^\/(?:tr\/)?guides(?:\/[a-z0-9-]+)?\/?$/.test(pathname)) return next()
        const file = join(server.config.publicDir, pathname.slice(1), 'index.html')
        if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return next()
        if (!url.pathname.endsWith('/')) {
          response.writeHead(302, { Location: url.pathname + '/' + url.search })
          return response.end()
        }
        request.url = url.pathname + 'index.html' + url.search
        next()
      })
    },
  }],
  appType: 'mpa',
  base: process.env.VITE_BASE_PATH || './',
  worker: { format: 'es' },
  test: { environment: 'jsdom', include: ['src/**/*.test.ts'], testTimeout: 30000 },
})
