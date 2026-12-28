import { retargetDoc } from './doc'
import { newId } from './ids'
import { DOC_VERSION } from './migrate'
import { type Block, type BulletinDoc, type OrderRow, PANEL_KEYS, type PanelKey } from './types'

function row(stand: boolean, name: string, content: string, by: string): OrderRow {
  return { id: newId(), stand, name, content, by }
}

export function templateDoc(date: string): BulletinDoc {
  const doc: BulletinDoc = {
    version: DOC_VERSION,
    scale: { notice: 1, cover: 1, day: 1, pm: 1 },
    panels: {
      notice: [
        {
          id: newId(),
          type: 'news',
          title: '교회소식',
          items: [
            { id: newId(), text: '두레교회에 오신 모든 분들을 진심으로 환영합니다.' },
            { id: newId(), text: '' },
          ],
        },
        {
          id: newId(),
          type: 'roster',
          label: '이번주 봉사',
          boardId: 'volunteer',
          rows: [],
          frame: { x: 10.6, y: 98.9, w: 128.5, h: 42, align: 'top' },
        },
        {
          id: newId(),
          type: 'schedule',
          title: '예배시간',
          frame: { x: 10.6, y: 145.4, w: 78, h: 54, align: 'top' },
          rows: [
            { id: newId(), name: '주일낮예배', time: '오전 11:30', place: '' },
            { id: newId(), name: '주일오후예배', time: '오후 4:00', place: '' },
            { id: newId(), name: '교회학교', time: '오후 2:00', place: '' },
            { id: newId(), name: '수요성경공부', time: '', place: '' },
            { id: newId(), name: '금요심야기도', time: '', place: '' },
          ],
        },
        { id: newId(), type: 'reserved', label: '교회 지도', frame: { x: 93.1, y: 156.2, w: 45.1, h: 40, align: 'top' } },
      ],
      cover: [
        {
          id: newId(),
          type: 'cover',
          layout: 'date',
          frame: { x: 10.6, y: 8, w: 128.5, h: 8, align: 'top' },
          denomination: '대한예수교장로회',
          churchName: '두레교회',
          dateLabel: '',
          issueLabel: '',
          motto: '',
          footer: '',
        },
        {
          id: newId(),
          type: 'reserved',
          label: '표지 (용지에 인쇄됨)',
          frame: { x: 10.6, y: 20, w: 128.5, h: 180, align: 'top' },
        },
      ],
      day: [
        {
          id: newId(),
          type: 'header',
          title: '예배안내',
          time: '오전 11시 30분',
          lines: '',
          leader: '',
          speaker: '',
          speakerRole: '설교',
        },
        {
          id: newId(),
          type: 'order',
          rows: [
            row(false, '예배시작', '', '사회자'),
            row(true, '예배부름', '하나님은 영이시니', '사회자'),
            row(true, '찬송', '왕이신 나의 하나님', '다같이'),
            row(true, '신앙고백', '사도신경', '다같이'),
            row(false, '찬양', '', '다같이'),
            row(false, '대표기도', '', ''),
            row(false, '교회소식', '', '사회자'),
            row(false, '성경봉독', '', '사회자'),
            row(false, '찬양', '', '성가대'),
            row(false, '설교', '', '설교자'),
            row(false, '찬송', '', '다같이'),
            row(false, '봉헌기도', '', '설교자'),
            row(true, '찬양', '주님 다시 오실 때까지', '다같이'),
            row(true, '축도', '', '설교자'),
          ],
        },
        { id: newId(), type: 'scripture', passages: [{ id: newId(), label: '', verses: '' }] },
      ],
      pm: [
        {
          id: newId(),
          type: 'header',
          title: '오후예배',
          time: '오후 4시',
          lines: '',
          leader: '',
          speaker: '',
          speakerRole: '특강',
        },
        {
          id: newId(),
          type: 'order',
          rows: [
            row(false, '예배시작', '', '사회자'),
            row(true, '예배부름', '', '사회자'),
            row(true, '신앙고백', '사도신경', '다같이'),
            row(false, '찬양', '', '다같이'),
            row(false, '대표기도', '', ''),
            row(false, '특송', '', ''),
            row(false, '특강', '', '특강자'),
            row(false, '찬송', '', '다같이'),
            row(true, '축도', '', '목사님'),
          ],
        },
        {
          id: newId(),
          type: 'roster',
          label: '예배섬김',
          boardId: 'serving',
          rows: [],
          frame: { x: 10.6, y: 144, w: 128.5, h: 55.6, align: 'bottom' },
        },
      ],
    },
  }
  return retargetDoc(doc, date)
}

const LAYOUT_KEYS = new Set(['id', 'type', 'frame', 'font'])

function withContent(layout: Block, source: Block | undefined): Block {
  if (!source || source.type !== layout.type) return layout
  const content = Object.fromEntries(Object.entries(source).filter(([key]) => !LAYOUT_KEYS.has(key)))
  return { ...layout, ...content } as Block
}

function withFont(block: Block, font: Block['font']): Block {
  const next = { ...block, font }
  if (!font) delete next.font
  return next
}

export function applyTemplate(template: BulletinDoc, content: BulletinDoc | null, date: string): BulletinDoc {
  if (!content) return retargetDoc(template, date)
  const used = new Set<string>()
  const all = PANEL_KEYS.flatMap((panel) => content.panels[panel].map((block) => ({ panel, block })))
  function claim(match: { block: Block } | undefined) {
    if (match) used.add(match.block.id)
    return match?.block
  }
  function slot(panel: PanelKey, layout: Block) {
    const free = all.filter(({ block }) => !used.has(block.id) && block.type === layout.type)
    const source = claim(
      free.find(({ block }) => block.id === layout.id) ?? free.find((entry) => entry.panel === panel),
    )
    return withContent(layout, source)
  }
  function styleOf(panel: PanelKey, block: Block) {
    const flows = template.panels[panel].filter((b) => !b.frame)
    return (flows.find((b) => b.id === block.id) ?? flows.find((b) => b.type === block.type))?.font
  }
  const slots = Object.fromEntries(
    PANEL_KEYS.map((panel) => [
      panel,
      template.panels[panel].filter((b) => b.frame).map((layout) => slot(panel, layout)),
    ]),
  ) as BulletinDoc['panels']
  const panels = Object.fromEntries(
    PANEL_KEYS.map((panel) => {
      const flows = content.panels[panel]
        .filter((block) => !used.has(block.id) && block.type !== 'reserved')
        .map((block) => withFont({ ...block, frame: undefined }, styleOf(panel, block)))
      flows.forEach((block) => delete block.frame)
      return [panel, [...flows, ...slots[panel]]]
    }),
  ) as BulletinDoc['panels']
  return retargetDoc({ ...template, panels }, date)
}
