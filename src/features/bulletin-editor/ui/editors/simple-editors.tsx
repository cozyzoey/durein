import { Plus } from 'lucide-react'

import { newId } from '@/entities/bulletin/model/ids'
import type { CoverBlock, HeaderBlock, NewsBlock, ReservedBlock, ScheduleBlock } from '@/entities/bulletin/model/types'
import { Button } from '@/shared/ui/button'
import { ChoiceTabs } from '@/shared/ui/choice-tabs'
import { Input } from '@/shared/ui/input'
import { Textarea } from '@/shared/ui/textarea'

import { insertItem, moveItem, removeItem, replaceItem } from '../../model/list'
import { AreaField, RowTools, TextField } from './fields'

export function CoverEditor({ block, onChange }: { block: CoverBlock; onChange: (b: CoverBlock) => void }) {
  const dateOnly = block.layout === 'date'
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <ChoiceTabs
        className="sm:col-span-2"
        items={[
          { key: 'date', label: '날짜 한 줄' },
          { key: 'full', label: '표지 전체' },
        ]}
        value={block.layout}
        onChange={(layout) => onChange({ ...block, layout })}
      />
      {dateOnly && (
        <p className="text-muted-foreground text-base sm:col-span-2">표지가 인쇄된 용지에는 날짜와 호수만 찍어요.</p>
      )}
      <TextField label="날짜" value={block.dateLabel} onChange={(v) => onChange({ ...block, dateLabel: v })} />
      <TextField label="호수" value={block.issueLabel} onChange={(v) => onChange({ ...block, issueLabel: v })} />
      {!dateOnly && (
        <>
          <TextField
            label="교단"
            value={block.denomination}
            onChange={(v) => onChange({ ...block, denomination: v })}
          />
          <TextField
            label="교회 이름"
            value={block.churchName}
            onChange={(v) => onChange({ ...block, churchName: v })}
          />
          <div className="sm:col-span-2">
            <AreaField label="표어" value={block.motto} onChange={(v) => onChange({ ...block, motto: v })} rows={2} />
          </div>
          <div className="sm:col-span-2">
            <AreaField
              label="아래쪽 교회 정보"
              value={block.footer}
              onChange={(v) => onChange({ ...block, footer: v })}
              rows={3}
              placeholder="주소, 전화, 섬기는 분들"
            />
          </div>
        </>
      )}
    </div>
  )
}

export function ReservedEditor({ block, onChange }: { block: ReservedBlock; onChange: (b: ReservedBlock) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <TextField
        label="이름"
        value={block.label}
        onChange={(v) => onChange({ ...block, label: v })}
        placeholder="교회 지도"
      />
      <p className="text-muted-foreground text-base">
        용지에 이미 인쇄된 자리예요. 편집할 때만 빗금으로 보이고 인쇄하지 않아요. 위치는 배치에서 옮겨요.
      </p>
    </div>
  )
}

export function HeaderEditor({ block, onChange }: { block: HeaderBlock; onChange: (b: HeaderBlock) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField label="제목" value={block.title} onChange={(v) => onChange({ ...block, title: v })} />
      <TextField label="시간" value={block.time} onChange={(v) => onChange({ ...block, time: v })} />
      <div className="sm:col-span-2">
        <AreaField
          label="사회·설교 줄"
          value={block.lines}
          onChange={(v) => onChange({ ...block, lines: v })}
          rows={2}
          placeholder="사회 홍길동 집사 · 설교 김목사 목사"
        />
      </div>
    </div>
  )
}

export function NewsEditor({ block, onChange }: { block: NewsBlock; onChange: (b: NewsBlock) => void }) {
  const items = block.items
  return (
    <div className="flex flex-col gap-3">
      <TextField label="제목" value={block.title} onChange={(v) => onChange({ ...block, title: v })} />
      <p className="text-muted-foreground text-base">둘째 줄부터는 들여쓴 하위 항목으로 보여요.</p>
      {items.map((item, i) => (
        <div key={item.id} className="flex items-start gap-2">
          <span className="w-6 pt-2.5 text-base font-semibold">{i + 1}.</span>
          <Textarea
            value={item.text}
            rows={Math.max(1, item.text.split('\n').length)}
            onChange={(e) => onChange({ ...block, items: replaceItem(items, i, { ...item, text: e.target.value }) })}
            className="min-h-11 flex-1 text-base"
            aria-label={`소식 ${i + 1}`}
          />
          <RowTools
            canUp={i > 0}
            canDown={i < items.length - 1}
            onUp={() => onChange({ ...block, items: moveItem(items, i, -1) })}
            onDown={() => onChange({ ...block, items: moveItem(items, i, 1) })}
            onRemove={() => onChange({ ...block, items: removeItem(items, i) })}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="h-11 self-start text-base"
        onClick={() => onChange({ ...block, items: insertItem(items, items.length, { id: newId(), text: '' }) })}
      >
        <Plus /> 소식 추가
      </Button>
    </div>
  )
}

export function ScheduleEditor({ block, onChange }: { block: ScheduleBlock; onChange: (b: ScheduleBlock) => void }) {
  const rows = block.rows
  return (
    <div className="flex flex-col gap-3">
      <TextField label="제목" value={block.title} onChange={(v) => onChange({ ...block, title: v })} />
      {rows.map((row, i) => (
        <div key={row.id} className="flex flex-wrap items-center gap-2 border-b pb-2 sm:flex-nowrap">
          <Input
            value={row.name}
            placeholder="예배"
            onChange={(e) => onChange({ ...block, rows: replaceItem(rows, i, { ...row, name: e.target.value }) })}
            className="h-11 min-w-0 flex-1 text-base"
            aria-label="예배 이름"
          />
          <Input
            value={row.time}
            placeholder="시간"
            onChange={(e) => onChange({ ...block, rows: replaceItem(rows, i, { ...row, time: e.target.value }) })}
            className="h-11 w-32 text-base"
            aria-label="시간"
          />
          <Input
            value={row.place}
            placeholder="장소"
            onChange={(e) => onChange({ ...block, rows: replaceItem(rows, i, { ...row, place: e.target.value }) })}
            className="h-11 w-28 text-base"
            aria-label="장소"
          />
          <RowTools
            canUp={i > 0}
            canDown={i < rows.length - 1}
            onUp={() => onChange({ ...block, rows: moveItem(rows, i, -1) })}
            onDown={() => onChange({ ...block, rows: moveItem(rows, i, 1) })}
            onRemove={() => onChange({ ...block, rows: removeItem(rows, i) })}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="h-11 self-start text-base"
        onClick={() => onChange({ ...block, rows: [...rows, { id: newId(), name: '', time: '', place: '' }] })}
      >
        <Plus /> 행 추가
      </Button>
    </div>
  )
}
