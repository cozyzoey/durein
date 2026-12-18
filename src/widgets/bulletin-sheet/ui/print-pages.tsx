import { type BulletinDoc, SIDES } from '@/entities/bulletin/model/types'

import { SheetRoot, sheetClasses } from './sheet-root'
import { SpreadView } from './spread-view'

export function PrintPages({ doc, autoPrint = false }: { doc: BulletinDoc; autoPrint?: boolean }) {
  return (
    <>
      <style>{`@page { size: A4 landscape; margin: 0 } html, body { margin: 0; background: #fff } .print-page { width: 297mm; height: 210mm; overflow: hidden; break-after: page } .print-page:last-child { break-after: auto }`}</style>
      <SheetRoot variant="print" className={sheetClasses.printPage}>
        {SIDES.map((side) => (
          <div key={side.key} className="print-page">
            <SpreadView doc={doc} side={side.key} />
          </div>
        ))}
      </SheetRoot>
      {autoPrint && (
        <script
          dangerouslySetInnerHTML={{ __html: 'document.fonts.ready.then(() => setTimeout(() => window.print(), 300))' }}
        />
      )}
    </>
  )
}
