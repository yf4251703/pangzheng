import assert from 'node:assert/strict'
import { desktop } from './desktop.mjs'
const { app, w, click, button, text, capture, errors, stop } = await desktop({
  release: process.argv.includes('--release'),
})
const tasks = [
  ['我想在连载的第一章就告诉读者凶手是谁，这样应该会更吸引人。', 'trial'],
  ['最初有 500 位读者点开第一章，读到最后只有 100 人，其中 95 人说开头好看。所以开头一定能留住人。', 'readers'],
  ['五个班组都用相同的故障编号。我打算在培训时念十遍，工人一定能记住编号对应的处置办法。', 'skill'],
  ['顾岩把存折藏到玄关鞋柜里，没告诉任何人。离家半年刚回来的妻子直接打开鞋柜，拿出了存折。', 'story'],
]
try {
  const area = w.locator('.main-input')
  for (const [source, kind] of tasks) {
    await area.fill(source)
    await click('开始推演')
    await w.locator('.running-lab').waitFor()
    await click('切到引导模式')
    await w.locator('.save-state').waitFor()
    const current = async () => w.evaluate(async () => window.pz.get((await window.pz.state()).history[0].id))
    const rec = await current()
    assert.equal(rec.lab.kind, kind)
    const body = w.locator('.review-body')
    if (kind === 'trial') {
      assert.match(await body.innerText(), /两版都有人试读后/)
      const a = w.getByRole('region', { name: '原版' }),
        b = w.getByRole('region', { name: '改版' })
      await a.getByText('＋ 翻页').click()
      await a.getByText('＋ 停下').click()
      await b.getByText('＋ 翻页').click()
      assert.match(await body.innerText(), /高 50 个百分点/)
      await b.getByText('＋ 停下').click()
      assert.match(await body.innerText(), /续读比例相同/)
      await b.getByText('撤回一次').click()
      await w.waitForFunction(async () => {
        const v = await window.pz.get((await window.pz.state()).history[0].id)
        return v.lab.bGo === 1 && v.lab.bStop === 0 && v.lab.aStop === 1
      })
      await capture('reading-trial', true)
      await click('清空计数')
      await click('确认清空')
      assert.match(await body.innerText(), /两版都有人试读后/)
    }
    if (kind === 'readers') {
      assert.match(await body.innerText(), /19% 到 100%/)
      await w.locator('.lab input[type=range]').press('End')
      assert.match(await body.innerText(), /有 100% 喜欢/)
    }
    if (kind === 'story') {
      assert.match(await body.innerText(), /妻子为什么会去玄关鞋柜找存折/)
      await body.getByText(/妻子出于其他原因偶然发现/).click()
      assert.match(await body.innerText(), /可以偶遇/)
    }
    if (kind === 'skill') {
      assert.doesNotMatch(await body.innerText(), /读者|剧情/)
      assert.match(await body.innerText(), /处置办法/)
      await click('盖住自测', false)
      await click('没有')
      assert.match(await body.innerText(), /答对了/)
    }
    await click('返回推演台')
    console.log('PASSED', kind)
  }
  assert.deepEqual(errors, [])
  console.log('TRIAL PASSED')
} catch (e) {
  await capture('trial-failure').catch(() => {})
  console.error((await text().catch(() => '')).slice(-850))
  throw e
} finally {
  await stop()
}
