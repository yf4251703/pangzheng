import { desktop } from './desktop.mjs'
const { w, capture, size, notes, errors, stop, click, text } = await desktop({
  release: process.argv.includes('--release'),
})
try {
  await w.waitForTimeout(1600)
  console.log((await text()).slice(0, 550))
  console.log(await w.evaluate(() => [innerWidth, innerHeight, !!window.pz]))
  await capture('home')
  await click('催办真的有用吗', false)
  await w.getByRole('heading', { name: /有多少本来/ }).waitFor()
  await capture('example', true)
  await click('返回推演台')
  await click('我的资料')
  await capture('docs', true)
  await click('推演台')
  await size(1080, 710)
  await capture('laptop')
  await size(794, 624)
  await capture('compact')
  await click('这句台词会穿帮吗', false)
  await capture('knowledge-compact', true)
  await size(1310, 844)
  await capture('knowledge', true)
  await click('设置')
  await capture('settings')
  console.log('Browser errors:', errors.length)
} finally {
  console.log('Native log', notes.join('').slice(0, 850))
  await stop()
}
