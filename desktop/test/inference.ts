import path from 'node:path'
import { Vault } from '../src/core/store'
import { Services } from '../src/core/service'
import { randomUUID } from 'node:crypto'
import { pickFocus } from '../src/shared/types'
import { assert } from 'node:console'
const cases = [
  '小区加装新的门禁系统以后，陌生人尾随进楼的周报数量从 15 次降到 5 次，所以门禁每周能拦住 10 次尾随。',
  '第一章，顾岩把存折藏到玄关鞋柜里，没告诉任何人。第三章，离家半年刚回来的妻子直接打开鞋柜，拿出了存折。这一段是不是很流畅？',
  '客服主管只给完成续费的用户打电话，大家都说界面好用，所以不用管那些卸载的人怎么想。',
  '写一个自动生成封面的工具要花 4 小时，每周我需要做 6 次，单次能省 12 分钟。做完两周肯定能回本。',
  '我想把短篇连载都改成周末发，因为人到了周末肯定更有时间看书。',
  '演示服务器只跑了一个账号就测出平均耗时 0.3 秒。我觉得双十一开卖时所有用户都能在 1 秒内打开页面。',
  '昨天是星期六，明天一定是星期一。',
  '大家每天都在查看工单的积压快照，超期工单占了三成，所以这个月每三张工单就有一张超期。',
]
async function main() {
  const root = path.resolve('.build/portable')
  const db = new Vault(':memory:', path.resolve('fixtures/reading'))
  const service = new Services(db, root)
  if (!service.model.ready) throw Error('Missing weights')
  try {
    await service.recall.warm()
    for (const arg of process.argv.slice(2)) {
      const text = cases[+arg] ?? arg
      const jobId = randomUUID()
      const init = Date.now()
      let first = false,
        generated = false
      try {
        const a = await service.run({ jobId, text, focus: pickFocus(text) }, (u) => {
          if (u.stage === 'generating' && !generated) {
            console.log('engine ready', Date.now() - init)
            generated = true
          }
          if (u.fields?.question && !first) {
            console.log('first token ms', Date.now() - init)
            first = true
          }
        })
        console.log(JSON.stringify({ text, ...a, matches: a.matches.map((m) => m.snippet) }))
        assert(a.mode === 'ai')
      } catch (e) {
        console.error(e)
        process.exitCode = 1
      }
    }
  } finally {
    service.stop()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
