import { test, expect } from '@playwright/test'

const origin = 'https://maptelabridge.com'
const routes = ['/', ...['/guides/', '/tr/guides/'].flatMap(prefix => [prefix, ...['json-editor', 'xml-editor', 'log-viewer', 'payload-diff', 'field-mapping'].map(slug => prefix + slug + '/')])]

test('guide directory URLs serve guide HTML and missing guides return 404', async ({ request }) => {
  for (const route of ['/guides/', '/guides/json-editor/', '/tr/guides/', '/tr/guides/xml-editor/']) {
    const directory = await request.get(route + '?check=1')
    const explicit = await request.get(route + 'index.html')
    expect(directory.status(), route).toBe(200)
    expect(await directory.text()).toBe(await explicit.text())
    expect(await directory.text()).not.toContain('id="root"')
    const head = await request.head(route)
    expect(head.status(), route).toBe(200)
    expect(head.headers()['content-type']).toContain('text/html')
  }
  for (const route of ['/guides/not-a-page/', '/tr/guides/not-a-page/']) {
    expect((await request.get(route)).status(), route).toBe(404)
  }
})

test('sitemap pages have unique metadata, reciprocal languages and working local links and assets', async ({ page, request }) => {
  const robots = await request.get('/robots.txt')
  expect(robots.ok()).toBe(true)
  expect(await robots.text()).toContain('Sitemap: ' + origin + '/sitemap.xml')
  expect(await robots.text()).not.toContain('Disallow: /')
  const analytics = await request.get('/web-analytics.js')
  expect(analytics.status()).toBe(200)
  expect(analytics.headers()['content-type']).toMatch(/javascript/)
  const sitemap = await request.get('/sitemap.xml')
  expect(sitemap.ok()).toBe(true)
  const urls = await page.evaluate(xml => [...new DOMParser().parseFromString(xml, 'application/xml').getElementsByTagName('loc')].map(node => node.textContent), await sitemap.text())
  expect(urls).toEqual(routes.map(route => origin + route))
  const pages = new Map<string, { title: string; description: string; alternates: Record<string, string> }>()
  const resources = new Map<string, 'html' | 'css' | 'image'>()
  for (const route of routes) {
    const response = await request.get(route)
    expect(response.status(), route).toBe(200)
    expect(response.headers()['content-type']).toContain('text/html')
    const html = await response.text()
    const data = await page.evaluate(({ html, base }) => {
      const doc = new DOMParser().parseFromString(html, 'text/html')
      return {
        title: doc.title,
        description: doc.querySelector('meta[name="description"]')?.getAttribute('content') || '',
        canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),
        lang: doc.documentElement.lang,
        h1s: doc.querySelectorAll('h1').length,
        alternates: Object.fromEntries([...doc.querySelectorAll('link[hreflang]')].map(link => [link.getAttribute('hreflang')!, link.getAttribute('href')!])),
        jsonld: [...doc.querySelectorAll('script[type="application/ld+json"]')].map(script => JSON.parse(script.textContent || '')),
        scripts: [...doc.querySelectorAll('script:not([type="application/ld+json"])')].map(script => new URL(script.getAttribute('src') || '', base).href),
        content: doc.querySelector('main')?.textContent || '',
        links: [...doc.querySelectorAll('a[href], link[rel="stylesheet"], img[src]')].map(element => ({ url: new URL(element.getAttribute('href') || element.getAttribute('src')!, base).href, kind: element.tagName === 'IMG' ? 'image' : element.tagName === 'LINK' ? 'css' : 'html' })),
      }
    }, { html, base: origin + route })
    expect(data.title.length).toBeGreaterThan(20)
    expect(data.description.length).toBeGreaterThan(80)
    expect(data.canonical).toBe(origin + route)
    expect(data.jsonld).toHaveLength(1)
    expect(JSON.stringify(data.jsonld)).not.toContain('aggregateRating')
    if (route !== '/') {
      expect(data.h1s).toBe(1)
      expect(data.scripts).toEqual([origin + '/web-analytics.js'])
      expect(data.content.length).toBeGreaterThan(1000)
      expect(data.lang).toBe(route.startsWith('/tr/') ? 'tr' : 'en')
      expect(data.alternates[data.lang]).toBe(origin + route)
      expect(data.alternates['x-default']).toBe(data.alternates.en)
      if (route.endsWith('/log-viewer/')) {
        expect(data.content).toContain('Log view')
        expect(data.content).toContain('Copy view')
        expect(data.title).toContain(route.startsWith('/tr/') ? 'Gömülü JSON' : 'Embedded JSON')
      }
    } else {
      expect(data.scripts).toContain(origin + '/web-analytics.js')
      expect(html).toContain('google-site-verification')
      expect(JSON.stringify(data.jsonld)).toContain('WebApplication')
      expect(JSON.stringify(data.jsonld)).toContain('Log viewer with embedded JSON formatting')
      expect(data.description).toContain('embedded JSON')
    }
    pages.set(origin + route, data)
    for (const link of data.links) {
      const url = new URL(link.url)
      if (url.origin !== origin) continue
      if (link.kind === 'html') expect(routes, url.href).toContain(url.pathname)
      resources.set(url.pathname + url.search, link.kind as 'html' | 'css' | 'image')
    }
  }
  expect(new Set([...pages.values()].map(page => page.title)).size).toBe(routes.length)
  expect(new Set([...pages.values()].map(page => page.description)).size).toBe(routes.length)
  for (const [url, data] of pages) for (const lang of ['en', 'tr']) {
    const other = data.alternates[lang]
    if (other) expect(pages.get(other)?.alternates[url.includes('/tr/') ? 'tr' : 'en']).toBe(url)
  }
  for (const [url, kind] of resources) {
    const response = await request.get(url)
    expect(response.status(), url).toBe(200)
    const type = response.headers()['content-type']
    expect(type, url).toContain(kind === 'image' ? 'image/' : kind === 'css' ? 'text/css' : 'text/html')
  }
})

