import { Link, type LinkComponentProps } from '@tanstack/react-router'
import type { ComponentProps } from 'react'

type AppLinkProps = Omit<ComponentProps<'a'>, 'href'> & { href: string }

export function AppLink({ href, ...props }: AppLinkProps) {
  const target = { href } as unknown as LinkComponentProps
  return <Link {...target} {...props} />
}
