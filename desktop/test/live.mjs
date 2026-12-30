import { desktop, work } from './desktop.mjs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
const release = process.argv.includes('--release'),
  profile = randomUUID()
let t = await desktop({ release, profile })
const loadText = '单个账号调用接口用时 0.3 秒。所以高峰时 1000 个用户同时发请求也肯定都能在 1 秒内完成。'
const finishText = '在同一台机器上实测了并发时间，请看附件。'
const modified = '临时加的最后九个字。'
let id
const cost = '我打算花四小时写一个工具，每周运行六次，每次节省十二分钟。两周就能回本。'
try {
  const { app, w, capture, size, click, button, text, errors } = t
  await w.locator('.main-input').waitFor()
  const begin = Date.now()
  const requests = []
  w.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await w.locator('.main-input').fill(loadText)
  await w.locator('.main-input').press('Control+Enter')
  await w.locator('.running-lab').waitFor({ timeout: 15000 })
  const el = w.getByRole('spinbutton', { name: /并行处理能力/ })
  assert.equal(await w.getByRole('spinbutton', { name: /同时到达/ }).inputValue(), '1000')
  assert.equal(await el.inputValue(), '10')
  await el.fill('25')
  await el.press('Tab')
  assert.match(await text(), /40 批/)
  await capture('live-wait')
  console.log('User can edit the live simulation', Date.now() - begin)
  await click('我的资料')
  await w.locator('.library-meta').first().waitFor()
  await click('推演台', false)
  assert.equal(await el.inputValue(), '25')
  await w.locator('.review-kicker,.error-pane').first().waitFor({ timeout: 180000 })
  assert.equal(await w.locator('.error-pane').count(), 0)
  assert.match(await w.locator('.review-kicker').innerText(), /本机 AI/)
  await w.locator('.save-state').waitFor()
  await capture('live-result', true)
  const state = await w.evaluate(() => window.pz.state())
  assert.equal(state.history.length, 1)
  id = state.history[0].id
  const rec = await w.evaluate((id) => window.pz.get(id), id)
  assert.ok(rec.analysis.semantic)
  assert.equal(rec.analysis.mode, 'ai')
  assert.equal(rec.analysis.lens, 'network')
  assert.equal(rec.lab.kind, 'capacity')
  assert.equal(rec.lab.slots, 25)
  assert.ok(rec.analysis.matches.some((m) => m.title && m.lens === 'network'))
  assert.ok(rec.analysis.parts.rewrite.length > 10)
  console.log(
    'Real analysis',
    rec.analysis.duration,
    rec.analysis.parts.rewrite,
    rec.analysis.matches.map((m) => m.snippet.slice(0, 50)),
  )
  await click('试试临界值', false)
  assert.equal(await el.inputValue(), '334')
  await click('等有了结果', false)
  await w.getByLabel('复盘记录').fill(finishText)
  await click('已修正')
  await w.getByLabel('修订稿', { exact: true }).fill(modified)
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  // No deliberate delay. The close handshake has to persist the last keystroke.
  await t.stop()
  t = await desktop({ release, profile })
  await t.w.locator('.main-input').waitFor()
  const saved = await t.w.evaluate((id) => window.pz.get(id), id)
  assert.equal(saved.revision, modified)
  assert.equal(saved.evidence, finishText)
  assert.equal(saved.status, 'changed')
  assert.equal(saved.lab.slots, 334)
  const refs = await t.w.evaluate((q) => window.pz.lookup(q), loadText)
  assert.ok(refs.quotes.some((q) => q.origin === 'history' && q.snippet === finishText))
  console.log('Immediate quit, restart and local evidence recall passed.')
  await t.w.evaluate(() => window.pz.preferences({ autoSave: false }))
  await t.w.reload()
  await t.w.locator('.main-input').fill('给音乐节搭一座浮桥能减少拥堵吗？我认为只要桥够宽就万无一失。')
  await t.click('开始推演')
  await t.w.locator('.running-meta').waitFor()
  await t.w.waitForTimeout(1500)
  await t.click('停止推演')
  const area = t.w.locator('.main-input')
  assert.match(await area.inputValue(), /浮桥/)
  await area.fill(cost)
  await t.click('开始推演')
  await t.w.locator('.running-lab').waitFor()
  await t.click('切到引导模式')
  await t.w.locator('.review-kicker').waitFor()
  assert.match(await t.text(), /引导模式/)
  assert.match(await t.text(), /72 分钟/)
  assert.match(await t.text(), /20 次/)
  await t.click('返回推演台')
  await t.click('直接离开')
  await area.fill(cost)
  await t.click('开始推演')
  await t.click('我的资料')
  await t.w.waitForFunction(() => document.querySelector('.toast')?.textContent?.includes('推演已完成'), null, {
    timeout: 180000,
  })
  await t.click('推演台', false)
  await t.w.locator('.review-kicker').waitFor()
  assert.match(await t.w.locator('.review-kicker').innerText(), /本机 AI/)
  assert.match(await t.text(), /72 分钟/)
  assert.equal((await t.w.evaluate(() => window.pz.state())).history.length, 1)
  await t.click('保存记录')
  await t.w.locator('.save-state').waitFor()
  assert.equal((await t.w.evaluate(() => window.pz.state())).history.length, 2)
  assert.deepEqual(t.errors, [])
  console.log('Cancel, guided analysis, unsaved background completion and manual save all passed.')
  console.log('LIVE PASSED')
} catch (e) {
  await t.capture('failure-live', true).catch(() => {})
  console.error((await t.text().catch(() => '')).slice(0, 1200), t.notes.join(' ').slice(-600))
  throw e
} finally {
  await t.stop()
}
