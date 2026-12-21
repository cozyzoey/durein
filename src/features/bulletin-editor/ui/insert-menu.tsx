import {
  CalendarClock,
  Columns3,
  Heading2,
  Heading3,
  Image,
  LayoutList,
  List,
  ListOrdered,
  Megaphone,
  Minus,
  RefreshCw,
  Rows3,
  ScrollText,
  Table2,
  Type,
} from 'lucide-react'
import { type KeyboardEvent as ReactKeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { cn } from '@/shared/lib/utils'

export type InsertKey =
  | 'inline-table'
  | 'inline-image'
  | 'inline-h2'
  | 'inline-h3'
  | 'inline-ol'
  | 'inline-ul'
  | 'inline-hr'
  | 'text'
  | 'header'
  | 'order'
  | 'news'
  | 'schedule'
  | 'image'
  | 'roster'
  | 'scripture'

type Item = { key: InsertKey; label: string; hint: string; icon: ReactNode; group: string; words: string }

const ITEMS: Item[] = [
  { key: 'inline-table', label: '표', hint: '행·열 추가, 칸 합치기, 선 모양', icon: <Table2 />, group: '이 글 안에', words: 'table pyo' },
  { key: 'inline-image', label: '이미지', hint: '글 사이에 사진·약도', icon: <Image />, group: '이 글 안에', words: 'image img' },
  { key: 'inline-h2', label: '큰 제목', hint: '면 제목', icon: <Heading2 />, group: '이 글 안에', words: 'h2 title' },
  { key: 'inline-h3', label: '작은 제목', hint: '소제목', icon: <Heading3 />, group: '이 글 안에', words: 'h3' },
  { key: 'inline-ol', label: '번호 목록', hint: '1. 2. 3.', icon: <ListOrdered />, group: '이 글 안에', words: 'ol number' },
  { key: 'inline-ul', label: '글머리 목록', hint: '• 점 목록', icon: <List />, group: '이 글 안에', words: 'ul bullet' },
  { key: 'inline-hr', label: '구분선', hint: '가로줄', icon: <Minus />, group: '이 글 안에', words: 'hr line' },
  { key: 'text', label: '글', hint: '서식·표·이미지를 자유롭게', icon: <Type />, group: '새 블록', words: 'text 글상자' },
  { key: 'header', label: '예배 제목줄', hint: '예배 이름, 시간, 사회·설교', icon: <Rows3 />, group: '새 블록', words: 'header 제목' },
  { key: 'order', label: '예배 순서표', hint: '기립 표시, Enter로 행 추가', icon: <LayoutList />, group: '새 블록', words: 'order 순서' },
  { key: 'news', label: '교회소식', hint: '번호 목록, 줄바꿈은 작은 글씨', icon: <Megaphone />, group: '새 블록', words: 'news 소식' },
  { key: 'schedule', label: '예배시간 표', hint: '예배 이름, 시간, 장소', icon: <CalendarClock />, group: '새 블록', words: 'schedule 시간' },
  { key: 'image', label: '이미지 틀', hint: '약도, 포스터, 사진', icon: <Columns3 />, group: '새 블록', words: 'image 사진' },
  { key: 'roster', label: '섬김·봉사 표', hint: '섬김표·봉사표에서 채워요', icon: <RefreshCw />, group: '자동으로 채우는 블록', words: 'roster 섬김 봉사' },
  { key: 'scripture', label: '성경 본문', hint: '붙여넣으면 절 번호로 나눠요', icon: <ScrollText />, group: '자동으로 채우는 블록', words: 'scripture 성경' },
]

export function InsertMenu({
  at,
  inline,
  onPick,
  onClose,
}: {
  at: DOMRect
  inline: boolean
  onPick: (key: InsertKey) => void
  onClose: (restoreFocus: boolean) => void
}) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: at.left, top: at.bottom + 6 })
  const items = ITEMS.filter((item) => (inline || !item.key.startsWith('inline-')) && rank(item, query) > 0).sort(
    (a, b) => rank(b, query) - rank(a, query),
  )
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const h = el.offsetHeight
    const top = at.bottom + 6 + h > window.innerHeight - 8 ? Math.max(8, at.top - h - 6) : at.bottom + 6
    setPos({ left: Math.min(at.left, window.innerWidth - el.offsetWidth - 8), top })
  }, [at, items.length])

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  useEffect(() => {
    function onDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) closeRef.current(false)
    }
    window.addEventListener('pointerdown', onDown, true)
    return () => window.removeEventListener('pointerdown', onDown, true)
  }, [])

  function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const delta = event.key === 'ArrowDown' ? 1 : -1
      setActive((items.length + active + delta) % Math.max(1, items.length))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (items[active]) onPick(items[active].key)
    } else if (event.key === 'Escape' || (event.key === 'Backspace' && !query)) {
      event.preventDefault()
      event.stopPropagation()
      onClose(true)
    }
  }

  return createPortal(
    <div
      ref={ref}
      className="bg-popover fixed z-[60] flex max-h-[min(500px,72vh)] w-80 flex-col rounded-2xl p-1.5 shadow-[0_2px_6px_rgb(25_31_40/0.12),0_14px_40px_rgb(25_31_40/0.16)]"
      style={{ left: pos.left, top: pos.top }}
    >
      <input
        autoFocus
        role="combobox"
        aria-expanded
        aria-controls="insert-menu-list"
        aria-label="찾기"
        placeholder="찾기 (표, 이미지, 순서…)"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
        className="bg-muted mb-1 h-11 shrink-0 rounded-xl px-3 text-base outline-none"
      />
      <div ref={list} id="insert-menu-list" role="listbox" aria-label="추가할 블록" className="overflow-y-auto" onMouseDown={(event) => event.preventDefault()}>
        {items.length === 0 && <div className="text-muted-foreground px-3 py-3 text-base">맞는 항목이 없어요</div>}
        {items.map((item, index) => {
          const header = item.group !== items[index - 1]?.group ? item.group : null
          return (
            <div key={item.key}>
              {header && <div className="text-muted-foreground px-3 pt-2.5 pb-1 text-base font-semibold">{header}</div>}
              <button
                type="button"
                role="option"
                aria-selected={index === active}
                onPointerEnter={() => setActive(index)}
                onClick={() => onPick(item.key)}
                className={cn(
                  'flex min-h-13 w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left',
                  index === active && 'bg-accent',
                )}
              >
                <span className="bg-background text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg border [&_svg]:size-5">
                  {item.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-base font-semibold">{item.label}</span>
                  <span className="text-muted-foreground block truncate text-base">{item.hint}</span>
                </span>
              </button>
            </div>
          )
        })}
      </div>
    </div>,
    document.body,
  )
}

function rank(item: Item, query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return 1
  if (item.label.startsWith(q)) return 3
  if (item.label.includes(q) || item.words.toLowerCase().includes(q)) return 2
  return item.hint.includes(q) ? 1 : 0
}
