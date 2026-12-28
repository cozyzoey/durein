import { parseVerseLines } from '@/entities/bulletin/model/verses'
import type { Block } from '@/entities/bulletin/model/types'
import { headerLine } from '@/entities/bulletin/model/header'
import { safeImageSrc } from '@/entities/bulletin/model/rich'
import { cn } from '@durein/ui/lib/utils'

import { RichText } from './rich-text'
import s from './sheet.module.css'

function newsParts(text: string) {
  const [head, ...rest] = text.split('\n')
  return { head, sub: rest.join('\n').trim() }
}

export function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'cover':
      if (block.layout === 'date')
        return <div className={s.coverDate}>{[block.dateLabel, block.issueLabel].filter(Boolean).join(' | ')}</div>
      return (
        <div className={s.cover}>
          {block.denomination && <div className={s.denomination}>{block.denomination}</div>}
          <div className={s.churchName}>{block.churchName}</div>
          <div className={s.dateBox}>
            <span className={s.dateLabel}>{block.dateLabel}</span>
            {block.issueLabel && <span>{block.issueLabel}</span>}
          </div>
          {block.motto && <div className={s.motto}>{block.motto}</div>}
          {block.footer && <div className={s.coverFooter}>{block.footer}</div>}
        </div>
      )
    case 'header':
      return (
        <div className={s.header}>
          <div className={s.headerTop}>
            <span className={s.headerTitle}>{block.title}</span>
            {block.time && <span className={s.headerTime}>{block.time}</span>}
          </div>
          {headerLine(block) && <div className={s.headerLines}>{headerLine(block)}</div>}
        </div>
      )
    case 'order':
      return (
        <div className={s.order}>
          {block.rows.map((row) => (
            <div key={row.id} className={s.orderRow}>
              <span className={s.stand} aria-label={row.stand ? '일어서서' : undefined}>
                {row.stand ? '↑' : ''}
              </span>
              <span className={s.orderName}>{row.name}</span>
              <span className={s.orderContent}>{row.content}</span>
              <span className={s.orderBy}>{row.by}</span>
            </div>
          ))}
        </div>
      )
    case 'scripture':
      return (
        <div>
          {block.passages.map((passage) => (
            <div key={passage.id} className={s.passage}>
              {passage.label && <div className={s.pill}>{passage.label}</div>}
              <div className={s.verses}>
                {parseVerseLines(passage.verses).map((verse, i) => (
                  <div key={i} className={s.verse}>
                    <span className={s.verseNo}>{verse.no}</span>
                    <span>{verse.text}</span>
                  </div>
                ))}
                {!passage.verses.trim() && <span className={s.empty}>본문을 붙여넣으세요</span>}
              </div>
            </div>
          ))}
        </div>
      )
    case 'text':
      return (
        <div className={cn(s.text, block.boxed && s.boxed)}>
          <RichText doc={block.content} />
        </div>
      )
    case 'roster':
      return (
        <div>
          {block.label && <div className={s.pill}>{block.label}</div>}
          <table className={s.table}>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.id}>
                  <td className={s.roleCell}>{row.role}</td>
                  <td>{row.d1}</td>
                  <td>{row.p1}</td>
                  <td>{row.d2}</td>
                  <td>{row.p2}</td>
                </tr>
              ))}
              {block.rows.length === 0 && (
                <tr>
                  <td className={s.empty} colSpan={5}>
                    표에서 불러오기를 눌러 채우세요
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )
    case 'news':
      return (
        <div>
          {block.title && <div className={s.blockTitle}>{block.title}</div>}
          <ol className={s.news}>
            {block.items
              .filter((item) => item.text.trim())
              .map((item, i) => {
                const { head, sub } = newsParts(item.text)
                return (
                  <li key={item.id} className={s.newsItem}>
                    <span className={s.newsNo}>{i + 1}.</span>
                    <div>
                      <div>{head}</div>
                      {sub && <div className={s.newsSub}>{sub}</div>}
                    </div>
                  </li>
                )
              })}
          </ol>
        </div>
      )
    case 'schedule':
      return (
        <div>
          {block.title && <div className={s.pill}>{block.title}</div>}
          <table className={s.table}>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.id}>
                  <td className={s.roleCell}>{row.name}</td>
                  <td>{row.time}</td>
                  {block.rows.some((r) => r.place) && <td>{row.place}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    case 'image': {
      const src = safeImageSrc(block.src)
      return (
        <figure
          className={cn(
            s.image,
            block.align === 'left' && s.imageLeft,
            block.align === 'right' && s.imageRight,
            block.fit === 'cover' && s.imageCover,
          )}
        >
          <div className={s.imageBox}>{src && <img src={src} alt={block.caption} />}</div>
          {block.caption && <figcaption className={s.caption}>{block.caption}</figcaption>}
        </figure>
      )
    }
    case 'reserved':
      return <div className={s.reserved}>{block.label}</div>
  }
}
