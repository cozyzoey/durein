type RawDoc = Record<string, unknown>

const MIGRATIONS: ((doc: RawDoc) => RawDoc)[] = []

export const DOC_VERSION = MIGRATIONS.length + 1

export function migrateDoc(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw
  let doc = raw as RawDoc
  while (typeof doc.version === 'number' && doc.version >= 1 && doc.version < DOC_VERSION) {
    doc = { ...MIGRATIONS[doc.version - 1](doc), version: doc.version + 1 }
  }
  return doc
}
