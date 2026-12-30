import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { prepareLab, selection, roads, exposure, cost } from '../src/shared/lab'
import {
  beforeAfter,
  capacityParams,
  contextOf,
  extractTime,
  normalizeData,
  storyMode,
  surveyData,
  schedule,
  validBindings,
} from '../src/shared/extract'
import { parseTable, describeCount, recount, readAudit, targetValues } from '../src/shared/audit'
import { fields, isDue, localDate, MAX_FOCUS, pickFocus, type Entry, type Match } from '../src/shared/types'
import { examples } from '../src/shared/examples'
import { lenses, lensList } from '../src/shared/lenses'
import { buildMessages, safeParts, generatedKeys, schemaFor } from '../src/core/coach'
import { readParts } from '../src/core/model'
import { Vault } from '../src/core/store'
import { makeMarkdown, makePortable } from '../src/core/export'
const book = '我花4小时写了个脚本，每周用6次，每次节省12分钟。两周就回本了。'
const survey = '我们给 800 位客户发了调查问卷，收到 200 份回复，其中 190 人表示满意。因此我准备写客户满意度 95%。'
const story = '顾岩把存折藏到玄关鞋柜里，没告诉任何人。离家半年刚回来的妻子直接打开鞋柜，拿出了存折。'
const trend = '开通自动提醒后，完成率从 58% 提高到 68%，因此催办贡献了 10%。'
const control = '补上了一组未改版的同期数据后，两组几乎没有差别。'
const secret = '只允许当前用户阅读的私密记录'
const ref: Match = {
  id: 'ref',
  title: '我的复盘',
  caption: '记下的结果',
  origin: 'history',
  snippet: secret,
  score: 0.97,
}
const entry: Entry = {
  id: randomUUID(),
  title: '测试',
  text: '不应该导出的开场白。' + trend,
  focus: trend,
  file: 'private.pdf',
  status: 'open',
  thought: '未展示的初判',
  initial: 'no',
  evidence: control,
  revisit: '',
  lab: {},
  updated: 0,
  created: Date.now(),
  revision: '后续用同样的任务做对照。',
  analysis: { lens: 'cause', parts: lenses.cause.guide, mode: 'guide', semantic: false, matches: [ref] },
}

