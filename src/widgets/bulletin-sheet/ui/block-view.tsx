import type { ReactNode } from 'react'

import { safeImageSrc } from '@/entities/bulletin/model/rich'
import { parseVerseLines } from '@/entities/bulletin/model/verses'
import type { Block } from '@/entities/bulletin/model/types'
import { cn } from '@/shared/lib/utils'

import { RichText } from './rich-text'
import s from './sheet.module.css'

export type FieldPath = (string | number)[]

export type FieldOptions = {
  multiline?: boolean
  placeholder?: string
  row?: { list: string; index: number }
}

export type BlockEdit = {
  field: (value: string, path: FieldPath, options?: FieldOptions) => ReactNode
  toggle: (path: FieldPath) => void
  verses: (value: string, path: FieldPath) => ReactNode
  rich: () => ReactNode
}

function newsParts(text: string) {
  const [head, ...rest] = text.split('\n')
  return { head, sub: rest.join('\n').trim() }
}

export function BlockView({ block, edit }: { block: Block; edit?: BlockEdit }) {
  const f = (value: string, path: FieldPath, options?: FieldOptions) =>
    edit ? edit.field(value, path, options) : value
  switch (block.type) {
    case 'cover':
      if (block.layout === 'date')
        return edit ? (
          <div className={s.coverDate}>
            {f(block.dateLabel, ['dateLabel'], { placeholder: '날짜' })} | {f(block.issueLabel, ['issueLabel'])}
          </div>
        ) : (
          <div className={s.coverDate}>{[block.dateLabel, block.issueLabel].filter(Boolean).join(' | ')}</div>
        )
      return (
        <div className={s.cover}>
          {(edit || block.denomination) && (
            <div className={s.denomination}>{f(block.denomination, ['denomination'], { placeholder: '교단' })}</div>
          )}
          <div className={s.churchName}>{f(block.churchName, ['churchName'])}</div>
          <div className={s.dateBox}>
            <span className={s.dateLabel}>{f(block.dateLabel, ['dateLabel'])}</span>
            {(edit || block.issueLabel) && <span>{f(block.issueLabel, ['issueLabel'])}</span>}
          </div>
          {(edit || block.motto) && (
            <div className={s.motto}>{f(block.motto, ['motto'], { placeholder: '표어', multiline: true })}</div>
          )}
          {(edit || block.footer) && (
            <div className={s.coverFooter}>{f(block.footer, ['footer'], { placeholder: '아래 글', multiline: true })}</div>
          )}
        </div>
      )
    case 'header':
      return (
        <div className={s.header}>
          <div className={s.headerTop}>
            <span className={s.headerTitle}>{f(block.title, ['title'], { placeholder: '예배 이름' })}</span>
            {(edit || block.time) && (
              <span className={s.headerTime}>{f(block.time, ['time'], { placeholder: '시간' })}</span>
            )}
          </div>
          {(edit || block.lines.trim()) && (
            <div className={s.headerLines}>
              {f(block.lines, ['lines'], { placeholder: '사회 · 설교', multiline: true })}
            </div>
          )}
        </div>
      )
    case 'order':
      return (
        <div className={s.order}>
          {block.rows.map((row, i) => (
            <div key={row.id} className={s.orderRow}>
              <span className={s.stand} aria-label={row.stand ? '일어서서' : undefined}>
                {edit ? (
                  <button
                    type="button"
                    className={s.standButton}
                    title="일어서서 표시"
                    onClick={() => edit.toggle(['rows', i, 'stand'])}
                  >
                    {row.stand ? '↑' : ''}
                  </button>
                ) : row.stand ? (
                  '↑'
                ) : (
                  ''
                )}
              </span>
              <span className={s.orderName}>
                {f(row.name, ['rows', i, 'name'], { placeholder: '순서', row: { list: 'rows', index: i } })}
              </span>
              <span className={s.orderContent}>
                {f(row.content, ['rows', i, 'content'], { multiline: true, row: { list: 'rows', index: i } })}
              </span>
              <span className={s.orderBy}>
                {f(row.by, ['rows', i, 'by'], { placeholder: '맡은 이', row: { list: 'rows', index: i } })}
              </span>
            </div>
          ))}
        </div>
      )
    case 'scripture':
      return (
        <div>
          {block.passages.map((passage, i) => (
            <div key={passage.id} className={s.passage}>
              {(edit || passage.label) && (
                <div className={s.pill}>{f(passage.label, ['passages', i, 'label'], { placeholder: '본문 제목' })}</div>
              )}
              {edit ? (
                edit.verses(passage.verses, ['passages', i, 'verses'])
              ) : (
                <div className={s.verses}>
                  {parseVerseLines(passage.verses).map((verse, j) => (
                    <div key={j} className={s.verse}>
                      <span className={s.verseNo}>{verse.no}</span>
                      <span>{verse.text}</span>
                    </div>
                  ))}
                  {!passage.verses.trim() && <span className={s.empty}>본문을 붙여넣으세요</span>}
                </div>
              )}
            </div>
          ))}
        </div>
      )
    case 'text':
      return (
        <div className={cn(s.text, block.boxed && s.boxed)}>{edit ? edit.rich() : <RichText doc={block.content} />}</div>
      )
    case 'roster':
      return (
        <div>
          {(edit || block.label) && <div className={s.pill}>{f(block.label, ['label'], { placeholder: '표 제목' })}</div>}
          <table className={s.table}>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={row.id}>
                  <td className={s.roleCell}>{f(row.role, ['rows', i, 'role'], { row: { list: 'rows', index: i } })}</td>
                  <td>{f(row.d1, ['rows', i, 'd1'], { row: { list: 'rows', index: i } })}</td>
                  <td>{f(row.p1, ['rows', i, 'p1'], { row: { list: 'rows', index: i } })}</td>
                  <td>{f(row.d2, ['rows', i, 'd2'], { row: { list: 'rows', index: i } })}</td>
                  <td>{f(row.p2, ['rows', i, 'p2'], { row: { list: 'rows', index: i } })}</td>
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
    case 'news': {
      const items = edit ? block.items : block.items.filter((item) => item.text.trim())
      return (
        <div>
          {(edit || block.title) && <div className={s.blockTitle}>{f(block.title, ['title'], { placeholder: '제목' })}</div>}
          <ol className={s.news}>
            {items.map((item, i) => {
              const { head, sub } = newsParts(item.text)
              return (
                <li key={item.id} className={s.newsItem}>
                  <span className={s.newsNo}>{i + 1}.</span>
                  {edit ? (
                    <div className={s.newsEdit}>
                      {f(item.text, ['items', i, 'text'], {
                        multiline: true,
                        placeholder: '소식을 쓰세요. 줄을 바꾸면 작은 글씨로 들어가요',
                        row: { list: 'items', index: i },
                      })}
                    </div>
                  ) : (
                    <div>
                      <div>{head}</div>
                      {sub && <div className={s.newsSub}>{sub}</div>}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      )
    }
    case 'schedule': {
      const place = edit || block.rows.some((r) => r.place)
      return (
        <div>
          {(edit || block.title) && <div className={s.pill}>{f(block.title, ['title'], { placeholder: '표 제목' })}</div>}
          <table className={s.table}>
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={row.id}>
                  <td className={s.roleCell}>{f(row.name, ['rows', i, 'name'], { row: { list: 'rows', index: i } })}</td>
                  <td>{f(row.time, ['rows', i, 'time'], { row: { list: 'rows', index: i } })}</td>
                  {place && <td>{f(row.place, ['rows', i, 'place'], { row: { list: 'rows', index: i } })}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    }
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
          {block.caption !== '' && (
            <figcaption className={s.caption}>{f(block.caption, ['caption'], { placeholder: '설명' })}</figcaption>
          )}
        </figure>
      )
    }
    case 'reserved':
      return <div className={s.reserved}>{block.label}</div>
  }
}
