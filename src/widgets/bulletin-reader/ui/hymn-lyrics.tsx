import { type Hymn, hymnStanzas } from '@/entities/hymn/model/hymn'

export function HymnLyrics({ hymns }: { hymns: Hymn[] }) {
  return hymns.map((hymn) => {
    const stanzas = hymnStanzas(hymn.lyrics)
    return (
      <section key={hymn.no} className="enter px-4 pt-7 pb-8 md:px-8 lg:px-0 lg:pt-8 lg:pb-10">
        <p className="text-base font-semibold text-primary">찬송가 {hymn.no}장</p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight break-keep md:text-[28px]">{hymn.title}</h2>
        <ol className="mt-3 flex flex-col gap-5">
          {stanzas.map((stanza, i) => (
            <li key={i} className="flex gap-2.5 text-[17px] leading-[1.65] md:text-lg lg:text-[19px] lg:leading-[1.75]">
              {stanzas.length > 1 && <span className="w-9 shrink-0 font-bold text-primary">{stanza.label}</span>}
              <span className="whitespace-pre-line break-keep">{stanza.text}</span>
            </li>
          ))}
        </ol>
      </section>
    )
  })
}
