import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const browserErrors = new WeakMap<Page, string[]>()
test.beforeEach(async ({ page, context }) => {
  const errors: string[] = []
  browserErrors.set(page, errors)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Split view', exact: true })).toHaveAttribute('aria-pressed', 'true')
})
test.afterEach(async ({ page }) => { expect(browserErrors.get(page)).toEqual([]) })

async function setText(page: Page, side: 'standalone' | 'standalone-secondary', text: string) {
  await page.locator(`.${side} .monaco-editor`).click({ position: { x: 140, y: 30 } })
  await page.keyboard.press('ControlOrMeta+a')
  await page.evaluate(value => navigator.clipboard.writeText(value), text)
  await page.keyboard.press('ControlOrMeta+v')
}

async function compare(page: Page) {
  await page.getByRole('button', { name: 'Show differences', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Payload text comparison', exact: true })).toBeVisible()
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).not.toHaveText('Comparing…')
}

async function editComparison(page: Page, side: 'Left' | 'Right', text: string) {
  await page.getByRole('textbox', { name: `${side} comparison payload`, exact: true }).focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.evaluate(value => navigator.clipboard.writeText(value), text)
  await page.keyboard.press('ControlOrMeta+v')
}

async function saveActive(page: Page) {
  const downloaded = page.waitForEvent('download')
  await page.keyboard.press('ControlOrMeta+s')
  return readFile((await (await downloaded).path())!, 'utf8')
}

test('consecutive added and removed lines are counted separately from groups in every format', async ({ page }, testInfo) => {
  const samples = [
    { format: 'JSON', left: '{\n  "id": 1,\n  "keep": true\n}', right: '{\n  "id": 1,\n  "extra": "a",\n  "extra2": "b",\n  "keep": true\n}' },
    { format: 'XML', left: '<root>\n  <id>1</id>\n  <keep>true</keep>\n</root>', right: '<root>\n  <id>1</id>\n  <extra>a</extra>\n  <extra2>b</extra2>\n  <keep>true</keep>\n</root>' },
    { format: 'IDoc XML', left: '<IDOC>\n  <DOCNUM>1</DOCNUM>\n  <MATNR>42</MATNR>\n</IDOC>', right: '<IDOC>\n  <DOCNUM>1</DOCNUM>\n  <FIELD>a</FIELD>\n  <FIELD2>b</FIELD2>\n  <MATNR>42</MATNR>\n</IDOC>' },
    { format: 'SQL', left: 'SELECT\n  id,\n  name\nFROM orders;', right: 'SELECT\n  id,\n  amount,\n  currency,\n  name\nFROM orders;' },
    { format: 'Plain Text', left: 'header\nid\nkeep\nfooter', right: 'header\nid\nextra\nanother\nkeep\nfooter' },
  ]
  const summary = page.getByRole('status', { name: 'Comparison result', exact: true })
  for (const sample of samples) {
    await page.getByLabel('Payload format', { exact: true }).selectOption(sample.format)
    await page.getByLabel('Second payload format', { exact: true }).selectOption(sample.format)
    await setText(page, 'standalone', sample.left)
    await setText(page, 'standalone-secondary', sample.right)
    await compare(page)
    await expect(summary).toHaveText('1 change group · 2 added lines · 0 removed lines')
    await expect(page.getByLabel('Current difference', { exact: true })).toHaveText('1 / 1')
    if (sample.format === 'JSON') await page.screenshot({ path: testInfo.outputPath('line-counts.png') })
    await editComparison(page, 'Right', sample.left)
    await expect(summary).toHaveText('No differences')
    await page.keyboard.press('ControlOrMeta+z')
    await expect(summary).toHaveText('1 change group · 2 added lines · 0 removed lines')
    await editComparison(page, 'Left', sample.right)
    await expect(summary).toHaveText('No differences')
    await editComparison(page, 'Right', sample.left)
    await expect(summary).toHaveText('1 change group · 0 added lines · 2 removed lines')
    await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
  }
})

test('both comparison panes are editable and keep changes and undo across views', async ({ page }) => {
  await setText(page, 'standalone', '{"n":1}')
  await setText(page, 'standalone-secondary', '{"n":2}')
  await compare(page)
  await editComparison(page, 'Right', '{"n":1}')
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('No differences')
  expect(await saveActive(page)).toBe('{"n":1}')
  await editComparison(page, 'Left', '{"n":3}')
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('1 change group · 1 added line · 1 removed line')
  expect(await saveActive(page)).toBe('{"n":3}')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('No differences')
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('1 change group · 1 added line · 1 removed line')
  await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
  await page.getByRole('textbox', { name: 'Payload', exact: true }).focus()
  expect(await saveActive(page)).toBe('{"n":3}')
  await page.getByRole('textbox', { name: 'Second payload', exact: true }).focus()
  expect(await saveActive(page)).toBe('{"n":1}')
  await page.getByRole('textbox', { name: 'Payload', exact: true }).focus()
  await page.keyboard.press('ControlOrMeta+z')
  await compare(page)
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('No differences')
  await page.getByRole('textbox', { name: 'Right comparison payload', exact: true }).focus()
  await page.keyboard.press('ControlOrMeta+z')
  expect(await saveActive(page)).toBe('{"n":2}')
  await page.keyboard.press('ControlOrMeta+Enter')
  expect(await saveActive(page)).toBe('{\n  "n": 2\n}')
  await page.getByRole('textbox', { name: 'Left comparison payload', exact: true }).focus()
  await page.keyboard.press('ControlOrMeta+Enter')
  expect(await saveActive(page)).toBe('{\n  "n": 1\n}')
  const modes = page.getByRole('navigation', { name: 'Work mode' })
  await modes.getByRole('button', { name: 'Mapping', exact: true }).click()
  await expect(page.locator('.workspace-state')).toHaveText('Sample workspace')
  await expect(page.locator('.mapping-table tbody tr')).toHaveCount(3)
})

test('normal editors fill their panes after comparison and window resizing', async ({ page }, testInfo) => {
  await setText(page, 'standalone', '{"left":"original"}')
  await setText(page, 'standalone-secondary', '{"right":"original"}')
  const separator = page.getByRole('separator', { name: 'Resize editor documents', exact: true })
  await separator.focus()
  await page.keyboard.press('ArrowRight')
  for (const width of [1920, 820, 1366]) {
    await compare(page)
    await page.setViewportSize({ width, height: 768 })
    await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
    await expect(separator).toHaveAttribute('aria-valuenow', '52')
    await expect.poll(async () => page.locator('.standalone-workbench .payload-panel:visible').evaluateAll(panels => panels.length === 2 && panels.every(panel => {
      const container = panel.querySelector<HTMLElement>('.monaco-container')!
      const editor = container.querySelector<HTMLElement>('.monaco-editor')!
      const guard = editor.querySelector<HTMLElement>('.overflow-guard')!
      return Math.abs(container.clientWidth - editor.offsetWidth) < 2 && Math.abs(container.clientHeight - editor.offsetHeight) < 2 && Math.abs(guard.offsetWidth - container.clientWidth) < 2
    }))).toBe(true)
    expect(await page.locator('.main-workspace').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  }
  await expect(page.locator('.standalone-workbench .payload-panel:visible')).toHaveCount(2)
  await page.screenshot({ path: testInfo.outputPath('editors-after-comparison.png') })
})

test('text comparison highlights changes for every format, including invalid payloads', async ({ page }, testInfo) => {
  const cases = [
    { format: 'JSON', left: '{\n  "name": "old",\n  "keep": true\n}', right: '{\n  "name": "new",\n  "keep": true\n}' },
    { format: 'XML', left: '<root>\n  <name>old</name>\n</root>', right: '<root>\n  <name>new</name>\n</root>' },
    { format: 'IDoc XML', left: '<IDOC>\n  <MATNR>old</MATNR>\n</IDOC>', right: '<IDOC>\n  <MATNR>new</MATNR>\n</IDOC>' },
    { format: 'Plain Text', left: 'old\nkeep', right: 'new\nkeep' },
    { format: 'SQL', left: "SELECT 'old'\nFROM orders;", right: "SELECT 'new'\nFROM orders;" },
    { format: 'JSON', left: '{invalid old', right: '{invalid new' },
  ]
  for (const sample of cases) {
    await page.getByLabel('Payload format', { exact: true }).selectOption(sample.format)
    await page.getByLabel('Second payload format', { exact: true }).selectOption(sample.format)
    await setText(page, 'standalone', sample.left)
    await setText(page, 'standalone-secondary', sample.right)
    await compare(page)
    await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('1 change group · 1 added line · 1 removed line')
    await expect(page.locator('.payload-diff .char-delete').first()).toBeVisible()
    await expect(page.locator('.payload-diff .char-insert').first()).toBeVisible()
    await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
  }
  await compare(page)
  await page.screenshot({ path: testInfo.outputPath('text-comparison-light.png') })
  await page.getByRole('button', { name: 'Switch to dark theme', exact: true }).click()
  await expect(page.locator('.payload-diff .monaco-diff-editor')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('text-comparison-dark.png') })
  await page.setViewportSize({ width: 820, height: 768 })
  expect(await page.locator('.app-header').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  expect(await page.getByRole('region', { name: 'Payload text comparison', exact: true }).evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
})

test('comparison handles identical, empty, one-sided, whitespace and line-ending changes', async ({ page }) => {
  await compare(page)
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('No differences')
  await expect(page.getByRole('button', { name: 'Next difference', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
  await page.getByTestId('payload-file').setInputFiles({ name: 'left.txt', mimeType: 'text/plain', buffer: Buffer.from('same\r\ntext\r\n') })
  await page.getByTestId('second-payload-file').setInputFiles({ name: 'right.txt', mimeType: 'text/plain', buffer: Buffer.from('same\ntext\n') })
  await expect(page.getByLabel('Second payload format', { exact: true })).toHaveValue('Plain Text')
  await compare(page)
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('Line endings differ')
  await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
  await setText(page, 'standalone', 'same text')
  await setText(page, 'standalone-secondary', 'same text')
  await compare(page)
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('No differences')
  await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
  await setText(page, 'standalone-secondary', '  same text  ')
  await compare(page)
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('1 change group · 1 added line · 1 removed line')
  await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
  await page.getByRole('textbox', { name: 'Payload', exact: true }).focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Backspace')
  await compare(page)
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('1 change group · 1 added line · 0 removed lines')
  await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
  await setText(page, 'standalone', 'left only')
  await page.getByRole('textbox', { name: 'Second payload', exact: true }).focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Backspace')
  await compare(page)
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('1 change group · 0 added lines · 1 removed line')
})

test('difference navigation wraps and synchronized scrolling keeps long payloads aligned', async ({ page }) => {
  const lines = Array.from({ length: 200 }, (_, index) => `Line ${index + 1}: unchanged content`)
  const modified = [...lines]
  modified[1] = 'Line 2: FIRST CHANGE'
  modified[180] = 'Line 181: SECOND CHANGE'
  await page.getByLabel('Payload format', { exact: true }).selectOption('Plain Text')
  await page.getByLabel('Second payload format', { exact: true }).selectOption('Plain Text')
  await setText(page, 'standalone', lines.join('\n'))
  await setText(page, 'standalone-secondary', modified.join('\n'))
  await compare(page)
  await expect(page.getByLabel('Current difference', { exact: true })).toHaveText('1 / 2')
  await expect(page.getByRole('status', { name: 'Comparison result', exact: true })).toHaveText('2 change groups · 2 added lines · 2 removed lines')
  await page.getByRole('button', { name: 'Next difference', exact: true }).click()
  await expect(page.getByLabel('Current difference', { exact: true })).toHaveText('2 / 2')
  await expect(page.locator('.payload-diff .modified .view-lines')).toContainText('SECOND CHANGE')
  await page.locator('.payload-diff .modified .view-lines').hover()
  await page.mouse.wheel(0, -300)
  await expect.poll(async () => {
    const firstLines = await page.locator('.payload-diff .monaco-editor .view-lines').evaluateAll(elements => elements.map(element => Math.min(...Array.from(element.querySelectorAll('.view-line'), line => Number(line.textContent?.match(/Line\s+(\d+)/)?.[1])).filter(Number.isFinite))))
    return firstLines.length === 2 && firstLines[0] === firstLines[1] && firstLines[0] > 100
  }).toBe(true)
  await page.getByRole('button', { name: 'Next difference', exact: true }).click()
  await expect(page.getByLabel('Current difference', { exact: true })).toHaveText('1 / 2')
  await page.getByRole('button', { name: 'Previous difference', exact: true }).click()
  await expect(page.getByLabel('Current difference', { exact: true })).toHaveText('2 / 2')
})

test('comparison preserves untouched raw downloads and is absent from Mapping', async ({ page }) => {
  const left = '{"id":9007199254740993,"id":-0}\r\n'
  const right = '<Root>\r\n<Value>İstanbul 😃</Value>\r\n</Root>\r\n'
  await page.getByTestId('payload-file').setInputFiles({ name: 'left.json', mimeType: 'application/json', buffer: Buffer.from(left) })
  await page.getByTestId('second-payload-file').setInputFiles({ name: 'right.xml', mimeType: 'application/xml', buffer: Buffer.from(right) })
  await expect(page.getByLabel('Second payload format', { exact: true })).toHaveValue('XML')
  await compare(page)
  const editor = page.getByRole('textbox', { name: /Right comparison payload/, exact: false })
  await editor.focus()
  await page.getByLabel('Workspace options', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'New document', exact: true })).toBeEnabled()
  await page.keyboard.press('Escape')
  const downloaded = page.waitForEvent('download')
  await page.keyboard.press('ControlOrMeta+s')
  expect(await readFile((await (await downloaded).path())!, 'utf8')).toBe(right)
  const modes = page.getByRole('navigation', { name: 'Work mode' })
  await modes.getByRole('button', { name: 'Mapping', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Show differences', exact: true })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Payload text comparison', exact: true })).toHaveCount(0)
  await expect(page.locator('.workspace-state')).toHaveText('Sample workspace')
  await modes.getByRole('button', { name: 'Editor', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Payload text comparison', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
  const original = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download payload', exact: true }).click()
  expect(await readFile((await (await original).path())!, 'utf8')).toBe(left)
  await compare(page)
  await page.getByRole('button', { name: 'Split view', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Payload text comparison', exact: true })).toHaveCount(0)
  await expect(page.locator('.standalone-workbench .monaco-editor:visible')).toHaveCount(1)
  await page.getByRole('button', { name: 'Split view', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Show differences', exact: true })).toHaveAttribute('aria-pressed', 'false')
})

test('returning from comparison preserves editor undo, bookmarks and tree state', async ({ page }) => {
  await setText(page, 'standalone', '{"keep":"left"}')
  await setText(page, 'standalone-secondary', '{"keep":"right"}')
  await page.getByRole('button', { name: 'Toggle payload bookmark', exact: true }).click()
  await page.getByRole('button', { name: 'Toggle payload tree view', exact: true }).click()
  await expect(page.getByRole('tree', { name: 'Payload tree', exact: true })).toBeVisible()
  await compare(page)
  await page.getByRole('button', { name: 'Close comparison', exact: true }).click()
  await expect(page.getByRole('tree', { name: 'Payload tree', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Show payload code view', exact: true }).click()
  await expect(page.getByLabel('payload bookmark count', { exact: true })).toHaveText('1')
  await page.getByRole('textbox', { name: 'Second payload', exact: true }).focus()
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.getByRole('button', { name: 'Download second payload', exact: true })).toBeDisabled()
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await page.getByRole('textbox', { name: 'Second payload', exact: true }).focus()
  await expect(page.getByRole('textbox', { name: 'Second payload', exact: true })).toBeFocused()
  const download = page.waitForEvent('download')
  await page.keyboard.press('ControlOrMeta+s')
  expect(await readFile((await (await download).path())!, 'utf8')).toBe('{"keep":"right"}')
})
