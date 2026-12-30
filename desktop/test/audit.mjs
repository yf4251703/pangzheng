import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { desktop, work } from './desktop.mjs'
const t = await desktop({ release: process.argv.includes('--release') })
const { w, click, app, text, errors, capture } = t
let browser
const h = path.join(work, 'audit-test.html'),
  m = path.join(work, 'audit-test.md')
const csv =
  '日期,工单号,结案分类,备注\r\n1,MY-PRIVATE-UNIT-A,待配件12周,"远程,工位"\r\n2,MY-PRIVATE-UNIT-A,待配件12周,未取件\r\n1,MY-PRIVATE-UNIT-B,快速,正常\r\n'
const list = '工单号\t分类\nMY-PRIVATE-UNIT-A\t待配件12周\nMY-PRIVATE-UNIT-B\t快速\nMY-PRIVATE-UNIT-C\t快速\n'
try {
  await w.locator('.main-input').waitFor()
  await app.evaluate(
    ({ dialog }, [h, m]) => {
      dialog.showSaveDialog = async (_, o) => ({
        canceled: false,
        filePath: o.defaultPath.endsWith('html') ? h : m,
      })
    },
    [h, m],
  )
  for (let i = 0; i < 3; i++) {
    if (await w.getByText(/总在首页的/).count()) break
    await click('换一组')
  }
  await click('总在首页的', false)
  await click('用自己的表复算')
  await click('试用 9 天的模拟工单')
  const form = w.locator('.audit-form')
  assert.match(await form.innerText(), /9 \/ 18（50%）/)
  assert.match(await form.innerText(), /1 \/ 10（10%）/)
  assert.match(await form.innerText(), /1 \/ 12（8.33%）/)
  await form.scrollIntoViewIfNeeded()
  await capture('audit', true)
  await click('清空并关闭')
  await click('用自己的表复算')
  await w
    .getByLabel('快照文件')
    .setInputFiles({ name: 'quick.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await w.getByLabel('另有完整清单', { exact: false }).check()
  await w.getByLabel('粘贴完整清单').fill(list + 'MY-PRIVATE-UNIT-C\t快速\n')
  await click('读取完整清单')
  assert.match(await form.innerText(), /重复编号/)
  await click('清空完整清单')
  await w.getByLabel('粘贴完整清单').fill(list)
  await click('读取完整清单')
  await w.getByLabel('目标分类').selectOption({ label: '待配件12周' })
  assert.match(await form.innerText(), /2 \/ 3（66.67%）/)
  assert.match(await form.innerText(), /1 \/ 2（50%）/)
  assert.match(await form.innerText(), /1 \/ 3（33.33%）/)
  await click('只保留计数摘要')
  await click('保存记录')
  await w.locator('.save-state').waitFor()
  const saved = await w.evaluate(async () => window.pz.get((await window.pz.state()).history[0].id))
  assert.equal(JSON.parse(saved.lab.audit).targetRows, 2)
  await click('导出')
  await click('选择保存位置')
  await w.locator('dialog').waitFor({ state: 'hidden' })
  await click('导出')
  await click('Markdown')
  await click('选择保存位置')
  await w.locator('dialog').waitFor({ state: 'hidden' })
  const html = await fs.readFile(h, 'utf8'),
    markdown = await fs.readFile(m, 'utf8')
  assert.match(markdown, /1 \/ 3（33.33%）/)
  for (const str of [html, markdown, JSON.stringify(saved)])
    assert.doesNotMatch(str, /MY-PRIVATE-UNIT|待配件12周|远程,工位/)
  assert.deepEqual(errors, [])
  browser = await chromium.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  })
  const p = await browser.newPage({ viewport: { width: 360, height: 850 }, offline: true })
  await p.goto(pathToFileURL(h).href)
  const ui = p.locator('.audit-saved')
  assert.match(await ui.innerText(), /1 \/ 3（33.33%）/)
  await p.getByText('用新表复算').click()
  await p.getByText('试用 9 天的模拟工单').click()
  await p.getByText('在本页保留摘要').click()
  assert.match(await ui.innerText(), /8.33%/)
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  console.log(
    'AUDIT PASSED. CSV, paste, conflicts, aggregation, private fields, two exports and offline mobile interaction.',
  )
} catch (e) {
  console.error((await text().catch(() => '')).slice(-980))
  await capture('audit-failure').catch(() => {})
  throw e
} finally {
  await browser?.close()
  await t.stop()
}