test('English and Turkish guides are readable without JavaScript and fit a mobile screen', async ({ browser }, testInfo) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  try {
    await page.goto('http://127.0.0.1:4173/tr/guides/json-editor/')
    await expect(page).toHaveTitle('Online JSON Editörü ve Formatlama | MaptelaBridge')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('JSON payloadlarını incelemek için bir editör')
    await expect(page.locator('.instructions li')).toHaveCount(5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath('guides-tr-mobile.png') })
    await page.getByText('JSON verisi sunucuya gönderiliyor mu?', { exact: true }).click()
    await expect(page.getByText(/Düzenleme, formatlama, doğrulama ve karşılaştırma tarayıcıda yapılır/)).toBeVisible()
    await page.getByRole('link', { name: 'English', exact: true }).click()
    await expect(page).toHaveURL(/\/guides\/json-editor\/$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('A JSON editor for inspecting real payloads')
    await page.goto('http://127.0.0.1:4173/tr/guides/log-viewer/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gömülü JSON içeren logları tek kod görünümünde oku')
    await expect(page.locator('.instructions li')).toHaveCount(5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByText('Copy view ile Download arasındaki fark nedir?', { exact: true }).click()
    await expect(page.getByText(/Copy view okunur gösterimi kopyalar/)).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('guides-log-tr-mobile.png') })
    for (const prefix of ['/guides/', '/tr/guides/']) {
      await page.goto('http://127.0.0.1:4173' + prefix + 'field-mapping/')
      const instructions = page.locator('.instructions')
      await expect(instructions).toContainText('1. Select source')
      await expect(instructions).toContainText('2. Match target')
      await expect(instructions).toContainText('No source field')
      await expect(instructions).toContainText('Default value')
      await expect(instructions).not.toContainText('Matches to add')
      await expect(instructions).not.toContainText('More actions')
      await expect(page.locator('.workspace-image img')).toHaveAttribute('src', /workspace\.png$/)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
    await page.setViewportSize({ width: 1366, height: 900 })
    await page.goto('http://127.0.0.1:4173/guides/')
    await page.screenshot({ path: testInfo.outputPath('guides-en-desktop.png') })
  } finally { await context.close() }
})

test('guide links open the requested work mode and keep the current analysis in its original tab', async ({ page, context }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.goto('/')
  const modes = page.getByRole('navigation', { name: 'Work mode' })
  await modes.getByRole('button', { name: 'Mapping', exact: true }).click()
  await page.goto('/guides/json-editor/')
  await page.getByRole('link', { name: /^Open Editor/ }).first().click()
  await expect(modes.getByRole('button', { name: 'Editor', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL('http://127.0.0.1:4173/')
  expect(new URL(page.url()).searchParams.has('mode')).toBe(false)
  await page.reload()
  await expect(modes.getByRole('button', { name: 'Editor', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/tr/guides/field-mapping/')
  await page.getByRole('link', { name: /^Mapping’i aç/ }).first().click()
  await expect(modes.getByRole('button', { name: 'Mapping', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL('http://127.0.0.1:4173/')
  expect(new URL(page.url()).searchParams.has('mode')).toBe(false)
  await page.getByLabel('INTEGRATION WORKSPACE').fill('Keep my integration analysis')
  const popup = context.waitForEvent('page')
  await page.getByRole('link', { name: 'Guides', exact: true }).click()
  const guide = await popup
  await expect(guide).toHaveURL(/\/guides\/$/)
  await expect(guide.getByRole('heading', { level: 1 })).toBeVisible()
  await guide.close()
  await expect(page.getByLabel('INTEGRATION WORKSPACE')).toHaveValue('Keep my integration analysis')
  await modes.getByRole('button', { name: 'Editor', exact: true }).click()
  await page.getByRole('textbox', { name: 'Payload', exact: true }).focus()
  await page.keyboard.insertText('{"keep":"editor document"}')
  await page.setViewportSize({ width: 820, height: 768 })
  const footerGuides = page.getByRole('navigation', { name: 'Tool guides', exact: true })
  await expect(footerGuides.getByRole('link', { name: 'Guides', exact: true })).toBeInViewport()
  const turkishPopup = context.waitForEvent('page')
  await footerGuides.getByRole('link', { name: 'Türkçe rehberler', exact: true }).click()
  const turkishGuide = await turkishPopup
  await expect(turkishGuide).toHaveURL(/\/tr\/guides\/$/)
  await expect(turkishGuide.locator('html')).toHaveAttribute('lang', 'tr')
  await turkishGuide.close()
  await expect(modes.getByRole('button', { name: 'Editor', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.standalone .view-lines')).toContainText('editor document')
  expect(await page.locator('.app-status').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  await modes.getByRole('button', { name: 'Mapping', exact: true }).click()
  await expect(footerGuides.getByRole('link', { name: 'Türkçe rehberler', exact: true })).toBeInViewport()
  await expect(page.getByLabel('INTEGRATION WORKSPACE')).toHaveValue('Keep my integration analysis')
  await expect(page).toHaveURL('http://127.0.0.1:4173/')
  expect(errors).toEqual([])
})
