import assert from 'node:assert/strict'
import path from 'node:path'
import { Encoder, Recall } from '../src/core/recall'
import { Vault, plainText } from '../src/core/store'
import type { LensId } from '../src/shared/types'

// New hand-written regression cases, kept separate from examples and first diagnostics.
const cases: [LensId, string][] = [
  ['sample', '我在小区门口每天固定拍几次照，临停车看起来特别少。看来平时来停车的绝大多数都是月租车。'],
  ['knowledge', '门禁改了密码。两个住户都只收到了物业的单独通知，他们自然清楚邻居也知道新密码。'],
  ['selection', '我们就问了几个买完课程并且看完全部视频的人，反馈都不错。看来这个课很适合零基础的新手。'],
  ['vision', '菜单文字的 RGB 一样，可放到照片上和纯色背景里，一处暗，一处亮。要不要改成不同的灰？'],
  ['cause', '分拣台增加一次扫码以后，错发率从 4% 降到 1%，因此扫码解决了四分之三的错发。'],
  ['cost', '要花 8 小时把周报生成自动化，我每周只出两次报告，每次省 10 分钟。三个月内能回本吗？'],
  ['general', '想在高速路边做一家只提供素食的餐馆，客人会喜欢吗？'],
  [
    'binding',
    '藏宝图上总共标了七个山洞，我在每章都写一遍北山洞的名字，读者会一直记得当时到底是谁在那里受伤的吧。',
  ],
  ['network', '将主线旁边的应急通道开放给所有车辆，可以让早高峰的总行程更短吗？'],
  ['general', '我希望把公司年会办在露营地，户外聊天应该会比会议室里更放松。'],
  ['knowledge', '主角还没告诉搭档信封是绿色的，他却一进办公室就问那只绿信封丢在哪里。这段对话合理吗？'],
  ['selection', '登记的新员工有200人，回收100份入职调查，88人表示满意，所以新员工对培训的满意度是88%。'],
  ['cause', '餐厅开通自助点单后，出餐提速了。老板认为这是二维码的功劳。'],
  ['network', '用一台手机测人脸打卡速度很快，我想直接推广到整个园区，所有人八点半一齐签到也不会慢。'],
  ['sample', '我把每次盘点时还没卖掉的库存加在一起，滞销品占 40%，说明每 10 个新品里有 4 个卖不动。'],
  [
    'cost',
    '新流程制作要投入 2.5 小时。原先一单要 20 分钟，现在只用 12 分钟，每周做 3 次，过几周才能把投入省出来？',
  ],
  ['binding', '培训手册反复出现“急停”两个字，就能保证学员记住哪个开关控制哪一条产线吗？'],
  ['vision', '同一个灰点在新主题上看着更亮，是因为设计师调整了灰点本身吗？'],
  ['general', '我准备给同事写一封道歉信，直接承认我迟到了会不会更好？'],
  ['general', '这篇文章已经有四万字了，想拆成上中下三篇。'],
]
async function check() {
  const db = new Vault(':memory:', path.resolve('fixtures/reading'))
  const recall = new Recall(new Encoder(path.resolve('.build/portable/models')))
  recall.index(db.passages())
  await recall.warm()
  assert.ok(recall.encoder.available, recall.encoder.failure)
  let first = 0,
    three = 0
  for (const [id, q] of cases) {
    const match = await recall.find(q)
    const hit = match.lenses[0].id === id
    if (hit) first++
    if (match.lenses.some((r) => r.id === id)) three++
    for (const m of match.quotes)
      assert.ok(plainText(db.docs.find((d) => d.id === m.id)!.text).includes(m.snippet))
    console.log(hit ? 'OK' : 'MISS', id, match.lenses[0].id, q)
  }
  console.log('NEW CASES', first, '/', cases.length, 'top3', three)
  db.close()
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
