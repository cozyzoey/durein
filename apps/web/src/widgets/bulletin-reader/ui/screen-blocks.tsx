import { ArrowUp } from 'lucide-react'

import { headerLine } from '@/entities/bulletin/model/header'
import type { Block, HeaderBlock, NewsBlock, OrderBlock, ScriptureBlock } from '@/entities/bulletin/model/types'
import { parseVerseLines } from '@/entities/bulletin/model/verses'
import { cn } from '@durein/ui/lib/utils'
import { BlockView, SheetRoot } from '@/widgets/bulletin-sheet'

type Group = { id: string; header?: HeaderBlock; order?: OrderBlock; other?: Block }

function groupBlocks(blocks: Block[]) {
  const groups: Group[] = []
  for (const block of blocks) {
    const last = groups.at(-1)
    if (block.type === 'header') groups.push({ id: block.id, header: block })
    else if (block.type === 'order' && last?.header && !last.order) last.order = block
    else if (block.type === 'order') groups.push({ id: block.id, order: block })
    else groups.push({ id: block.id, other: block })
  }
  return groups
}

export function ScreenBlocks({ blocks }: { blocks: Block[] }) {
  return groupBlocks(blocks).map((group) => (
    <section key={group.id} className="enter px-4 pt-7 pb-8 md:px-8 lg:break-inside-avoid lg:px-0 lg:pt-8 lg:pb-10">
      {group.other ? <OtherCard block={group.other} /> : <ServiceCard header={group.header} order={group.order} />}
    </section>
  ))
}

function OtherCard({ block }: { block: Block }) {
  if (block.type === 'scripture') return <ScriptureCard block={block} />
  if (block.type === 'news') return <NewsCard block={block} />
  return (
    <SheetRoot variant="screen">
      <BlockView block={block} />
    </SheetRoot>
  )
}

function StandMark({ small }: { small?: boolean }) {
  return (
    <span
      aria-label="일어서서"
      className={cn(
        'bg-highlight text-highlight-foreground flex shrink-0 items-center justify-center',
        small ? 'size-5 rounded-md' : 'size-6 rounded-lg',
      )}
    >
      <ArrowUp className={small ? 'size-3' : 'size-3.5'} strokeWidth={2.6} />
    </span>
  )
}

function ServiceCard({ header, order }: { header?: HeaderBlock; order?: OrderBlock }) {
  const rows = order?.rows.filter((row) => row.name.trim() || row.content.trim()) ?? []
  return (
    <>
      {header && (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-2xl leading-snug font-extrabold tracking-tight md:text-[28px]">{header.title}</h2>
            {header.time && <span className="text-primary shrink-0 text-base font-semibold">{header.time}</span>}
          </div>
          {headerLine(header) && (
            <p className="text-muted-foreground mt-1 text-base whitespace-pre-line">{headerLine(header)}</p>
          )}
        </>
      )}
      {rows.length > 0 && (
        <ul className={cn('grid grid-cols-[auto_1fr_auto] gap-x-3', header && 'mt-3.5')}>
          {rows.map((row, i) => (
            <li
              key={row.id}
              className={cn(
                'col-span-full grid min-h-12 grid-cols-subgrid items-center py-2 text-base md:min-h-14 md:text-[17px]',
                (header || i > 0) && 'border-muted border-t',
              )}
            >
              <span className="w-18 font-semibold">{row.name}</span>
              <span className="min-w-0 text-center">{row.content}</span>
              <span className="text-muted-foreground flex items-center justify-end gap-3">
                {row.by}
                {row.stand && <StandMark />}
              </span>
            </li>
          ))}
        </ul>
      )}
      {rows.some((row) => row.stand) && (
        <p className="text-muted-foreground mt-2.5 flex items-center gap-1.5 text-base">
          <StandMark small />
          표시는 일어서서 함께해요
        </p>
      )}
    </>
  )
}

function ScriptureCard({ block }: { block: ScriptureBlock }) {
  return (
    <div className="flex flex-col gap-6">
      {block.passages.map((passage, i) => (
        <div key={passage.id}>
          {i === 0 && <p className="text-primary text-base font-semibold">오늘의 말씀</p>}
          {passage.label && (
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight md:text-[28px]">{passage.label}</h2>
          )}
          <div className="mt-3 flex flex-col gap-2.5">
            {parseVerseLines(passage.verses).map((verse, n) => (
              <p
                key={n}
                className="flex gap-2.5 text-[17px] leading-[1.65] md:text-lg lg:text-[19px] lg:leading-[1.75]"
              >
                {verse.no && <span className="text-primary shrink-0 font-bold">{verse.no}</span>}
                <span>{verse.text}</span>
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function NewsCard({ block }: { block: NewsBlock }) {
  const items = block.items.filter((item) => item.text.trim())
  return (
    <>
      <h2 className="text-2xl font-extrabold tracking-tight md:text-[28px]">{block.title || '교회소식'}</h2>
      <ol className="mt-3.5 flex flex-col gap-3.5 md:grid md:grid-cols-2 md:gap-x-12 lg:flex">
        {items.map((item, i) => {
          const [head, ...rest] = item.text.trim().split('\n')
          const sub = rest.join('\n').trim()
          return (
            <li key={item.id} className="flex gap-3 text-[17px] leading-[1.55]">
              <span className="bg-muted text-muted-foreground mt-px flex size-6.5 shrink-0 items-center justify-center rounded-full text-base font-bold">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p>{head}</p>
                {sub && <p className="text-muted-foreground mt-1 text-base whitespace-pre-line">{sub}</p>}
              </div>
            </li>
          )
        })}
      </ol>
    </>
  )
}
