import { test, expect } from '@playwright/test'
import type { APIRequestContext, BrowserContext } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const liveOrigin = 'https://maptelabridge.com'
const beaconUrl = 'https://static.cloudflareinsights.com/beacon.min.js'
const beaconSelector = `script[src="${beaconUrl}"]`

async function servePublishedSiteLocally(context: BrowserContext, request: APIRequestContext) {
  await context.route(/^https:\/\/(?:www\.)?maptelabridge\.com\//, async route => {
    const url = new URL(route.request().url())
    const response = await request.get('http://127.0.0.1:4173' + url.pathname + url.search)
    await route.fulfill({ response })
  })
}

test('local app and both guide languages do not load live analytics', async ({ page }) => {
  const external: string[] = []
  page.on('request', request => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== 'http://127.0.0.1:4173') external.push(request.url())
  })
  for (const path of ['/', '/guides/', '/tr/guides/json-editor/']) {
    await page.goto(path)
    await expect(page.locator('script[src$="web-analytics.js"]')).toHaveCount(1)
    await expect(page.locator(beaconSelector)).toHaveCount(0)
  }
  expect(external).toEqual([])
})

test('published app and guides load the configured beacon once on HTTPS production hosts', async ({ page, context, request }) => {
  await servePublishedSiteLocally(context, request)
  const loads: string[] = []
  await context.route(beaconUrl, async route => {
    loads.push(route.request().url())
    await route.fulfill({
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
      body: 'document.documentElement.dataset.analyticsLoaded = "true"',
    })
  })
  for (const url of [liveOrigin + '/', liveOrigin + '/guides/', 'https://www.maptelabridge.com/tr/guides/json-editor/']) {
    const before = loads.length
    await page.goto(url)
    await expect.poll(() => loads.length).toBe(before + 1)
    await expect(page.locator('html')).toHaveAttribute('data-analytics-loaded', 'true')
    const beacon = page.locator(beaconSelector)
    await expect(beacon).toHaveCount(1)
    await expect(beacon).toHaveAttribute('type', 'module')
    expect(JSON.parse((await beacon.getAttribute('data-cf-beacon'))!)).toEqual({ token: '370dfa0602174ed280564c1f06cedfe9' })
    await page.addScriptTag({ url: new URL('/web-analytics.js', url).href })
    await expect(beacon).toHaveCount(1)
    expect(loads).toHaveLength(before + 1)
  }
})

test('blocked analytics leaves payload editing, downloads and guides usable', async ({ page, context, request }) => {
  await servePublishedSiteLocally(context, request)
  await context.route(beaconUrl, route => route.abort('blockedbyclient'))
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(liveOrigin + '/')
  await expect(page.getByRole('button', { name: 'Split view', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('textbox', { name: 'Payload', exact: true }).focus()
  const payload = '{"localEditing":"still works"}'
  await page.keyboard.insertText(payload)
  await expect(page.locator('.standalone .validation')).toContainText('Valid JSON')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download payload', exact: true }).click()
  expect(await readFile((await (await download).path())!, 'utf8')).toBe(payload)
  await page.goto(liveOrigin + '/guides/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inspect payloads. Compare changes. Map fields.')
  expect(errors).toEqual([])
})
