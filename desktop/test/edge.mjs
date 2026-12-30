import { desktop } from './desktop.mjs'
import assert from 'node:assert/strict'

const missing = process.argv.includes('--guide')
const t = await desktop({ release: process.argv.includes('--release') })
const { w, app, text, click, button, errors, capture, size } = t
const claim = '装上新的告警灯后，超时率从 11% 降到 8%，所以效果有 3 个百分点。'
const first = '这篇文稿只讨论交接时的待办项目。'
const incoming = '会议时间已经单独发给两个负责人。'
try {
  await w.locator('.main-input').waitFor()
  const state = await w.evaluate(() => window.pz.state())
  assert.equal(state.engine, !missing)
  assert.equal(state.history.length, 0)
  assert.ok(await w.evaluate(async () => (await window.pz.lookup('工单审批的共同知识')).semantic))
  await size(796, 627)
  const input = w.locator('.main-input')
  await input.fill(first)
  await app.evaluate(
    ({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].webContents.send('pz:incoming', s),
    incoming,
  )
  await click('保留原文')
  assert.equal(await input.inputValue(), first)
  await app.evaluate(
    ({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].webContents.send('pz:incoming', s),
    incoming,
  )
  await click('使用新内容')
  assert.equal(await input.inputValue(), incoming)
  await input.fill('我把每次盘点时还没卖掉的库存加在一起，滞销品占 40%，说明每 10 个新品里有 4 个卖不动。')
  await w.locator('.live-preview').getByText('长度偏倚', { exact: true }).first().waitFor()
  const possible = w.locator('.possible').getByText('长度偏倚')
  if (await possible.count()) await possible.click()
  else await w.getByLabel('检查角度').selectOption('sample')
  assert.equal(await w.getByLabel('检查角度').inputValue(), 'sample')
  await w
    .locator('.live-preview')
    .getByText(/每日阅读 · 长度偏倚/)
    .waitFor()
  assert.ok(await w.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await click('清空输入')
  await input.fill('字'.repeat(60001))
  await w.getByText(/文字超过 6 万字/).waitFor()
  assert.equal(await w.locator('.run').isDisabled(), true)
  await input.fill(first.repeat(16) + claim)
  await click('选句推演')
  assert.match(await w.locator('.selected-quote').innerText(), /超时率/)
  await click('推演这段', false)
  if (!missing) {
    await w.locator('.running-meta').waitFor()
    await click('切到引导模式')
  }
  await w.locator('.save-state').waitFor()
  const state2 = await w.evaluate(() => window.pz.state())
  const id = state2.history[0].id
  const record = await w.evaluate((id) => window.pz.get(id), id)
  assert.equal(record.analysis.mode, 'guide')
  assert.equal(record.analysis.lens, 'cause')
  assert.equal(record.focus, claim)
  assert.equal(record.lab.previous, 11)
  assert.equal(record.lab.treated, 8)
  assert.ok(record.analysis.matches.some((m) => m.lens === 'cause'))
  await w.locator('.source-refs button').first().click()
  const source = record.analysis.matches[0]
  const shown = await w.locator('dialog .selected-quote').innerText()
  assert.equal(shown, source.snippet)
  assert.ok(shown.length > 10)
  assert.ok(state2.docs.find((d) => d.id === source.id)?.text.includes(shown))
  await w.keyboard.press('Escape')
  await w.locator('dialog').waitFor({ state: 'hidden' })
  await click('返回推演台')
  await w.keyboard.press('Control+k')
  await w.locator('dialog input').first().fill('超时率')
  await w
    .locator('dialog')
    .getByText(/效果有 3/)
    .first()
    .waitFor()
  await w.keyboard.press('Escape')
  await w.locator('dialog').waitFor({ state: 'hidden' })
  await w.keyboard.press('Control+,')
  await click('本机 AI 与数据')
  assert.match(await text(), /BGE-small-zh-v1.5/)
  await click('使用偏好')
  const ref = w.getByRole('switch', { name: '接入每日阅读' })
  await ref.click()
  await w.waitForFunction(async () => !(await window.pz.state()).prefs.useDaily)
  assert.equal((await w.evaluate(() => window.pz.state())).docs.length, 0)
  await ref.click()
  await w.waitForFunction(async () => (await window.pz.state()).prefs.useDaily)
  await click('关闭')
  await w.locator('dialog').waitFor({ state: 'hidden' })
  await w.locator('.main-input').fill('')
  assert.deepEqual(errors, [])
  console.log(
    'EDGE PASSED.',
    missing ? 'no LLM' : 'normal installation',
    'Semantic preview, incoming text, manual topic, 60k, long selection, quote, settings, shortcuts.',
  )
} catch (e) {
  console.error((await text().catch(() => '')).slice(-850))
  await capture('edge-failure').catch(() => {})
  throw e
} finally {
  await t.stop()
}
