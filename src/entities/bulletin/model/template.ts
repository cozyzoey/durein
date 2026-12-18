import { retargetDoc } from './doc'
import { newId } from './ids'
import { DOC_VERSION } from './migrate'
import type { BulletinDoc, OrderRow } from './types'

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
        { id: newId(), type: 'roster', label: '이번주 봉사', boardId: 'volunteer', rows: [] },
        {
          id: newId(),
          type: 'schedule',
          title: '예배시간',
          rows: [
            { id: newId(), name: '주일낮예배', time: '오전 11:30', place: '' },
            { id: newId(), name: '주일오후예배', time: '오후 4:00', place: '' },
            { id: newId(), name: '교회학교', time: '오후 2:00', place: '' },
            { id: newId(), name: '수요성경공부', time: '', place: '' },
            { id: newId(), name: '금요심야기도', time: '', place: '' },
          ],
        },
      ],
      cover: [
        {
          id: newId(),
          type: 'cover',
          denomination: '대한예수교장로회',
          churchName: '두레교회',
          dateLabel: '',
          issueLabel: '',
          motto: '',
          footer: '',
        },
      ],
      day: [
        { id: newId(), type: 'header', title: '예배안내', time: '오전 11시 30분', lines: '사회  · 설교 ' },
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
        { id: newId(), type: 'header', title: '오후예배', time: '오후 4시', lines: '사회  · 특강 ' },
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
        { id: newId(), type: 'roster', label: '예배섬김', boardId: 'serving', rows: [] },
      ],
    },
  }
  return retargetDoc(doc, date)
}
