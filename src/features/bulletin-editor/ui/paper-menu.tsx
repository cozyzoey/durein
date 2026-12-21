import { Ruler } from 'lucide-react'
import { useId } from 'react'

import { marginsOf, setMargins } from '@/entities/bulletin/model/layout'
import { setScale } from '@/entities/bulletin/model/doc'
import { type BulletinDoc, type Margins, PANEL_LABELS, type PanelKey } from '@/entities/bulletin/model/types'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'

const SIDES: { key: keyof Margins; label: string }[] = [
  { key: 'top', label: '위' },
  { key: 'bottom', label: '아래' },
  { key: 'left', label: '왼쪽' },
  { key: 'right', label: '오른쪽' },
]

function MarginField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-muted-foreground text-base">
        {label}
      </label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        step={0.5}
        min={0}
        max={60}
        value={value}
        onChange={(e) => Number.isFinite(e.target.valueAsNumber) && onChange(e.target.valueAsNumber)}
        className="h-11 text-base tabular-nums"
      />
    </div>
  )
}

export function PaperMenu({
  doc,
  panels,
  update,
}: {
  doc: BulletinDoc
  panels: readonly PanelKey[]
  update: (updater: (doc: BulletinDoc) => BulletinDoc, coalesce?: boolean) => void
}) {
  const margins = marginsOf(doc)
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary" className="press h-11 rounded-xl px-3.5 text-base">
          <Ruler /> 용지
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 rounded-2xl p-4">
        <h3 className="mb-2 text-base font-bold">여백 (mm)</h3>
        <div className="grid grid-cols-2 gap-3">
          {SIDES.map((side) => (
            <MarginField
              key={side.key}
              label={side.label}
              value={margins[side.key]}
              onChange={(v) => update((d) => setMargins(d, { ...marginsOf(d), [side.key]: v }), true)}
            />
          ))}
        </div>
        <h3 className="mt-5 mb-1 text-base font-bold">면 글자 배율</h3>
        <p className="text-muted-foreground mb-2 text-base">넘치는 면은 배율을 조금 줄여 맞춰요.</p>
        {panels.map((panel) => (
          <label key={panel} className="flex h-11 items-center gap-3 text-base">
            <span className="w-20 font-semibold">{PANEL_LABELS[panel]}</span>
            <input
              type="range"
              min={60}
              max={120}
              step={1}
              value={Math.round(doc.scale[panel] * 100)}
              onChange={(e) => update((d) => setScale(d, panel, Number(e.target.value) / 100), true)}
              className="flex-1"
            />
            <span className="w-12 text-right tabular-nums">{Math.round(doc.scale[panel] * 100)}%</span>
          </label>
        ))}
      </PopoverContent>
    </Popover>
  )
}
