import { examples } from './examples'
import type { LabValues, LensId } from './types'
import {
  beforeAfter,
  capacityParams,
  evidenceOf,
  extractTime,
  storyMode,
  surveyData,
  validBindings,
  readerGroup,
  skillTest,
  readerTrial,
} from './extract'
export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v))
export { nice, cost } from './labMath'
export function selection(known: number, approval: number, missing: number) {
  const lo = (known * approval) / 100,
    hi = lo + 100 - known
  return { lo, hi, total: lo + ((100 - known) * missing) / 100 }
}
export function exposure(share: number, repeat: number, other: number) {
  const rows = share * repeat + (100 - share) * other
  return { rows, portion: (100 * share * repeat) / rows }
}

// Symmetric, nonatomic Braess network. Each variable segment takes x/100 minutes.
// When the connector carries X units, each variable segment carries (N+X)/2.
export function roads(total: number, percent: number, fixed: number, toll: number) {
  const count = (total * percent) / 100,
    load = (total + count) / 2
  const variable = load / 100,
    oldRoute = variable + fixed,
    shortcut = 2 * variable + toll
  const before = total / 200 + fixed
  const after = oldRoute * (1 - percent / 100) + (shortcut * percent) / 100
  const eqCount = clamp(200 * (fixed - toll) - total, 0, total)
  const equilibrium = (eqCount / total) * 100
  const eqDelay = (total + eqCount) / 200
  const eqTime = eqCount === 0 ? before : 2 * eqDelay + toll
  return { count, load, variable, oldRoute, shortcut, before, after, eqCount, equilibrium, eqTime }
}
export const defaults: Record<LensId, LabValues> = {
  cause: { treated: 90, control: 80, good: true, showControl: true },
  knowledge: { a: '甲', b: '乙', fact: '约定变更', aSaw: true, bSaw: true, ab: false, ba: false, pov: 'a' },
  sample: { share: 10, repeat: 9, other: 1 },
  vision: { dot: '#888888', bg1: '#283b47', bg2: '#e4e4de', op: 0 },
  binding: { item: '铜钥匙', place: '值班室', count: 3, seed: 0, trial: 'read', pick: '' },
  network: { total: 4000, percent: 100, fixed: 45, toll: 0 },
  selection: { known: 20, approval: 90, missing: 40 },
  cost: { hours: 6, before: 8, after: 3, weekly: 3 },
  general: {},
}
export function prepareLab(
  lens: LensId,
  original: string,
  sample?: string,
  bindings: LabValues = {},
  focus = original,
): LabValues {
  const text = sample ? original : evidenceOf(original, focus, lens)
  const data = seedValues(lens, text, sample)
  return { ...data, ...(!sample ? validBindings(lens, text, {}) : {}), ...bindings }
}
function seedValues(lens: LensId, text: string, sample?: string): LabValues {
  const seed = { ...defaults[lens] }
  if (lens === 'general' && readerTrial(text))
    return { kind: 'trial', source: 'manual', aGo: 0, aStop: 0, bGo: 0, bStop: 0 }
  const example = examples.find((e) => e.id === sample && e.text === text && e.lens === lens)
  if (example?.lab) return { ...seed, ...example.lab, source: 'example' }
  const normalized = text
    .normalize('NFKC')
    .replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/\s/g, '')
  let detected = false
  const set = (key: string, match: RegExp | number, lo: number, hi: number) => {
    const n = typeof match === 'number' ? match : Number(normalized.match(match)?.[1])
    if (Number.isFinite(n) && n >= lo && n <= hi) {
      seed[key] = n
      detected = true
    }
  }
  if (lens === 'cause') {
    const match = beforeAfter(text)
    if (match)
      return {
        ...seed,
        kind: 'before',
        previous: match.a,
        treated: match.b,
        unit: match.unit,
        source: 'inferred',
        control: Number((match.a + (match.b - match.a) * 0.5).toFixed(match.unit === '%' ? 1 : 0)),
        upper: match.unit === '%' ? 100 : Math.max(10, Math.ceil(Math.max(match.a, match.b) * 1.6)),
      }
    const p = normalized.match(
      /(?:按时|转化|达标|完结|准时|出事|完成|成功|误报|超时|异常|失败|留存|点击|投诉|事故|响应|出错|到达|好评|复购|打开|减少后|其中)(?:率|比例|占比|率达|率为|率是|的)?(?:高达|达到|已达|有|达|为|是|只有|仅有|至)?(\d{1,3}(?:\.\d+)?)%/,
    )
    const ps = [...normalized.matchAll(/(\d{1,3}(?:\.\d+)?)%/g)]
    if (p || ps.length === 1) set('treated', Number((p || ps[0])[1]), 0, 100)
    if (/(超时|误报|事故|失败|出错|投诉|异常)率/.test(normalized)) seed.good = false
    if (!p && !ps.length) {
      const pair = normalized.match(
        /(\d+)(?:张|个|位|人|户|次|份).{0,36}?(?:最后|其中|最终|有)(\d+)(?:张|个|位|人|户|次|份)/,
      )
      if (pair) set('treated', Math.round((Number(pair[2]) / Number(pair[1])) * 1000) / 10, 0, 100)
    }
    if (detected) seed.control = clamp(Number(seed.treated) + (seed.good ? -10 : 10), 0, 100)
    if (normalized.includes('对照组'))
      set(
        'control',
        /对照组(?:的|为|是|只有|有)?(?:按时率|转化率|达标率|完成率|成功率)?(?:为|是)?(\d{1,3}(?:\.\d+)?)%/,
        0,
        100,
      )
  }
  if (lens === 'knowledge') {
    if (storyMode(text))
      return {
        kind: 'story',
        actor: '当事人',
        object: '物品',
        where: '藏身处',
        reader: true,
        observed: false,
        told: false,
        found: false,
        source: 'illustrative',
      }
    const roles = [
      ...new Set(
        normalized.match(
          /(?:前端|后端|主管|值班员|经理|老师|保安|小[王张明李赵红陈林徐周郑刘吴钱高马杨孙黄江芳虎华雨美方杰夏何强]|阿[明强丽芳棠云杰飞青南华]|甲方|乙方)/g,
        ) || [],
      ),
    ]
    if (roles.length >= 2) {
      seed.a = roles[0]
      seed.b = roles[1]
      detected = true
    }
    const fact = normalized.match(/(?:改到|改在|换到|改为|约在|移到|转到|移至)([^，。！；？！「」“”]{1,10})/)
    if (fact) {
      seed.fact = fact[0]
      detected = true
    }
  }
  if (lens === 'network') {
    const params = capacityParams(text)
    if (params) return { ...seed, ...params }
    set('total', /(\d{3,5})辆/, 500, 10000)
    set('fixed', /固定(?:路段|用时|耗时|花费|是|为|的){0,3}(\d+)分钟/, 15, 80)
  }
  if (lens === 'sample') {
    const ratio = normalized.match(/(?:占比|占|比例为|仅占|只有)(?:了)?(\d{1,2})%/)
    if (ratio && /(?:快照|截图|行数|入镜|看板|列表|出现记录|巡查|抽查)/.test(normalized)) {
      seed.rowsMode = true
      set('share', Number(ratio[1]), 1, 99)
    } else if (ratio) set('share', Number(ratio[1]), 1, 99)
    const han = normalized.match(/(?:占|达到)(?:了)?([一二两三四五六七八九])成/)
    if (han) {
      seed.rowsMode = /(?:快照|截图|行数|入镜|看板|列表|出现记录|巡查|抽查)/.test(normalized)
      set('share', han[1] === '两' ? 20 : '〇一二三四五六七八九'.indexOf(han[1]) * 10, 1, 99)
    }
    set('repeat', /(?:反复出现|每个出现|各出现|停留|展示|挂了|入镜)(\d+)(?:次|天)/, 1, 30)
  }
  if (lens === 'binding') {
    if (skillTest(text))
      return { ...seed, kind: 'skill', item: '编号', place: '对应的操作', source: 'illustrative' }
    const pair = normalized.match(
      /(?:把|将)([^。！？，：；]{1,6}?)(?:藏进|塞进|放到|放在|藏在|留在|搁在)(?:了)?([^。！？，；：里内旁]{1,6})(?:里|内|旁|，|。|$)/,
    )
    if (pair) {
      seed.item = pair[1]
      seed.place = pair[2]
      detected = true
    }
  }
  if (lens === 'vision') {
    const colors = normalized.match(/#[0-9a-f]{6}(?![0-9a-f])/gi)
    if (colors) {
      seed.dot = colors[0]
      detected = true
    }
  }
  if (lens === 'cost') {
    const exact = extractTime(text)
    if (exact)
      return {
        ...seed,
        source: 'inferred',
        hours: exact.hours,
        weekly: exact.weekly,
        before: exact.before ?? exact.saving,
        after: exact.after ?? 0,
        net: exact.before === undefined,
      }
    set('hours', /(\d{1,3})(?:个)?小时(?:开发|写|做|搭建|编写|的投入|自动化|的开发|才能开发)/, 1, 240)
    set('weekly', /每周(?:要|用|做|使用|运行|大概|大约|需要)*(\d+)次/, 1, 100)
    set('before', /(?:原来|之前|以前|每次要|每次花|手工要|手动需要|手动要|从|原来需要)(\d+)分钟/, 1, 240)
    set('after', /(?:现在只要|现在要|现在需要|缩短到|降到|改成|变成|只要|现在只需)(\d+)分钟/, 0, 240)
  }
  if (lens === 'selection') {
    const readers = readerGroup(text)
    if (readers) return { ...seed, kind: 'readers', source: 'inferred', ...readers }
    const survey = surveyData(text)
    if (survey)
      return {
        ...seed,
        source: 'inferred',
        known: Number(survey.known.toFixed(3)),
        approval: Number(survey.approval.toFixed(3)),
        population: survey.all,
        respondents: survey.respond,
        opinion: survey.label,
      }
    set(
      'approval',
      /(\d{1,3})%(?:的)?(?:人|用户|读者|客户)?(?:喜欢|满意|认为|好评|支持|表示满意|表示支持)/,
      0,
      100,
    )
    set('known', /(?:回收率|回复率|回应率|完读率)(?:为|是|达)?(\d+)%/, 1, 100)
  }
  seed.source = detected ? 'inferred' : 'illustrative'
  return seed
}
