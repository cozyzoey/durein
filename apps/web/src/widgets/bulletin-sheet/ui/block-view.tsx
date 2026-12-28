import type { CSSProperties } from 'react'

import { parseVerseLines } from '@/entities/bulletin/model/verses'
import type { Block, HeaderBlock } from '@/entities/bulletin/model/types'
import { headerLine, headerPeople } from '@/entities/bulletin/model/header'
import { safeImageSrc } from '@/entities/bulletin/model/rich'
import { cn } from '@durein/ui/lib/utils'

import { RichText } from './rich-text'
import s from './sheet.module.css'

function newsParts(text: string) {
  const [head, ...rest] = text.split('\n')
  return { head, sub: rest.join('\n').trim() }
}

function spaced(role: string) {
  return role.length === 2 ? [...role].join(' ') : role
}

function Person({ role, value }: { role: string; value: string }) {
  const [name, ...title] = value.split(' ')
  return (
    <>
      {spaced(role)}: <strong>{name}</strong> {title.join(' ')}
    </>
  )
}

function HeaderLines({ block }: { block: HeaderBlock }) {
  const { leader, speaker, speakerRole, rest } = headerPeople(block)
  if (!leader && !speaker) return headerLine(block)
  return (
    <>
      <Person role="사회" value={leader} /> · <Person role={speakerRole} value={speaker} />
      {rest.trim() && `\n${rest.trim()}`}
    </>
  )
}

const WEEKDAY = /^[월화수목금토]요/

export function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'cover':
      if (block.layout === 'date')
        return (
          <div data-part="cover-date" className={s.coverDate}>
            {[block.dateLabel, block.issueLabel].filter(Boolean).join(' | ')}
          </div>
        )
      return (
        <div data-part="cover" className={s.cover}>
          {block.denomination && (
            <div data-part="denomination" className={s.denomination}>
              {block.denomination}
            </div>
          )}
          <div data-part="church-name" className={s.churchName}>
            {block.churchName}
          </div>
          <div data-part="date-box" className={s.dateBox}>
            <span data-part="date-label" className={s.dateLabel}>
              {block.dateLabel}
            </span>
            {block.issueLabel && <span>{block.issueLabel}</span>}
          </div>
          {block.motto && (
            <div data-part="motto" className={s.motto}>
              {block.motto}
            </div>
          )}
          {block.footer && (
            <div data-part="cover-footer" className={s.coverFooter}>
              {block.footer}
            </div>
          )}
        </div>
      )
    case 'header':
      return (
        <div data-part="header" className={s.header}>
          <div data-part="header-top" className={s.headerTop}>
            <span data-part="header-title" className={s.headerTitle}>
              {block.title}
            </span>
            {block.time && (
              <span data-part="header-time" className={s.headerTime}>
                {block.time}
              </span>
            )}
          </div>
          {headerLine(block) && (
            <div data-part="header-lines" className={s.headerLines}>
              <HeaderLines block={block} />
            </div>
          )}
        </div>
      )
    case 'order':
      return (
        <div data-part="order" className={cn(s.order, !block.rows.some((row) => row.stand) && s.orderFlat)}>
          {block.rows.map((row) => (
            <div key={row.id} data-part="order-row" className={s.orderRow}>
              <span data-part="order-stand" className={s.stand} aria-label={row.stand ? '일어서서' : undefined}>
                {row.stand ? '↑' : ''}
              </span>
              <span data-part="order-name" className={s.orderName}>
                {row.name}
              </span>
              <span data-part="order-content" className={s.orderContent}>
                {row.content}
              </span>
              <span data-part="order-by" className={s.orderBy}>
                {row.by}
              </span>
            </div>
          ))}
        </div>
      )
    case 'scripture':
      return (
        <div>
          {block.passages.map((passage) => (
            <div key={passage.id} data-part="passage" className={s.passage}>
              {passage.label && (
                <div data-part="label" className={s.pill}>
                  {passage.label}
                </div>
              )}
              <div data-part="verses" className={s.verses}>
                {parseVerseLines(passage.verses).map((verse, i) => (
                  <div key={i} data-part="verse" className={s.verse}>
                    <span data-part="verse-no" className={s.verseNo}>
                      {verse.no}
                    </span>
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
        <div data-part="text" className={s.text}>
          <RichText doc={block.content} />
        </div>
      )
    case 'roster':
      return (
        <div className={cn(s.roster, block.boardId === 'volunteer' && s.volunteer)}>
          {block.label && (
            <div data-part="label" className={s.pill}>
              {block.label}
            </div>
          )}
          <table
            data-part="table"
            className={s.table}
            style={{ '--role-chars': Math.max(3, ...block.rows.map((row) => row.role.length)) } as CSSProperties}
          >
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.id} data-part="row">
                  <td data-part="first-cell" className={s.roleCell}>
                    {row.role}
                  </td>
                  <td className={s.dateCell}>{row.d1}</td>
                  <td>{row.p1}</td>
                  <td className={s.dateCell}>{row.d2}</td>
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
          {block.title && (
            <div data-part="title" className={s.blockTitle}>
              {block.title}
            </div>
          )}
          <ol data-part="news" className={s.news}>
            {block.items
              .filter((item) => item.text.trim())
              .map((item, i) => {
                const { head, sub } = newsParts(item.text)
                return (
                  <li key={item.id} data-part="news-item" className={s.newsItem}>
                    <span data-part="news-no" className={s.newsNo}>
                      {i + 1}.
                    </span>
                    <div>
                      <div>{head}</div>
                      {sub && (
                        <div data-part="news-sub" className={s.newsSub}>
                          {sub}
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
          </ol>
        </div>
      )
    case 'schedule':
      return (
        <div className={s.schedule}>
          {block.title && (
            <div data-part="label" className={s.pill}>
              {block.title}
            </div>
          )}
          <div className={s.scheduleBox}>
            <table data-part="table" className={s.table}>
              <tbody>
                {block.rows.map((row, i) => (
                  <tr
                    key={row.id}
                    data-part="row"
                    className={cn(
                      WEEKDAY.test(row.name) && i > 0 && !WEEKDAY.test(block.rows[i - 1].name) && s.weekday,
                    )}
                  >
                    <td data-part="first-cell" className={s.roleCell}>
                      {row.name}
                    </td>
                    <td>
                      <span className={s.timeParts}>
                        {row.time.split(' ').map((part, n) => (
                          <span key={n}>{part} </span>
                        ))}
                      </span>
                    </td>
                    {block.rows.some((r) => r.place) && (
                      <td className={s.placeCell}>
                        {row.place && (
                          <span className={s.place}>
                            <span>{row.place}</span>
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )
    case 'image': {
      const src = safeImageSrc(block.src)
      return (
        <figure
          data-part="image"
          className={cn(
            s.image,
            block.align === 'left' && s.imageLeft,
            block.align === 'right' && s.imageRight,
            block.fit === 'cover' && s.imageCover,
          )}
        >
          <div data-part="image-box" className={s.imageBox}>
            {src && <img src={src} alt={block.caption} />}
          </div>
          {block.caption && (
            <figcaption data-part="caption" className={s.caption}>
              {block.caption}
            </figcaption>
          )}
        </figure>
      )
    }
    case 'reserved':
      return (
        <div data-part="reserved" className={s.reserved}>
          {block.label}
        </div>
      )
  }
}
