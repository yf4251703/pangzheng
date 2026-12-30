import path from 'node:path'
import assert from 'node:assert/strict'
import { Vault, plainText } from '../src/core/store'
import { Encoder, Recall } from '../src/core/recall'
import type { LensId } from '../src/shared/types'

// Frozen before first evaluation. These checks measure routing on synthetic sentences only.
const probes: Record<LensId, string[]> = {
  cause: [
    '四月把进站页改成了黑底，五月开通人数涨了三成，黑底一定更赚钱。',
    '自从厂里增加一轮交接核验，装错件的事没有再发生。这个环节能消灭全部装配错误。',
    '加了签到提醒之后，活动到场率由 58% 升到 68%，可见提醒贡献了十个百分点。',
  ],
  knowledge: [
    '我让刘工和杨工分别跟我确认了停机时间。由此可知，他俩都清楚对方也同意了。',
    '小许只和门卫说过钥匙放进花盆了，下一页小吴一到门口就去翻那个花盆，这样写会穿帮吗？',
    '只给每位报名者发了短信，所有人都回了好，那他们彼此应该也知道谁会来。',
  ],
  sample: [
    '监控每隔十分钟拍一张图，里面货车占了一半，所以全天进站的车有一半是货车。',
    '随便挑个时间去机房看，跑得久的任务总占大头，估计今天提交的大多数任务都很慢。',
    '每晚八点导出尚未结案的记录，一个月下来慢单超过六成，新进来的案子也有六成要拖很久。',
  ],
  vision: [
    '监控界面两个指示灯取色值完全相同，可夜班认为靠右的灯比靠左的暗。',
    '演示文稿上的蓝色字换到深色底板上突然发亮，是不是软件偷偷改了蓝色？',
    '同样的图标在黑白两个面板上看起来不一样亮，应该是显示器坏了吧。',
  ],
  binding: [
    '仓库的窗子、车站和小巷里都闪过银扣子，读者到大结局肯定能想起哪一颗属于凶手。',
    '在三十章里反复提那枚校徽，能保证大家记清是林老师还给她的吗？',
    '很多条操作说明都出现了设备代号 K3，工人一定能把它和正确的复位按钮联系起来。',
  ],
  network: [
    '如果引导所有网约车去当前等候时间最短的出口，大家平均都会更快离开。',
    '测试了一台终端，上传只用 800 毫秒，这样早班五百人一起打卡也很快吧？',
    '开放一条比原来快的匝道后，司机都能自由选路，总通行时间必然下降。',
  ],
  selection: [
    '满意问卷寄给了 600 位乘客，收回 120 份，110 人说满意。因此这条线路很受全体乘客欢迎。',
    '我们只采访坚持写满一年的作者，他们表示日更并不痛苦，新人也都能坚持下来。',
    '结尾的打赏用户对前几章的评价都很高，没必要再考虑中途退出的人。',
  ],
  cost: [
    '花两小时搭模板，以后每周跑五次，每次省六分钟，一个月能抵消投入吗？',
    '导出 PDF 原先要八分钟，新工具只用三分钟，但是得先花四个小时搭建，每周用七次。',
    '我想把每天下班前复制一行数字的工作写成程序，做这个值吗？',
  ],
  general: [
    '准备把下一本小说改成倒叙开场，第一章直接写失踪案的结局。',
    '如果今天是星期五，后天就是星期一。',
    '明天要不要带把伞出门？',
    '团队应该每周安排一小时分享最近读到的有趣资料。',
    '打算在湖边租一个工作室，那里很安静，我应该更容易写完这本书。',
  ],
}
async function main() {
  const root = path.resolve('.build/portable')
  const vault = new Vault(':memory:', path.resolve('fixtures/reading'))
  const encoder = new Encoder(path.join(root, 'models'))
  const recall = new Recall(encoder)
  recall.index(vault.passages())
  await recall.warm()
  assert.ok(encoder.available, encoder.failure)
  let ok = 0,
    total = 0
  for (const [expected, queries] of Object.entries(probes))
    for (const query of queries) {
      let r = await recall.find(query)
      total++
      let match = r.lenses[0].id === expected
      if (match) ok++
      for (const item of r.quotes)
        assert.ok(plainText(vault.daily.find((d) => d.id === item.id)!.text).includes(item.snippet))
      console.log(
        match ? 'OK' : 'MISS',
        expected,
        r.lenses.map((l) => l.id + ' ' + l.score.toFixed(3)).join(' / '),
        query,
      )
    }
  console.log('ROUTING', ok, total)
  vault.close()
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
