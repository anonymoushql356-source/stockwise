// End-to-end smoke test for Silicon CEO. Builds must already exist in dist/ (pnpm build).
// The flow exercises the real CEO UI, chained quarterly choices, and Live Fab controls.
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
  if (await active(page, 'recap')) await page.click('[data-screen="recap"] [data-action="continue-recap"]')
  if (await active(page, 'event')) await page.click('[data-screen="event"] [data-action="event-choice"][data-choice="choice-a"]')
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
  if (!(await page.locator('.onboarding.is-visible').count())) throw new Error('first-time guide did not appear on the first HUD')
  if (!(await page.locator('.stage-rail .stage-node').count() === 5)) throw new Error('five-stage rail did not render')
  if (!(await page.locator('.decision-card').count() === 4)) throw new Error('four chained strategic choices did not render')
  if (await page.locator('.decision-card .decision-best-for').count() !== 4) throw new Error('decision Best for labels did not render')
  if (!(await page.locator('.objective-strip').count())) throw new Error('current objective strip did not render')
  if (!(await page.locator('[data-slot="objective-title"]').textContent()).trim()) throw new Error('current objective title did not render')
  if (!(await page.locator('[data-slot="objective-bar"]').count())) throw new Error('current objective progress bar did not render')
  if (!(await page.locator('.factory-view').count())) throw new Error('fabrication page did not render')
  if (await page.locator('.fab-station').count() !== 3) throw new Error('three Live Fab station labels did not render')
  if (await page.locator('.fab-station .fab-hotspot').count() !== 3) throw new Error('Live Fab station hotspots did not render')
  await page.click('[data-fab-station="fab.machine"]')
  await page.waitForSelector('.fab-console.is-visible')
  if ((await page.locator('[data-action="fab-toggle"]').getAttribute('aria-expanded')) !== 'true') throw new Error('fab toggle did not open with station console')
  await page.click('[data-action="fab-toggle"]')
  if (await page.locator('.fab-console.is-visible').count()) throw new Error('fab toggle did not collapse the console')
  await page.click('[data-action="fab-toggle"]')
  await page.waitForSelector('.fab-console.is-visible')
  await page.click('[data-fab-action="calibrate"]')
  if (!(await page.locator('[data-slot="fab-status"]').textContent()).includes('SPENT')) throw new Error('fab intervention did not update state')
  if (await page.locator('.fab-console.is-visible').count()) throw new Error('fab console did not dismiss after intervention')
  if (!(await page.locator('.achievement-strip').count())) throw new Error('achievement strip did not render')
  await page.click('[data-action="roadmap"]')
  await page.waitForSelector('[data-screen="roadmap"].is-active')
  if (!(await page.locator('.roadmap-quarter').count() === 32)) throw new Error('32-quarter roadmap did not render')
  await page.click('[data-action="back-hud"]')
  await page.waitForSelector('[data-screen="hud"].is-active')

  for (let quarter = 0; quarter < 3; quarter += 1) {
    await page.locator('[data-decision]').first().click()
    if (quarter === 0 && !(await page.locator('.onboarding.is-visible').count())) throw new Error('first-time guide dismissed before the first quarter completed')
    await page.click('[data-action="commit"]')
    if (!(await active(page, 'confirm'))) throw new Error('commit confirmation preview did not render')
    for (const slot of ['cash', 'share', 'research', 'yield', 'risk']) {
      if (!(await page.locator(`[data-slot="commit-${slot}"]`).count())) throw new Error(`commit preview ${slot} did not render`)
    }
    if (quarter === 0) {
      await page.click('[data-action="cancel-commit"]')
      if (!(await active(page, 'hud'))) throw new Error('commit preview cancel did not return to HUD')
      await page.click('[data-action="commit"]')
      if (!(await active(page, 'confirm'))) throw new Error('commit preview did not reopen after cancellation')
    }
    if (!(await page.locator('[data-slot="year-quarter"]').textContent()).includes(`Q${quarter + 1}`)) throw new Error('quarter advanced before commit confirmation')
    await page.click('[data-action="confirm-commit"]')
    if (!(await active(page, 'recap'))) throw new Error('post-quarter recap did not render')
    if (quarter === 0 && await page.locator('.onboarding.is-visible').count()) throw new Error('first-time guide did not dismiss after the first quarter')
    if (!(await page.locator('[data-slot="recap-cash-delta"]').count())) throw new Error('cash recap impact did not render')
    if (!(await page.locator('[data-slot="recap-yield-delta"]').count())) throw new Error('yield recap impact did not render')
    if (!(await page.locator('[data-slot="recap-share-delta"]').count())) throw new Error('market-share recap impact did not render')
    await settleOverlays(page)
  }
  if (!(await page.locator('[data-slot="year-quarter"]').textContent()).includes('Q4')) throw new Error('quarter loop did not reach Q4')
  await page.screenshot({ path: `${out}/02-ceo-hud.png` })

  await page.click('[data-action="pause"]')
  await page.waitForSelector('[data-screen="pause"].is-active')
  await page.click('[data-screen="pause"] [data-action="settings"]')
  await page.waitForSelector('[data-screen="settings"].is-active')
  await page.click('[data-setting="reducedMotion"]')
  if (await page.locator('.fab-station .fab-hotspot').evaluateAll(elements => elements.some(element => getComputedStyle(element).animationName !== 'none'))) throw new Error('Live Fab station hotspot animation was not suppressed in reduced-motion mode')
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
  if (!(await phonePage.locator('.objective-strip').count())) throw new Error('mobile current objective strip did not render')
  if (await phonePage.locator('.page-tabs .tab-icon').count() !== 3) throw new Error('mobile HUD tab icons did not render')
  if ((await phonePage.locator('.page-tabs [data-page="0"]').getAttribute('aria-pressed')) !== 'true') throw new Error('strategy tab did not start active')
  await phonePage.tap('.page-tabs [data-page="1"]')
  if ((await phonePage.locator('.page-tabs [data-page="1"]').getAttribute('aria-pressed')) !== 'true') throw new Error('Live Fab tab did not become active')
  if (await phonePage.locator('.fab-console.is-visible').count()) throw new Error('mobile Live Fab console opened without the touch toggle')
  await phonePage.tap('[data-fab-station="fab.machine"]')
  if (await phonePage.locator('.fab-console.is-visible').count()) throw new Error('mobile station tap opened the Live Fab console')
  await phonePage.tap('[data-action="fab-toggle"]')
  await phonePage.waitForSelector('.fab-console.is-visible')
  await phonePage.tap('[data-action="fab-toggle"]')
  if (await phonePage.locator('.fab-console.is-visible').count()) throw new Error('mobile Live Fab toggle did not close the console')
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
