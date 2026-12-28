import type { HeaderBlock } from './types'

export type HeaderPeople = { leader: string; speaker: string; speakerRole: string; rest: string }

const LEGACY = /^\s*사회\s*:?\s*(.*?)\s*·\s*(설교|특강|말씀|인도)\s*:?\s*(.*?)\s*$/

export function headerPeople(block: HeaderBlock): HeaderPeople {
  if (block.leader !== undefined || block.speaker !== undefined) {
    return {
      leader: block.leader ?? '',
      speaker: block.speaker ?? '',
      speakerRole: block.speakerRole || '설교',
      rest: block.lines,
    }
  }
  const [first = '', ...others] = block.lines.split('\n')
  const match = LEGACY.exec(first)
  if (!match) return { leader: '', speaker: '', speakerRole: '설교', rest: block.lines }
  return { leader: match[1], speaker: match[3], speakerRole: match[2], rest: others.join('\n') }
}

export function withHeaderPeople(block: HeaderBlock, people: HeaderPeople): HeaderBlock {
  return {
    ...block,
    leader: people.leader,
    speaker: people.speaker,
    speakerRole: people.speakerRole,
    lines: people.rest,
  }
}

export function headerLine(block: HeaderBlock) {
  if (block.leader === undefined && block.speaker === undefined) return block.lines.trim()
  const people = `사회 ${block.leader ?? ''} · ${block.speakerRole || '설교'} ${block.speaker ?? ''}`
    .replace(/ +/g, ' ')
    .trim()
  return [people, block.lines.trim()].filter(Boolean).join('\n')
}