test('对照计算不会把百分点、相对变化和事件数量混用', () => {
  const r = beforeAfter(trend)!
  assert.deepStrictEqual(r, { a: 58, b: 68, unit: '%', delta: 10, point: '个百分点' })
  assert.equal(beforeAfter('从 12 次降到 6 次')!.delta, 6)
  assert.equal(beforeAfter('原来是 80% 下降了 5%'), null)
  assert.equal(beforeAfter('从 1 小时降到 20 分钟'), null)
  assert.equal(beforeAfter('有 1000 次访问，原来为 103% 下降至 101%'), null)
  const text = safeParts(
    { question: '已经证明是催办的功劳', rewrite: '催办使完成率提高了10%。' },
    trend,
    'cause',
    true,
  )
  assert.match(text.rewrite!, /10 个百分点/)
  assert.match(text.rewrite!, /暂时无法/)
  assert.doesNotMatch(text.rewrite!, /催办贡献/)
  assert.doesNotMatch(text.question!, /已经证明/)
  assert.equal(prepareLab('cause', trend).control, 63)
})
test('多种中文数词、频率和时间单位', () => {
  assert.equal(normalizeData('四小时，每周六次，每次节省十二分钟'), '4小时,每周6次,每次节省12分钟')
  assert.equal(
    normalizeData('三十六小时，九百零一个用户，五百人，一千名，两万次'),
    '36小时,901个用户,500人,1000名,20000次',
  )
  assert.equal(normalizeData('五百人同时，单次 300 毫秒'), '500人同时,单次300毫秒')
  assert.equal(normalizeData('1,234,567 台，12,34件'), '1234567台,12,34件')
  assert.equal(extractTime('花四小时写脚本，每周运行六次，每次节省十二分钟。两周就能回本。')!.weeks, 4)
  const tm = extractTime(book)!
  assert.equal(tm.times, 20)
  assert.match(tm.result, /144 分钟/)
  const question = safeParts({ question: '每周节省144分钟。' }, book, 'cost', false).question
  assert.match(question!, /72 分钟/)
  assert.deepEqual(generatedKeys('cost', book), ['check'])
  assert.equal(extractTime('花两小时做脚本，每周用四次，每次省八分钟，另需复核三分钟。')!.saving, 5)
  assert.equal(extractTime('制作需要半小时，每周用两次，每次省三分钟，另需复核四分钟。')!.saving, -1)
  assert.equal(extractTime('花一小时，每周用四次，每次省零分钟。')!.weeks, Infinity)
  assert.equal(extractTime('手工要8分钟，一键导出只用3分钟，要花4小时搭建，每周用七次。')!.times, 48)
  assert.equal(extractTime('每周只用一个小时。'), null)
  assert.equal(cost(4, 12, 12, 5).weeks, Infinity)
  assert.equal(cost(1.1, 1.1, 0, 5).times, 60)
})
test('回复率与总体边界', () => {
  const r = surveyData(survey)!
  assert.deepEqual(
    [r.all, r.respond, r.yes, r.known, r.approval, r.lo, r.hi],
    [800, 200, 190, 25, 95, 23.75, 98.75],
  )
  assert.equal(r.label, '满意')
  assert.equal(surveyData('发给100位员工，收回50份，40人不支持。'), null)
  assert.equal(surveyData('给 100 人发问卷，收到 40 份，41 人很满意'), null)
  assert.equal(surveyData('共 100 人，回收 20 份问卷，90%的人表示喜欢')!.yes, 18)
  assert.equal(prepareLab('selection', survey).known, 25)
  assert.equal(selection(25, 95, 100).total, 98.75)
  assert.equal(selection(25, 95, 0).total, 23.75)
  const p = safeParts({}, survey, 'selection', true)
  assert.match(p.question!, /600/)
  assert.match(p.rewrite!, /回应率为 25%/)
  assert.match(p.rewrite!, /95% 的人表示满意/)
  assert.match(p.alternative!, /23.75% 和 98.75%/)
})
test('道路均衡对整个区间自洽', () => {
  for (let total = 500; total <= 10000; total += 100) {
    for (const toll of [0, 15, 40, 55]) {
      const r = roads(total, 0, 45, toll)
      const s = roads(total, r.equilibrium, 45, toll)
      assert.ok(r.equilibrium >= 0 && r.equilibrium <= 100)
      assert.ok(Math.abs(r.eqTime - s.after) < 1e-7)
      if (r.equilibrium > 0 && r.equilibrium < 100) assert.ok(Math.abs(s.oldRoute - s.shortcut) < 1e-7)
      else if (r.equilibrium === 0) assert.ok(s.oldRoute <= s.shortcut)
      else assert.ok(s.oldRoute >= s.shortcut)
    }
  }
  const classic = roads(4000, 100, 45, 0)
  assert.equal(classic.before, 65)
  assert.equal(classic.eqTime, 80)
  assert.equal(roads(2000, 100, 45, 0).eqTime, 40)
})
test('并行服务时间和门槛', () => {
  const text = '用1个账号测了接口只要300毫秒，1000个用户同时访问也能在1秒内完成吗？'
  const params = capacityParams(text)!
  assert.equal(params.tasks, 1000)
  assert.equal(params.target, 1)
  assert.equal(params.seconds, 0.3)
  assert.equal(prepareLab('network', text).kind, 'capacity')
  assert.equal(capacityParams('司机都被建议走这条捷径，预计节省 1 分钟。'), null)
  const x = schedule(25, 1000, 0.3, 1)
  assert.deepEqual(x, { waves: 40, last: 12, perSlot: 3, within: 75, minimum: 334 })
  assert.equal(schedule(334, 1000, 0.3, 1).within, 1000)
  assert.equal(schedule(10, 1, 5, 3).minimum, Infinity)
  assert.equal(schedule(2, 6, 0.1, 0.3).within, 6)
})
test('人物的动作由自己的镜头解释', () => {
  assert.ok(storyMode(story))
  const names = validBindings('knowledge', story, { actor: '顾岩', object: '伪造书签' })
  assert.deepEqual(names, { actor: '妻子', object: '存折', where: '玄关鞋柜' })
  assert.equal(prepareLab('knowledge', story).kind, 'story')
  assert.match(safeParts({}, story, 'knowledge', true).question!, /妻子.*玄关鞋柜.*存折/)
  const work = '我把会议改到四楼，分别发私信给老张和小周。两人都回复收到，所以他们现在都知道对方已经收到了消息。'
  assert.equal(storyMode(work), false)
  assert.deepEqual(validBindings('knowledge', work, { a: '我' }), { a: '老张', b: '小周' })
  assert.match(safeParts({}, work, 'knowledge', true).question!, /老张.*小周/)
  assert.deepEqual(validBindings('binding', '拿着手表走了', { item: '根本没有', place: '楼上' }), {})
})
test('长度偏倚与快照复算', () => {
  assert.deepEqual(exposure(10, 9, 1), { rows: 180, portion: 50 })
  const l = prepareLab('sample', '核对每日快照时，超期工单占了三成。')
  assert.equal(l.share, 30)
  assert.equal(l.rowsMode, true)
  const t = parseTable('\uFEFF编号,分组,备注\r\n001,长,"A,B"\r\n1,短,"line 1\nline 2"\r\n001,长,"有""号"\r\n')
  assert.equal(t.rows[0][0], '001')
  assert.equal(t.rows[1][2], 'line 1\nline 2')
  assert.equal(t.rows[2][2], '有"号')
  assert.equal(targetValues(t).length, 2)
  assert.deepEqual(recount(t, '长'), {
    rows: 3,
    targetRows: 2,
    seen: 2,
    targetSeen: 1,
    all: 2,
    targetAll: 1,
    complete: false,
  })
  const m = parseTable('分组\t标识\n长\t001\n短\t1\n长\t110')
  const c = recount(t, '长', m)
  assert.equal(c.targetAll, 2)
  assert.equal(c.all, 3)
  assert.match(describeCount(c), /1 个编号从未/)
  assert.deepEqual(readAudit(JSON.stringify(c)), c)
  assert.equal(readAudit('{"complete":true}'), undefined)
  assert.throws(() => parseTable('A,B\n1,"2'), /引号/)
  assert.throws(() => recount(parseTable('编号,分类\n001,A\n001,B'), 'A'), /不同分类/)
  assert.throws(() => recount(parseTable('编号,分类\n001,A\n,B'), 'A'), /空编号/)
  assert.throws(() => recount(t, '长', parseTable('编号,分类\n1,短')), /不在完整清单/)
  assert.throws(() => recount(t, '长', parseTable('编号,分类\n1,短\n001,短')), /分类不一致/)
  assert.throws(() => recount(t, '长', parseTable('编号,分类\n1,短\n1,短')), /重复编号/)
})
test('预测问句、流式 JSON 和数字保护', () => {
  assert.equal(
    safeParts({}, '昨天是星期六，明天一定是星期一。', 'general', true).rewrite,
    '如果昨天是星期六，明天就是星期一。',
  )
  assert.equal(
    safeParts({}, '今天是星期五，后天就应该是星期一。'.replace('就应该', '应该'), 'general', true).rewrite,
    '如果今天是星期五，后天就是星期日。',
  )
  const partial = readParts('{"question":"看\\"原文\\"了吗？","alternative":"还没读完')
  assert.deepEqual(partial, { question: '看"原文"了吗？', alternative: '还没读完' })
  const q = '我想把书店开在山上。'
  assert.doesNotMatch(safeParts({ alternative: '人流可能减少87%。' }, q, 'general', true).alternative!, /87/)
  assert.equal(safeParts({ check: '凭空写出29。' }, q, 'general').check, undefined)
  assert.equal(examples.length, 9)
  for (const l of lensList) {
    const schema = schemaFor(l.id, q)
    assert.ok(schema.required.every((k) => k in schema.properties))
    const out = safeParts({}, q, l.id, true)
    for (const k of fields) assert.ok(out[k]!.length >= 2)
  }
})
test('焦点、日期与隐私边界', () => {
  const text = '背景材料。'.repeat(100) + '因此明天必须宣布项目结束。' + '后续。'.repeat(80)
  const focus = pickFocus(text)
  assert.ok(text.includes(focus) && focus.length <= MAX_FOCUS && focus.includes('项目结束'))
  assert.ok(contextOf(text, focus).includes(focus))
  assert.ok(isDue({ status: 'open', revisit: localDate() }))
  assert.ok(!isDue({ status: 'confirmed', revisit: '2020-10-01' }))
  const guide = buildMessages(trend, trend, 'cause', [{ ...ref, origin: 'daily', lens: 'cause' }])
  assert.ok(!JSON.stringify(guide).includes(secret))
  assert.ok(JSON.stringify(buildMessages(trend, trend, 'cause', [ref])).includes(secret))
  for (const output of [JSON.stringify(makePortable(entry)), makeMarkdown(entry, false, true)]) {
    for (const field of [secret, '不应该导出的开场白', '未展示的初判', control, 'private.pdf'])
      assert.ok(!output.includes(field))
  }
  const db = new Vault(':memory:', path.join(process.cwd(), 'absent-folder'))
  try {
    assert.equal(db.docs.length, 0)
    db.save(entry)
    assert.deepEqual(db.passages(), [])
    db.save({ ...entry, status: 'unclear' })
    assert.deepEqual(db.passages(), [])
    db.save({ ...entry, status: 'changed' })
    assert.equal(db.passages()[0].text, control)
    db.setPrefs({ recall: false })
    assert.deepEqual(db.passages(), [])
    db.setPrefs({ recall: true })
    db.save({ ...entry, status: 'changed', sample: 'shelf' })
    assert.deepEqual(db.passages(), [])
    db.remove(entry.id, 'entry')
    assert.equal(db.get(entry.id), null)
  } finally {
    db.close()
  }
})
test('选句计算只使用这一组数字', () => {
  const crowded = '甲车间上月返工率从 37% 降到 12%。' + trend + '备用组的电压从 16 个降到 11 个。'
  const data = prepareLab('cause', crowded, undefined, {}, trend)
  assert.equal(data.previous, 58)
  assert.equal(data.treated, 68)
  const multi =
    '造纸机订单从 800 单增到 930 单。这台机床的故障从 50 次降到 30 次。所以多加一次点检每月能减少20次故障。'
  const claim = '所以多加一次点检每月能减少20次故障。'
  const second = prepareLab('cause', multi, undefined, {}, claim)
  assert.equal(second.previous, 50)
  assert.equal(second.treated, 30)
  assert.equal(
    prepareLab('cost', '上一个工具花8小时做，每次省5分钟，每周只用五次。' + book, undefined, {}, book).hours,
    4,
  )
  assert.equal(
    prepareLab('selection', '回访了 30 人，收到 10 份，8 人满意。' + survey, undefined, {}, survey).population,
    800,
  )
})
test('把读到结尾与留下反馈分开处理', () => {
  const claim = '五百名读者打开第一章，读到最后的只有一百人，其中95人都说开头很好。看来开头根本不用改。'
  const group = prepareLab('selection', claim)
  assert.equal(group.kind, 'readers')
  assert.deepEqual(
    [group.all, group.kept, group.positive, group.known, group.lo, group.hi],
    [500, 100, 95, 95, 19, 100],
  )
  const withReplies = prepareLab('selection', examples.find((e) => e.id === 'silent')!.text)
  assert.deepEqual(
    [withReplies.all, withReplies.kept, withReplies.positive, withReplies.known, withReplies.lo, withReplies.hi],
    [1000, 200, 180, 200, 18, 98],
  )
  const result = safeParts({ rewrite: '问卷证明读者都爱开头。' }, claim, 'selection', true)
  assert.doesNotMatch(result.rewrite!, /问卷/)
  assert.match(result.question!, /400 名读者/)
  assert.match(result.alternative!, /19%/)
  const training = '五个班组使用同一种故障编号，培训时反复念，大家就会记住处置办法。'
  const lesson = prepareLab('binding', training)
  assert.equal(lesson.kind, 'skill')
  assert.equal(lesson.item, '故障编号')
  assert.equal(lesson.place, '处置办法')
  const safe = safeParts({ rewrite: '读者却只记住了声音。' }, training, 'binding', true)
  assert.doesNotMatch(JSON.stringify(safe), /读者|小说|伏笔/)
  assert.match(safe.check!, /处置办法/)
})
test('试读计划不用假造的事实替代实际记录', () => {
  const story = '准备让推理小说的第一章就把凶手的名字告诉读者，这样后面一定会更吸引人。'
  assert.equal(prepareLab('general', story).kind, 'trial')
  assert.equal(prepareLab('general', story).aGo, 0)
  const reply = safeParts(
    { alternative: '经过试读后发现确实更好。', rewrite: '试读证明大家更喜欢。' },
    story,
    'general',
    true,
  )
  assert.doesNotMatch(reply.rewrite!, /经过试读|试读证明|一定会/)
  assert.match(reply.rewrite!, /随机分给两组新读者/)
  const md = makeMarkdown(
    { ...entry, revision: '<script>alert(1)</script> ![image](http://example.invalid/x.png)' },
    false,
    true,
  )
  assert.ok(!md.includes('<script>') && !md.includes('![image]'))
})
