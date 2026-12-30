import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { desktop, work } from './desktop.mjs'
import { chromium } from 'playwright-core'
import path from 'node:path'
import fs from 'node:fs/promises'
import { zipSync, strToU8 } from 'fflate'

const profile = randomUUID(),
  release = process.argv.includes('--release')
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
})
const fileTab = await browser.newPage()
const fake = '假设：一张海报加了倒计时后活动报名人数就增长了，足以说明倒计时有效。'
const chosen = '张海报'
const filePath = path.join(work, '测试离线推演.html')
const mdPath = path.join(work, '测试推演.md')
await fileTab.setContent(
  '<html lang="zh"><meta charset="utf-8"><style>body{font:18px Microsoft YaHei}</style><body>' +
    fake +
    '</body></html>',
)
await fileTab.pdf({ path: path.join(work, 'file.pdf') })
const docx = zipSync({
  'word/document.xml': strToU8(
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>' +
      fake +
      '</w:t></w:r></w:p></w:body></w:document>',
  ),
})
await fs.writeFile(path.join(work, 'file.docx'), docx)
await fs.writeFile(path.join(work, 'file.md'), fake)
let t = await desktop({ profile, release })
const problems = []
try {
  const { app, w, click, button, text, capture, errors } = t
  const requests = []
  w.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await w.locator('.main-input').waitFor()
  const startup = await w.evaluate(async () => await window.pz.state())
  assert.equal(startup.history.length, 0)
  assert.equal(startup.engine, true)
  assert.equal(startup.semantic, true)
  assert.ok(startup.docs.length >= 6)
  await app.evaluate(
    ({ dialog, clipboard }, args) => {
      const [h, m] = args
      dialog.showSaveDialog = async (_window, options) => ({
        canceled: false,
        filePath: options.defaultPath.endsWith('.md') ? m : h,
      })
      let sample = ''
      clipboard.writeText = async (str) => {
        sample = str
      }
      clipboard.readText = async () => sample
    },
    [filePath, mdPath],
  )
  console.log('Testing', release ? 'packaged' : 'development', startup.version, profile)
  await click('开始推演')
  assert.match(await text(), /先写下一句话/)
  await click('记下初判')
  await click('说不准')
  await w.getByLabel('初判理由').fill('重要的初判，不能交给模型')
  await click('完成')
  assert.equal(await button('已记初判').count(), 1)
  await w.locator('.main-input').fill('先测试清空')
  await click('清空输入')
  await click('催办真的有用吗', false)
  await w.getByRole('heading', { name: /有多少本来/ }).waitFor()
  assert.match(await text(), /预警与反事实/)
  const setValue = async (selector, n) => {
    const el = w.locator(selector).first()
    await el.focus()
    await el.fill(String(n))
    await el.press('Tab')
  }
  await setValue('.number-field input', 73)
  assert.match(await text(), /[-−]7 个百分点/)
  await click('重置')
  assert.match(await text(), /\+10 个百分点/)
  await w.getByLabel('对照数据').selectOption('no')
  assert.match(await text(), /算不出这一步/)
  await click('重置')
  await click('如果否')
  assert.match(await text(), /是更高还是更低/)
  await click('保存记录')
  await w.locator('.save-state').waitFor()
  await click('等有了结果', false)
  await click('明天')
  await w.getByLabel('复盘记录').fill('这里是私人的复盘文字，绝不能导出')
  await w
    .getByLabel('修订稿', { exact: true })
    .fill('定稿里有 </script><script>window.evil=true</script> 也只能按文本显示。')
  await click('复制修订稿')
  assert.match(await w.evaluate(() => window.pz.paste()), /定稿/)
  await click('导出')
  await click('选择保存位置')
  await w.locator('dialog').waitFor({ state: 'hidden' })
  const html = await fs.readFile(filePath, 'utf8')
  assert.ok(!html.includes('这里是私人的复盘文字'))
  assert.ok(!html.includes('下周全量上线'))
  assert.ok(!html.includes('车库没进水'))
  await fileTab.goto('file:///' + filePath.replaceAll('\\', '/'))
  assert.equal(await fileTab.evaluate(() => window.evil), undefined)
  assert.match(await fileTab.locator('.revision').innerText(), /window.evil/)
  await fileTab.getByRole('button', { name: '如果是', exact: true }).click()
  assert.match(await fileTab.locator('.fork-output').innerText(), /两组观察到的按时率相同/)
  await fileTab.setViewportSize({ width: 382, height: 820 })
  assert.ok(await fileTab.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await fileTab.screenshot({ path: path.join(work, 'offline.png'), fullPage: true })
  await click('导出')
  await click('Markdown')
  await w.locator('dialog input[type=checkbox]').first().check({ force: true })
  await click('选择保存位置')
  await w.locator('dialog').waitFor({ state: 'hidden' })
  assert.match(await fs.readFile(mdPath, 'utf8'), /下周全量上线/)
  if (await button('置顶').count()) await click('置顶')
  await click('返回推演台')
  await w.locator('.main-input').waitFor()
  assert.equal((await w.evaluate(() => window.pz.state())).history.length, 1)
  await click('这句台词', false)
  await click('周砚没看过', false)
  assert.match(await text(), /可以确定苏荷知情/)
  await click('苏荷')
  assert.match(await text(), /不能只凭旁观者/)
  await click('返回推演台')
  if (await button('直接离开').count()) await click('直接离开')
  await click('九成好评', false)
  await w.locator('.bound-chart').waitFor()
  assert.match(await text(), /18% 到 98%/)
  await click('返回推演台')
  const openSample = async (n, i) => {
    for (let k = 0; k < n; k++) await click('换一组')
    await w.locator('.sample-card').nth(i).click()
    await w.locator('.lab-heading').waitFor()
  }
  const leave = async () => {
    await click('返回推演台')
    if (await button('直接离开').count()) await click('直接离开')
  }
  await openSample(1, 0)
  assert.match(await text(), /慢 15 分钟/)
  await setValue('.lab input[type=number]', 2000)
  assert.match(await text(), /快 15 分钟/)
  await click('推到均衡')
  await capture('network', true)
  await leave()
  await openSample(1, 1)
  await click('交换背景')
  await click('统一背景')
  assert.equal(
    await w.locator('.vision-scene>div').evaluateAll((a) => new Set(a.map((b) => b.style.backgroundColor)).size),
    1,
  )
  await leave()
  await openSample(1, 2)
  await click('盖住自测')
  await click('没有')
  assert.match(await text(), /答对了/)
  await click('换组再试')
  await leave()
  await openSample(2, 0)
  assert.match(await text(), /50%/)
  await leave()
  await openSample(2, 1)
  assert.match(await text(), /72 次/)
  await leave()
  await openSample(2, 2)
  await w.locator('.slider-control').waitFor()
  await leave()
  console.log('Nine examples and offline export passed')
  await click('我的资料')
  await w.locator('.doc-card').first().click()
  await w.locator('.article').waitFor()
  if (await w.locator('.progress-note').count()) assert.match(await text(), /待作答|独立|用过提示|未记录|已有作答/)
  await click('关闭')
  await click('添加资料')
  await w.getByRole('textbox', { name: '标题' }).fill('测试收藏')
  await w
    .getByRole('textbox', { name: '正文' })
    .fill('部门交接不能以已读代替签收，必须查看两位执行者能否互相看到对方的收到回执。')
  await click('保存笔记')
  await w.getByText('测试收藏', { exact: true }).waitFor()
  await click('搜索全部内容')
  await w.locator('dialog input').fill('测试收藏')
  await w.locator('dialog').getByText('测试收藏', { exact: true }).click()
  await click('编辑笔记')
  await w.getByRole('textbox', { name: '标题' }).fill('已编辑的笔记')
  await click('保存笔记')
  await w.getByText('已编辑的笔记', { exact: true }).waitFor()
  await click('推演台')
  const area = w.locator('.main-input')
  for (const file of ['file.md', 'file.docx', 'file.pdf']) {
    await w.locator('.composer input[type=file]').setInputFiles(path.join(work, file))
    try {
      await w.waitForFunction(() => document.querySelector('.main-input').value.trim().length > 1, null, {
        timeout: 5000,
      })
      const value = (await area.inputValue()).replace(/\s+/g, '')
      assert.ok(value.includes(chosen), file + ' ' + value)
      await click('清空输入')
      console.log('Import passed', file)
    } catch (err) {
      problems.push('Import ' + file + ' ' + String(err).slice(0, 200))
    }
  }
  const memo = '真相揭开的前一晚，主角独自关掉了门廊的灯。'
  await area.fill(memo.repeat(20) + '因此所有读者都能认出这是早先的伏笔。')
  await click('选句推演')
  await w.locator('dialog .focus-picker').waitFor()
  assert.match(await w.locator('.selected-quote').innerText(), /因此所有读者/)
  await click('取消')
  await click('清空输入')
  await click('设置')
  await w.getByRole('switch', { name: '自动保存推演' }).click()
  await w.waitForFunction(
    () => document.querySelector('[aria-label="自动保存推演"]').getAttribute('aria-checked') === 'false',
  )
  await click('关闭')
  await click('推演记录')
  await w.locator('.entry-row').first().click()
  await w.locator('.save-state').waitFor()
  assert.equal(await w.getByLabel('复盘记录').inputValue(), '这里是私人的复盘文字，绝不能导出')
  await click('已修正')
  await w.getByLabel('复盘记录').fill('补上对照后，发现同期两组按时率相近，初稿确实高估了提醒效果。')
  await click('返回记录')
  await w.locator('.entry-row').getByText('已修正').waitFor()
  await capture('history')
  console.log('History and notes passed', requests, errors)
  assert.equal(requests.length, 0)
  if (errors.length) problems.push(...errors)
  await t.stop()
  const db = await fs.readFile(path.join(work, 'profile-' + profile, 'workspace.sqlite3'))
  assert.ok(!db.includes('补上对照后'))
  assert.ok(!db.includes('已编辑的笔记'))
  t = await desktop({ profile, release })
  await t.w.locator('.main-input').waitFor()
  const state = await t.w.evaluate(() => window.pz.state())
  assert.equal(state.prefs.autoSave, false)
  assert.equal(state.history.length, 1)
  assert.equal(state.history[0].pinned, true)
  assert.ok(state.docs.some((d) => d.title === '已编辑的笔记'))
  await t.click('推演记录')
  await t.w.locator('.entry-row').first().click()
  await t.click('删除记录')
  await t.w.locator('dialog .danger').click()
  await t.w.getByText('还没有推演记录', { exact: true }).waitFor()
  await t.click('我的资料')
  await t.w.getByText('已编辑的笔记', { exact: true }).click()
  await t.click('删除笔记')
  await t.w.locator('dialog .danger').click()
  await t.w.locator('dialog').first().waitFor({ state: 'hidden' })
  await t.w.locator('.doc-card').getByText('已编辑的笔记', { exact: true }).waitFor({ state: 'hidden' })
  console.log('Restart and deletion passed')
  assert.deepEqual(problems, [])
  console.log('ALL PASSED')
} catch (e) {
  await t.capture('failure').catch(() => {})
  console.error((await t.text().catch(() => '')).slice(-500), problems)
  throw e
} finally {
  await t.stop().catch(() => {})
  await browser.close()
}
