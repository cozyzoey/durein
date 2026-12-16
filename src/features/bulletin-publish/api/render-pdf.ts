import '@tanstack/react-start/server-only'

import chromium from '@sparticuz/chromium'
import puppeteer from 'puppeteer-core'

export async function renderPdf(url: string) {
  const localChrome = process.env.CHROME_EXECUTABLE_PATH
  const browser = await puppeteer.launch({
    executablePath: localChrome || (await chromium.executablePath()),
    args: localChrome ? ['--no-sandbox', '--disable-dev-shm-usage'] : chromium.args,
    headless: true,
  })
  try {
    const page = await browser.newPage()
    const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET
    if (bypass) await page.setExtraHTTPHeaders({ 'x-vercel-protection-bypass': bypass })
    const response = await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 })
    if (!response?.ok()) throw new Error(`print page ${response?.status()}`)
    await page.evaluate(() => document.fonts.ready)
    return await page.pdf({ printBackground: true, preferCSSPageSize: true })
  } finally {
    await browser.close()
  }
}
