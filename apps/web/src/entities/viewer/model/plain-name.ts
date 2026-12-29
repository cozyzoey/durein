const TITLE = '(?:(?:안수집사|장로|권사|목사|사모|집사|전도사|성도)님?|님)$'
const SPACED = new RegExp(`^(.{2,}?)\\s+${TITLE}`)
const ATTACHED = new RegExp(`^(.{3,}?)${TITLE}`)

export function plainName(name: string) {
  const trimmed = name.trim()
  return (SPACED.exec(trimmed) ?? ATTACHED.exec(trimmed))?.[1] ?? trimmed
}
