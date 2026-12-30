import path from 'node:path'
import assert from 'node:assert/strict'
import { Vault, plainText } from '../src/core/store'
import { Encoder, Recall } from '../src/core/recall'
import { examples } from '../src/shared/examples'
const texts = [
  ['knowledge', '我分别通知了两个值班组在东门碰面，大家肯定清楚另一个班组也要来。'],
  ['cause', '我们讲了培训课后客户投诉变少了，这足以证明培训很有效。'],
  ['network', '推荐当前响应速度最快的网关给每个客户端，系统就会一直保持低延迟吗？'],
  ['selection', '只有续费成功的老客户参加满意度回访，96% 表示满意，这下能放心了。'],
  ['binding', '把同一把伞放在好多章节里，读者就不会忘记它和那个孩子的关系。'],
  ['sample', '每天中午数一遍书架上的杂志，月刊比日报多，所以书店卖的主要是月刊。'],
  ['vision', '明明两块都是 #888888，可右边放在白底上总显得更暗。'],
  ['cost', '打算花两天开发一个每周能节约十分钟的脚本，值不值得？'],
  ['general', '我准备给猫起名叫芝麻。'],
  ['general', '客厅的窗帘需要换成米白色吗？'],
  ['general', '午饭想去吃一碗重庆小面。'],
  ['general', 'Rust 的所有权系统能完全消除程序的逻辑错误吗？'],
  ['general', '我准备开始自己写一本童话书，这个想法应该没问题。'],
  ['general', '昨天是星期六，明天一定是星期一。'],
]
async function main() {
  const root = path.resolve('.build/portable')
  const db = new Vault(':memory:', path.resolve('fixtures/reading'))
  const daily = db.docs
  if (daily.some((d) => d.concept === '布雷斯悖论')) {
    assert.ok(daily.length >= 6)
    assert.match(daily.find((d) => d.lens === 'cause')!.record!, /3\/3/)
    assert.equal(daily.find((d) => d.lens === 'knowledge')!.progress, '独立答对')
  }
  const enc = new Encoder(path.join(root, 'models'))
  const r = new Recall(enc)
  r.index(db.passages())
  console.time('initial')
  await r.warm()
  console.timeEnd('initial')
  console.log(
    daily.map((d) => [d.concept, d.progress, d.lens]),
    enc.failure,
  )
  assert.equal(enc.available, true)
  let hit = 0
  const all = examples.map((e) => [e.lens, e.text]).concat(texts)
  console.time('lookup')
  for (const [expected, query] of all) {
    const result = await r.find(query)
    const ok = result.lenses[0].id === expected
    if (ok) hit++
    console.log(
      ok ? '✔' : '×',
      expected,
      query.slice(0, 17),
      result.lenses.map((c) => c.id + '=' + c.score.toFixed(3)).join(' '),
      result.quotes.map((q) => [q.lens, q.score.toFixed(2)]).join('/'),
    )
    for (const q of result.quotes) {
      assert.ok(plainText(daily.find((d) => d.id === q.id)!.text).includes(q.snippet))
    }
  }
  console.timeEnd('lookup')
  console.log(hit, '/', all.length)
  assert.equal(hit, all.length)
  assert.ok(enc.available, enc.failure)
  const proof = '第三轮更换值班排班表后，我们发现按小组统计的夜班出勤比逐人统计多计了两名代班员工。'
  const note = db.addNote('排班表校对', proof, '')
  r.index(db.passages())
  const located = await r.find('逐人统计夜班出勤，值班小组会不会重复计算两名代班人员？')
  assert.ok(located.quotes.some((q) => q.id === note.id && q.snippet === proof))
  db.remove(note.id, 'note')
  r.index(db.passages())
  assert.ok(!(await r.find(proof)).quotes.some((q) => q.id === note.id))
  console.log('Verified note retrieval, verbatim source and removal')
  db.close()
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
