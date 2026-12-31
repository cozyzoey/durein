import { createRootRoute, HeadContent, Scripts } from '@tanstack/react-router'
import { lazy, type ReactNode, Suspense } from 'react'

import { useMomentumTapGuard } from '@durein/ui/lib/tap-guard'

import styles from '../styles.css?url'

const Toaster = lazy(() => import('@durein/ui/sonner').then((m) => ({ default: m.Toaster })))

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#ffffff' },
      { name: 'robots', content: 'noindex, nofollow' },
      { name: 'description', content: '두레교회 섬김표' },
      { title: '두레인' },
    ],
    links: [
      { rel: 'stylesheet', href: styles },
      {
        rel: 'preload',
        href: '/fonts/PretendardVariable.woff2',
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous',
      },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: ReactNode }) {
  useMomentumTapGuard()

  return (
    <html lang="ko">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh font-sans">
        {children}
        <Suspense>
          <Toaster />
        </Suspense>
        <Scripts />
      </body>
    </html>
  )
}
