import { createCsrfMiddleware, createMiddleware, createStart } from '@tanstack/react-start'
import { setResponseHeader } from '@tanstack/react-start/server'

const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn',
})

const noIndexMiddleware = createMiddleware().server(({ next }) => {
  setResponseHeader('X-Robots-Tag', 'noindex, nofollow')
  return next()
})

export const startInstance = createStart(() => ({
  requestMiddleware: [noIndexMiddleware, csrfMiddleware],
}))
