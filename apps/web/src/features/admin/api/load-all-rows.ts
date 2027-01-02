export const PAGE_SIZE = 1000

type Page<Row> = { data: Row[] | null; error: unknown }

export async function loadAllRows<Row>(loadPage: (from: number, to: number) => PromiseLike<Page<Row>>) {
  const rows: Row[] = []
  for (;;) {
    const { data, error } = await loadPage(rows.length, rows.length + PAGE_SIZE - 1)
    if (error || !data) return null
    rows.push(...data)
    if (data.length < PAGE_SIZE) return rows
  }
}
