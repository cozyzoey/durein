import app from '../apps/web/vite.config.ts'

const grantDevModules = {
  name: 'e2e-grant-dev-modules',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!id.split('?')[0].endsWith('/shared/config/features.ts')) return
    const granted = code.replace('...grantableModules()', '...grantableModules(undefined, true)')
    if (granted === code) throw new Error('features.ts에서 grantableModules()를 찾지 못했어요.')
    return granted
  },
}

export default {
  ...app,
  plugins: [grantDevModules, ...(app.plugins ?? [])],
  cacheDir: 'node_modules/.vite-e2e',
  optimizeDeps: { include: ['@supabase/ssr'] },
}
