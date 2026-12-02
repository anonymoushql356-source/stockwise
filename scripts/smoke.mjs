// End-to-end smoke test for Silicon CEO. Builds must already exist in dist/ (pnpm build).
// The flow exercises the real CEO UI and quarter/chip transitions in English and Chinese.
import { existsSync, mkdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

const port = 4300 + Math.floor(Math.random() * 500)
const url = `http://127.0.0.1:${port}/`
const out = process.env.SHOTS_DIR ?? 'shots'
mkdirSync(out, { recursive: true })

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: false })
let browser
const guard = setTimeout(() => fail('timed out'), 120_000)

function cleanup() {
  clearTimeout(guard)
  try { server.kill('SIGTERM') } catch {}
}

async function fail(message) {
  console.error(`smoke: FAIL — ${message}`)
  await browser?.close().catch(() => {})
  cleanup()
  process.exit(1)
}

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await fetch(url)).ok) return
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  throw new Error('preview server did not start')
}

async function active(page, screen) {
  return (await page.locator(`[data-screen="${screen}"].is-active`).count()) > 0
}

async function settleOverlays(page) {
  if (await active(page, 'event')) await page.click('[data-screen="event"] [data-action="event-choice"][data-choice="choice-a"]')
  if (await active(page, 'design')) {
    if (!(await page.locator('[data-slot="chip-components"]').textContent()).includes('No blocks')) throw new Error('chip placement readout did not initialize')
    for (const kind of ['cpu', 'cache', 'overclock', 'power']) await page.click(`[data-screen="design"] [data-chip-kind="${kind}"]`)
    if (!(await page.locator('[data-slot="chip-components"]').textContent()).includes('CPU')) throw new Error('chip placement readout did not update')
    await page.click('[data-screen="design"] [data-action="chip-submit"]')
  }
  if (!(await active(page, 'hud'))) await page.waitForSelector('[data-screen="hud"].is-active')
}

async function openGame(context, errors) {
  const page = await context.newPage()
  page.on('console', message => message.type() === 'error' && errors.push(message.text()))
  page.on('pageerror', error => errors.push(String(error)))
  page.on('response', response => response.status() >= 400 && errors.push(`HTTP ${response.status()} ${response.url()}`))
  await page.goto(url)
  await page.waitForSelector('[data-screen="title"].is-active', { timeout: 30_000 })
  await page.waitForTimeout(350)
  return page
}

try {
  await waitForServer()
  const executablePath = process.env.CHROME_PATH ?? (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  browser = await chromium.launch({
    executablePath,
    args: ['--ignore-gpu-blocklist', '--no-sandbox'],
  })
  const errors = []

  const en = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' })
  const page = await openGame(en, errors)
  await page.screenshot({ path: `${out}/01-title-en.png` })
  await page.click('[data-action="play"]')
  await page.waitForSelector('[data-screen="hud"].is-active')
  if (!(await page.locator('.stage-rail .stage-node').count() === 5)) throw new Error('five-stage rail did not render')
  if (!(await page.locator('.decision-card').count() === 6)) throw new Error('six strategic lanes did not render')
  if (!(await page.locator('.factory-view').count())) throw new Error('fabrication page did not render')
  await page.evaluate(() => window.__game?.ui?.showFabConsole?.('fab.machine'))
  await page.waitForSelector('.fab-console.is-visible')
  await page.click('[data-fab-action="calibrate"]')
  if (!(await page.locator('[data-slot="fab-status"]').textContent()).includes('SPENT')) throw new Error('fab intervention did not update state')
  await page.click('[data-action="roadmap"]')
  await page.waitForSelector('[data-screen="roadmap"].is-active')
  if (!(await page.locator('.roadmap-quarter').count() === 32)) throw new Error('32-quarter roadmap did not render')
  await page.click('[data-action="back-hud"]')
  await page.waitForSelector('[data-screen="hud"].is-active')

  for (let quarter = 0; quarter < 3; quarter += 1) {
    await page.click('[data-decision="volume"]')
    await page.click('[data-action="commit"]')
    await settleOverlays(page)
  }
  if (!(await page.locator('[data-slot="year-quarter"]').textContent()).includes('Q4')) throw new Error('quarter loop did not reach Q4')
  await page.screenshot({ path: `${out}/02-ceo-hud.png` })

  await page.click('[data-action="pause"]')
  await page.waitForSelector('[data-screen="pause"].is-active')
  await page.click('[data-screen="pause"] [data-action="settings"]')
  await page.waitForSelector('[data-screen="settings"].is-active')
  await page.click('[data-setting="reducedMotion"]')
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-screen="pause"].is-active')
  await page.click('[data-screen="pause"] [data-action="resume"]')
  await page.waitForSelector('[data-screen="hud"].is-active')
  await en.close()

  const zh = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'zh-CN' })
  const zhPage = await openGame(zh, errors)
  await zhPage.screenshot({ path: `${out}/03-title-zh.png` })
  await zh.close()

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US' })
  const phonePage = await openGame(phone, errors)
  await phonePage.tap('[data-action="play"]')
  await phonePage.waitForSelector('[data-screen="hud"].is-active')
  await phonePage.tap('[data-page="2"]')
  await phonePage.screenshot({ path: `${out}/04-phone-hud.png` })
  await phone.close()

  if (errors.length) throw new Error(`console errors:\n  ${errors.join('\n  ')}`)
  await browser.close()
  cleanup()
  console.log(`smoke: OK — screenshots in ${out}/`)
} catch (error) {
  await fail(error?.message ?? String(error))
}
