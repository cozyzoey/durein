import { newId } from '@/entities/bulletin/model/ids'
import type {
  CoverBlock,
  HeaderBlock,
  NewsBlock,
  NewsItem,
  ReservedBlock,
  ScheduleBlock,
  ScheduleRow,
} from '@/entities/bulletin/model/types'
import { type HeaderPeople, headerPeople, withHeaderPeople } from '@/entities/bulletin/model/header'
import { ChoiceTabs } from '@durein/ui/choice-tabs'

import { AreaField, type RowColumn, RowList, TextField } from './fields'

export function CoverEditor({ block, onChange }: { block: CoverBlock; onChange: (b: CoverBlock) => void }) {
  const dateOnly = block.layout === 'date'
  return (
    <div className="grid gap-5 @sm:grid-cols-2">
      <ChoiceTabs
        className="rounded-[10px] @sm:col-span-2 [&>button]:rounded-[8px]"
        items={[
          { key: 'date', label: '날짜 한 줄' },
          { key: 'full', label: '표지 전체' },
        ]}
        value={block.layout}
        onChange={(layout) => onChange({ ...block, layout })}
      />
      {dateOnly && (
        <p className="text-muted-foreground text-base @sm:col-span-2">표지가 인쇄된 용지에는 날짜와 호수만 찍어요.</p>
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
          <div className="@sm:col-span-2">
            <AreaField label="표어" value={block.motto} onChange={(v) => onChange({ ...block, motto: v })} rows={2} />
          </div>
          <div className="@sm:col-span-2">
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
    <div className="flex flex-col gap-5">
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
  const people = headerPeople(block)

  function setPeople(patch: Partial<HeaderPeople>) {
    onChange(withHeaderPeople(block, { ...people, ...patch }))
  }

  return (
    <div className="grid gap-5 @md:grid-cols-2">
      <TextField label="제목" value={block.title} onChange={(v) => onChange({ ...block, title: v })} />
      <TextField label="시간" value={block.time} onChange={(v) => onChange({ ...block, time: v })} />
      <TextField
        label="사회자"
        value={people.leader}
        placeholder="○○○ 집사"
        onChange={(v) => setPeople({ leader: v })}
      />
      <div className="flex gap-2">
        <TextField
          className="w-24 shrink-0"
          label="구분"
          value={people.speakerRole}
          placeholder="설교"
          onChange={(v) => setPeople({ speakerRole: v })}
        />
        <TextField
          className="min-w-0 flex-1"
          label={`${people.speakerRole || '설교'}자`}
          value={people.speaker}
          placeholder="○○○ 목사"
          onChange={(v) => setPeople({ speaker: v })}
        />
      </div>
      <AreaField
        className="@md:col-span-2"
        label="추가 줄 (선택)"
        value={people.rest}
        onChange={(v) => setPeople({ rest: v })}
        rows={2}
        placeholder="찬양 인도, 기도 등 더 적을 내용"
      />
    </div>
  )
}

const NEWS_COLUMNS: RowColumn<NewsItem>[] = [
  {
    key: 'text',
    label: '소식',
    kind: 'area',
    track: 'minmax(0,1fr)',
    narrow: 'col-span-2 col-start-1 row-start-1',
    placeholder: '첫 줄은 제목, 둘째 줄부터는 들여쓴 하위 항목',
  },
]

export function NewsEditor({ block, onChange }: { block: NewsBlock; onChange: (b: NewsBlock) => void }) {
  return (
    <div className="flex flex-col gap-5">
      <TextField label="제목" value={block.title} onChange={(v) => onChange({ ...block, title: v })} />
      <RowList
        rows={block.items}
        onChange={(items) => onChange({ ...block, items })}
        columns={NEWS_COLUMNS}
        make={() => ({ id: newId(), text: '' })}
        addLabel="소식 추가"
      />
    </div>
  )
}

const SCHEDULE_COLUMNS: RowColumn<ScheduleRow>[] = [
  { key: 'name', label: '예배', track: 'minmax(0,1fr)', narrow: 'col-span-2 col-start-1 row-start-1', strong: true },
  { key: 'time', label: '시간', track: '8rem', narrow: 'col-start-1 row-start-2' },
  { key: 'place', label: '장소', track: '8rem', narrow: 'col-start-2 row-start-2' },
]

export function ScheduleEditor({ block, onChange }: { block: ScheduleBlock; onChange: (b: ScheduleBlock) => void }) {
  return (
    <div className="flex flex-col gap-5">
      <TextField label="제목" value={block.title} onChange={(v) => onChange({ ...block, title: v })} />
      <RowList
        rows={block.rows}
        onChange={(rows) => onChange({ ...block, rows })}
        columns={SCHEDULE_COLUMNS}
        make={() => ({ id: newId(), name: '', time: '', place: '' })}
        addLabel="줄 추가"
      />
    </div>
  )
}
