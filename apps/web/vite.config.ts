import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

import { localLogin } from './vite/local-login'
import { moduleBundleCheck } from './vite/module-bundle-check'

export default defineConfig({
  server: { port: 3000 },
  resolve: { tsconfigPaths: true },
  ssr: { external: ['@sparticuz/chromium', 'puppeteer-core'] },
  plugins: [
    localLogin(),
    tailwindcss(),
    tanstackStart({
      router: {
        entry: 'app/router',
        routesDirectory: 'app/routes',
        generatedRouteTree: 'app/route-tree.gen.ts',
        quoteStyle: 'single',
        semicolons: false,
      },
      start: { entry: 'app/start' },
    }),
    nitro({
      output: process.env.VERCEL ? { dir: '../../.vercel/output' } : undefined,
      traceDeps: ['@sparticuz/chromium*', 'puppeteer-core'],
      vercel: { config: { version: 3, crons: [{ path: '/api/cron/roster', schedule: '0 18 * * 0' }] } },
    }),
    viteReact(),
    moduleBundleCheck(),
  ],
})
