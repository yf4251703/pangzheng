import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import fs from 'node:fs/promises'
const file = path.resolve(process.env.PZ_RELEASE_ROOT || '.build/portable', '先试试看.html')
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
})
const errors = []
try {
  const p = await browser.newPage({ offline: true, viewport: { width: 1060, height: 880 } })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  p.setDefaultTimeout(5500)
  await p.goto(pathToFileURL(file).href)
  const getTitle = p.getByRole('heading', { name: /慢单占了/ })
  await getTitle.waitFor()
  const form = p.locator('.lab')
  assert.match(await form.innerText(), /50%/)
  assert.match(await form.innerText(), /10%/)
  await fs.mkdir(path.resolve('.build/ui-test'), { recursive: true })
  await p.screenshot({ path: '.build/ui-test/demo.png', fullPage: true })
  await p.getByRole('button', { name: '同一编号只算一次' }).click()
  assert.equal(await p.locator('.ticket-grid .repeat').count(), 8)
  await p.getByRole('slider', { name: /慢单 X/ }).press('Home')
  assert.match(await form.innerText(), /两个比例相同/)
  await p.getByRole('button', { name: '重置' }).click()
  await p.getByRole('button', { name: '用自己的表复算' }).click()
  await p.getByRole('button', { name: '试用 9 天的模拟工单' }).click()
  assert.match(await p.locator('.audit-form').innerText(), /8.33%/)
  await p.getByRole('button', { name: '在本页保留摘要' }).click()
  await p.getByRole('button', { name: '如果否' }).click()
  assert.match(await p.locator('.fork-output').innerText(), /核对/)
  await p.emulateMedia({ media: 'print' })
  const pdf = await p.pdf({
    format: 'A4',
    margin: { top: '18mm', left: '15mm', right: '15mm', bottom: '18mm' },
    printBackground: true,
  })
  assert.ok(pdf.length > 40000)
  await p.emulateMedia({ media: 'screen' })
  for (const width of [320, 360, 412, 620, 1080]) {
    await p.setViewportSize({ width, height: 816 })
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width)
  }
  assert.deepEqual(errors, [])
  console.log('DEMO PASSED. Offline, print, live recomputation, mobile layout.')
} finally {
  await browser.close()
}
