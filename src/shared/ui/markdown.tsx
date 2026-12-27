import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { cn } from '@/shared/lib/utils'

function Heading({ children }: { children?: React.ReactNode }) {
  return <p className="font-semibold">{children}</p>
}

const components: Components = {
  h1: Heading,
  h2: Heading,
  h3: Heading,
  h4: Heading,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5">{children}</ol>,
  li: ({ children }) => <li className="pl-0.5">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-2">
      {children}
    </a>
  ),
  code: ({ children }) => <code className="bg-background rounded px-1">{children}</code>,
  pre: ({ children }) => <pre className="bg-background overflow-x-auto rounded-md p-2">{children}</pre>,
  blockquote: ({ children }) => <blockquote className="border-l-2 pl-3">{children}</blockquote>,
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="bg-border border-foreground/15 border-b-2 px-2 py-1 text-left font-semibold whitespace-nowrap first:sticky first:left-0 first:border-r-2">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-foreground/15 first:bg-muted min-w-20 border-b px-2 py-1 first:sticky first:left-0 first:border-r-2 first:font-semibold">
      {children}
    </td>
  ),
  hr: () => <hr className="border-border" />,
}

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2 leading-relaxed break-words', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  )
}
