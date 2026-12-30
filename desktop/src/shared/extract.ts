import { cost, nice } from './labMath'
import type { LensId, LabValues } from './types'
export function contextOf(text: string, focus: string) {
  const t = text.trim()
  const pos = t.indexOf(focus)
  if (pos < 0) return focus.slice(0, 1000)
  if (t === focus) return t
  // Keep a deliberate selection central. Separate paragraphs often contain
  // independent calculations. Narrative passages still need adjacent evidence.
  const left = t.slice(Math.max(0, pos - 365), pos)
  const right = t.slice(pos + focus.length, pos + focus.length + 370)
  const preceding = left.split(/\n\s*\n/).at(-1) || ''
  const following = right.split(/\n\s*\n/)[0]
  const sameParagraph = (preceding + focus + following).trim()
  if (sameParagraph.length > focus.length + 25 || focus.length >= 32) return sameParagraph
  return (left + focus + right).trim()
}
export function searchOf(text: string, focus: string) {
  const pos = text.indexOf(focus)
  if (pos < 0) return focus
  if (focus === text) return text.length <= 360 ? text : text.slice(0, 176) + ' ' + text.slice(-174)
  if (beforeAfter(focus) || surveyData(focus) || readerGroup(focus) || extractTime(focus)) return focus
  if (focus.length > 92) return focus.length <= 325 ? focus : focus.slice(0, 160) + ' ' + focus.slice(-160)
  const left =
    text
      .slice(Math.max(0, pos - 100), pos)
      .split(/\n\s*\n/)
      .at(-1) || ''
  const right = text.slice(pos + focus.length, pos + focus.length + 40).split(/\n\s*\n/)[0]
  return (left + focus + right).trim()
}
export function evidenceOf(text: string, focus: string, lens: LensId) {
  const around = contextOf(text, focus)
  if (text.trim() === focus || !focus.trim()) return around
  const at = around.indexOf(focus)
  if (at < 0) return around
  // Prefer the selected statement when several examples share a paragraph.
  const hasCalculation = (s: string) =>
    lens === 'cause'
      ? beforeAfter(s)
      : lens === 'cost'
        ? extractTime(s)
        : lens === 'selection'
          ? readerGroup(s) || surveyData(s)
          : lens === 'network'
            ? capacityParams(s)?.hasDuration
            : null
  if (hasCalculation(focus)) return focus
  const previous = around
    .slice(0, at)
    .trimEnd()
    .replace(/[。！？；]+$/, '')
  const preceding = previous.slice(Math.max(...Array.from('。！？；\n', (s) => previous.lastIndexOf(s))) + 1)
  const pair = (preceding + (preceding ? '。' : '') + focus).trim()
  if (hasCalculation(pair)) return pair
  if ((lens === 'cause' || lens === 'cost' || lens === 'selection') && hasCalculation(around)) return focus
  return around
}
const digits: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
}
function hanNumber(token: string) {
  if (!/[十百千万]/.test(token)) return token.length === 1 ? String(digits[token]) : token
  const scale: Record<string, number> = { 十: 10, 百: 100, 千: 1000, 万: 10000 }
  let n = 0,
    section = 0,
    v: number | undefined,
    previous = 1e5
  for (const ch of token) {
    if (ch in digits) {
      if (v !== undefined && v !== 0) return token
      v = digits[ch]
      continue
    }
    if (ch === '万') {
      if (n || (!section && !v)) return token
      n = (section + (v ?? 0)) * 1e4
      previous = 1e4
      section = 0
      v = undefined
    } else {
      if (scale[ch] >= previous || (!v && ch !== '十')) return token
      section += (v ?? 1) * scale[ch]
      previous = scale[ch]
      v = undefined
    }
  }
  if (/[百千万][一二两三四五六七八九]$/.test(token)) return token
  return String(n + section + (v ?? 0))
}
export const normalizeData = (text: string) =>
  text
    .normalize('NFKC')
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/\s/g, '')
    .replace(/(?:半个|半)小时/g, '0.5小时')
    .replace(
      /[零〇一二两三四五六七八九十百千万]{1,12}(?=次|分钟|秒|毫秒|天|周|小时|个小时|名|位|人|个(?:用户|请求|客户|账号|窗口|工位)|份|家|辆|张|台|起|件|条|单)/g,
      hanNumber,
    )

export function extractTime(text: string) {
  const s = normalizeData(text)
  const num = (...patterns: RegExp[]) => {
    for (const re of patterns) {
      const m = s.match(re)
      if (m && Number.isFinite(Number(m[1]))) return Number(m[1])
    }
    return undefined
  }
  const hours = num(
    /(?:花|耗时|预计|投入|成本|工时|占用|需要|大约|要|开发|写完|制作)(?:费|是|为|大约|约|了|掉|要|需|共|至少|只需|只要|得|总共|时长|接近)*(\d+(?:\.\d+)?)(?:个)?小时/,
    /(\d+(?:\.\d+)?)(?:个)?小时(?:开发|写|做|搭建|编写|的投入|自动化|的开发|才能开发|搞定|做完)/,
  )
  let weekly = num(/每(?:周|星期|礼拜)[^，。！？；]{0,10}?(\d+)次/, /(\d+)次[\/每]周/)
  const daily = num(/每天[^，。！？；]{0,8}?(\d+)次/)
  const days = num(/每周.{0,6}?(\d+)天/)
  if (!weekly && days && daily && days <= 7) weekly = days * daily
  const saved = num(
    /(?:每次|单次|1次|每回|每份|每个|一次)(?:能|可以|可|大约|约|平均|预计|大概|只|就|帮我|至少|净)*(?:少用|省下|节约|节省|省|节省了|节约了|省了|少花|缩短)(?:约|大约|至少|大概|了)?(\d+(?:\.\d+)?)分钟/,
    /(?:单次节省|每次省|每次净省)(\d+(?:\.\d+)?)分钟/,
  )
  const before = num(
    /(?:原来|原先|以前|每次|每回|手工|人工|手动|从|之前|平时)[^，。！？；省少]{0,10}?(\d+(?:\.\d+)?)分钟/,
  )
  const after = num(
    /(?:现在只要|现在要|现在需要|现在|缩短到|降到|改成|变成|只要|现在只需|运行只要|压缩到|自动化后|用它只需|脚本只要|只用|缩短至|现在每次|压到)(\d+(?:\.\d+)?)分钟/,
  )
  const review = num(
    /(?:另|还|额外|再|需要|要).{0,8}(?:复核|检查|校对|返工|审核|核对)(?:耗时|要|需|还要|需要|花)?(\d+(?:\.\d+)?)分钟/,
    /(?:另|还|额外|再|要|加)(?:得|需要|要|需|花|用)?(\d+(?:\.\d+)?)分钟(?:复核|检查|校对|返工|审核|核对)/,
  )
  const horizon = num(
    /(?:做完|需要|用|第|在|只需|预计|要|是|大概|坚持|只要|约|一共)?(\d+)周(?:就|能|肯定|可以|后|内|即|便|回本|收回|一定)/,
  )
  if (
    !hours ||
    !weekly ||
    hours > 10000 ||
    weekly > 10000 ||
    (saved === undefined && !(before && after !== undefined))
  )
    return null
  if (saved === undefined && before === undefined) return null
  const gross = saved ?? before! - after!
  const saving = Number((gross - (review || 0)).toFixed(3))
  if (!Number.isFinite(saving) || Math.abs(saving) > 9000) return null
  const math = cost(hours, saving, 0, weekly)
  const detail =
    '前期 ' +
    nice(hours) +
    ' 小时（' +
    nice(hours * 60) +
    ' 分钟），每周 ' +
    nice(weekly) +
    ' 次，' +
    (review ? '扣除每次 ' + nice(review) + ' 分钟复核后，' : '') +
    (saving < 0 ? '每次反而多用 ' : '每次净省 ') +
    nice(Math.abs(saving), 2) +
    ' 分钟。'
  const horizonText =
    horizon && horizon < 1000
      ? '按 ' + horizon + ' 周算，净节省 ' + nice(horizon * weekly * saving, 2) + ' 分钟。'
      : ''
  const claim =
    math.saving > 0
      ? '至少使用 ' + nice(math.times) + ' 次，在第 ' + nice(math.weeks) + ' 周才能抵消前期时间。'
      : '每次都没有净节省，重复使用无法抵消前期投入。'
  return {
    hours,
    weekly,
    saving,
    before: saved !== undefined ? undefined : before,
    after: saved !== undefined ? undefined : after! + (review || 0),
    times: math.times,
    weeks: math.weeks,
    detail,
    horizonText,
    claim,
    result: detail + horizonText + claim,
  }
}
export function beforeAfter(text: string) {
  const s = normalizeData(text)
  const m = s.match(
    /(?:从|由|原为|原来是|之前为|之前是|此前为|原本)?(\d+(?:\.\d+)?)(%|次|张|单|件|起|台|人|个|份|位|分钟|小时|秒|天)(?:[，,]?(?:现在|如今|现已|后来|目前|然后|已经|降幅|直接|大幅|逐步|迅速|已|一下|迅速地))?(?:下降|上升|提高|降低|升高|减少|增加|提升|增长|下滑|缩短|变少|降低|变|跌|涨|增|减|降|升)(?:到|至|为|成)(\d+(?:\.\d+)?)(%|次|张|单|件|起|台|人|个|份|位|分钟|小时|秒|天)/,
  )
  if (!m || m[2] !== m[4]) return null
  const a = +m[1],
    b = +m[3],
    unit = m[2]
  if ((unit === '%' && Math.max(a, b) > 100) || Math.max(a, b) > 1e7) return null
  return { a, b, unit, delta: Number(Math.abs(a - b).toFixed(6)), point: unit === '%' ? '个百分点' : unit }
}
export function readerTrial(text: string) {
  return (
    /(?:小说|连载|插图|人物|第一章|读者|首章|情节|故事|开篇|悬疑|开头|主角|章节|结局)/.test(text) &&
    /(?:准备|想|换成|改为|如果|打算|计划|必然|应该|一定|肯定|会不会|能不能|这样|是否|有了|试试)/.test(text) &&
    /(?:读下去|接着读|想看|继续看|追读|吸引|留住|留存|点击|翻页|接着看|完读|往下读|更想|继续读|看下去|接着翻|读下一章)/.test(
      text,
    ) &&
    !/(?:问卷|调研|读到最后|读到结尾|读到终章|读完整本|采访|受访|评论区|反馈|调查|读到第|订阅者|流失率|只问|好评率|回复|统计|读完的人|受访者|\d+\s*%)/.test(
      text,
    )
  )
}
export function skillTest(text: string) {
  return (
    /培训|学员|新人|交接|操作手册|流程|操作员|班组|上岗|设备编号|工人|设备代号|单词|权限|零件号|口诀|规则名|岗位|员工|同事|故障|处置|车间/.test(
      text,
    ) && !/读者|情节|小说|第.{1,4}章|伏笔/.test(text)
  )
}
export function readerGroup(text: string) {
  const t = normalizeData(text)
  if (!/(?:读者|点开|第一章|首章|开头|开篇)/.test(t)) return null
  const cohort = t.match(
    /(\d+)(?:个|位|名|人)(?:用户|读者|人)?(?:点开|看了|开始|打开|点击|读了|看过|读过|阅读|进入|首章|从第一章)|(?:首章|第一章|第1章)[^。]{0,12}?(\d+)(?:人|位|名|个)/,
  )
  if (!cohort) return null
  const reached = t
    .slice((cohort.index || 0) + cohort[0].length)
    .match(
      /(?:读到|追到|看到|读完|追完|看到|留到)(?:了)?(?:最后|结局|末尾|结尾|终章|全文|全书|大结局|第[一二三四五六七八九十百\d]+章)?(?:的|人|读者|仅|只|剩|还|有|共|是|才|下来|下|到|了|其中|总共|不到|约){0,8}(\d+)(?:人|名|位|个)/,
    )
  if (!reached || /不到|约/.test(reached[0])) return null
  const tail = t.slice((cohort.index || 0) + cohort[0].length + (reached.index || 0) + reached[0].length)
  const yes = tail.match(
    /(\d+)(?:人|名|位|个)(?:读者)?(?:都|认为|表示|说|觉得|给|很|十分|对|非常|开篇|开头|对开头|喜欢看){0,6}(?:好评|喜欢|满意|精彩|有趣|吸引人|好看|好|不错)/,
  )
  if (!yes || /反对|不喜欢|不满意|差评|给了低分|不太|不好|不精彩|不吸引/.test(tail.slice(0, 85))) return null
  const all = Number(cohort[1] || cohort[2]),
    kept = Number(reached[1]),
    positive = Number(yes[1])
  if (!all || !kept || kept > all || positive > kept || !positive || all > 1e8) return null
  const full = /(?:都|全都|全部|一共|均|全体|全数)(?:填写|填|答|回答|给出|回复|参加|做|完成|回|提交|参与)/.test(
    tail.slice(0, yes.index),
  )
  const known = full ? kept : positive
  return {
    all,
    kept,
    positive,
    known,
    full,
    lo: (100 * positive) / all,
    hi: (100 * (positive + all - known)) / all,
  }
}
export function surveyData(text: string) {
  const t = normalizeData(text)
  if (!/问卷|调查|回复|回应|反馈|回访|收到|采访|作答|填了|回收|投票|受访|收回/.test(t)) return null
  const n =
    t.match(
      /(?:给|向|问卷发给|调查了|邀请了|其中|共|有|在|了|对|从)?(\d+)(?:名|位|人|个|家|户|份|张)(?:新|老)?(?:读者|参会者|观众|玩家|访客|听众|观众|学员|业主|用户|客户|乘客|员工|问卷|学生|会员|顾客|家庭|人)?[^。！？]{0,28}?(?:参加|参与|收回|回收|完成|提交|回应|作答|回复|回了|只有|回访了|填了|收到|其中|接受采访的有)(?:了|的有|到|有效|有|问卷|共|仅有|的)?(\d+)(?:名|位|人|个|家|户|份|张)/,
    ) ||
    t.match(
      /(\d+)(?:名|位|人|个|家|户|份|张)(?:读者|客户|用户|观众|玩家|人|业主|成员|会员|顾客|问卷).{0,35}?(\d+)(?:名|位|人|个|家|户|份|张).{0,8}?(?:填了|填写|接受|回复|回应|完成|参与|受访|作答|回收|反馈)/,
    )
  if (!n || +n[1] < +n[2] || +n[2] < 1) return null
  const after = t.slice((n.index || 0) + n[0].length)
  const positive = after.match(
    /(\d+)(?:名|位|人|个|家|户|份|张)(?:受访者|用户|读者|客户)?(?:说|认为|都|表示|选择|给出|感觉|投|觉得|给|非常|很){0,3}(?:对[^，。；]{1,9}?)?(支持|满意|喜欢|同意|认可|好评|赞成)/,
  )
  const p =
    after.match(
      /(\d+(?:\.\d+)?)%(?:的)?(?:人|用户|读者|客户|受访者|参与者)?(?:说|认为|都|表示|选择|给出|感觉|投|觉得|给|非常|很){0,3}(?:对[^，。；]{1,9}?)?(支持|满意|喜欢|同意|认可|好评|赞成)/,
    ) || after.match(/(?:满意度|支持率|好评率|赞成率)(?:为|是|高达|达到)?(\d+(?:\.\d+)?)%/i)
  const a = +n[1],
    b = +n[2],
    c = positive ? +positive[1] : p ? (+p[1] * b) / 100 : null
  const label = (positive?.[2] || p?.[2] || p?.[0].slice(0, 2))?.replace('好评', '认可')
  if (
    !label ||
    c === null ||
    c > b ||
    c < 0 ||
    a > 1e9 ||
    /(?:不满意|不喜欢|不支持|反对|不认可|不同意|否定|差评)/.test(after)
  )
    return null
  return {
    all: a,
    respond: b,
    yes: c,
    known: (b / a) * 100,
    approval: (c / b) * 100,
    lo: (c / a) * 100,
    hi: ((c + a - b) / a) * 100,
    label,
  }
}
export function capacityParams(text: string): LabValues | null {
  const t = normalizeData(text)
  if (
    !/(?:服务器|并发|性能|请求|网关|单测|压测|账号|接口|吞吐|上传|客户端|线程|响应|访问量|消息队列|队列|连接池|时延|单机|负载|加载|排队|窗口|工位|机器|单用户|访问)/i.test(
      t,
    )
  )
    return null
  if (/(?:中转|便道|链路|捷径|近路|分流|线路|通路|路网|改道|路径|高速路)/.test(t)) return null
  const times = Array.from(t.matchAll(/(\d+(?:\.\d+)?)(毫秒|ms|秒钟|秒|s\b|分钟)/gi))
    .map((m) => +m[1] * (m[2] === '分钟' ? 60 : m[2] === '毫秒' || m[2].toLowerCase() === 'ms' ? 0.001 : 1))
    .filter((n) => n > 0 && n <= 7200)
  const n =
    t.match(
      /(\d+)(?:个|名|位|台|人|条)?(?:用户|客户|玩家|请求|人|账号|读者|顾客|学生|员工|客户端)?(?:同时|并发|一起|一同|集中|一起到达|一齐)/,
    ) || t.match(/(\d+)(?:个|名|位|台|条)?(?:用户|账号|顾客|请求|客户端|玩家)/)
  const slots = t.match(/(\d+)(?:个|台|名)?(?:可用)?(?:工作线程|工位|并行通道|窗口|线程|工作进程|服务台)/)
  return {
    kind: 'capacity',
    tasks: n ? Math.max(1, Math.min(1e7, Number(n[1]))) : 100,
    slots: slots ? Math.min(1e6, Math.max(1, +slots[1])) : 10,
    seconds: times[0] || 0.3,
    target: times[1] || 1,
    source: n || times.length || slots ? 'inferred' : 'illustrative',
    hasDuration: !!times.length,
    hasTarget: times.length > 1,
    hasTasks: !!n,
    hasSlots: !!slots,
  }
}
export function storyMode(text: string) {
  return (
    /(?:藏在|藏到|藏进|藏于|藏起|藏了|藏着|藏好|藏匿|隐瞒|瞒着|没人告诉|没告诉|秘密|不知情|没有告诉|没人知道|独自发现|无从得知|没看见|蒙在鼓里|偷偷|无人知晓|只有.{1,6}知道|得知|发现了|看不见)/.test(
      text,
    ) && !/(?:两人都|都知道|彼此|他也知道|她也知道|你也知道|双方都|对方知道|回执)/.test(text)
  )
}
export function validBindings(lens: LensId, text: string, raw: Record<string, unknown>): LabValues {
  const values: LabValues = {}
  const keys: Partial<Record<LensId, Record<string, number>>> = {
    knowledge: storyMode(text) ? { actor: 8, object: 12, where: 14 } : { a: 8, b: 8, fact: 16 },
    binding: { item: 10, place: 10 },
    cause: { metric: 14 },
    sample: { subject: 10 },
    selection: { group: 12 },
    network: { resource: 14 },
  }
  if (lens === 'general' && readerTrial(text)) keys.general = { idea: 14 }
  for (const [k, n] of Object.entries(keys[lens] || {})) {
    const word = String(raw[k] || '')
      .trim()
      .replace(/^[“「]|[」”]$/g, '')
    if (
      !word ||
      word.length > n ||
      !text.includes(word) ||
      /^(?:无|未知|未提及|暂无|null|没有|空|无信息|不明)$/.test(word) ||
      /[。？！、：\n\t<>]/.test(word)
    )
      continue
    if (k === 'b' && word === values.a) continue
    values[k] = word
  }
  if (lens === 'general' && readerTrial(text) && !values.idea) {
    const proposal = text
      .split(/[，。！？；\n]/)[0]
      .trim()
      .replace(/^(?:我|我们)?(?:准备|打算|考虑|计划|希望|想要|想|试试)(?:在|给)?/, '')
    if (proposal && proposal.length <= 20 && !/一定|希望|应该|肯定|如果|会不会|能否/.test(proposal))
      values.idea = proposal
  }
  if (lens === 'binding' && skillTest(text)) {
    const item = text.match(
      /(?:故障|零件|产品|机器|设备|产线|操作|权限|文件|物料|员工)?(?:编号|代码|代号|开关|按钮|术语|缩写|名称|权限名|关键词)/,
    )
    const linked = text.match(
      /(?:处置办法|处置流程|故障处理|处理方法|复位按钮|处理办法|操作步骤|操作规程|流程名称|使用场景|操作方法|复位开关|工作流程|功能|对应的权限|对应的动作|使用方法|具体动作|中文意思|释义|含义|产线)/,
    )
    if (item) values.item = item[0]
    if (linked) values.place = linked[0]
  }
  if (lens === 'knowledge' && storyMode(text)) {
    const role = text.match(
      /(妻子|丈夫|女儿|儿子|姐姐|哥哥|妹妹|弟弟|母亲|父亲|师傅|警察|保安|小偷|侦探|警官|小[\u4e00-\u9fa5]|阿[\u4e00-\u9fa5])(?:[，,]|刚一|一进门|竟然|却|径直|回来|刚回来|回家|进门|一回来|竟|居然|一到家|马上|立刻|随即|当即|就|了|才|直接){0,5}(?:打开|走向|找到|拿出|提起|说出|取出|发现|翻出|摸到|说|看向|碰上|指向|写下|跑去|赶到)/,
    )
    if (role) values.actor = role[1]
    const pair = text.match(
      /(?:把|将)([^，。；！的]{1,10}?)(?:藏在|藏进|塞进|放在|放到|塞到|藏到|藏于)(?:了)?([^，。；！里内]{1,12})(?:里|内|，|。|$)/,
    )
    if (pair) {
      values.object = pair[1]
      values.where = pair[2]
    }
    if (values.actor && text.includes(String(values.actor) + '把' + String(values.object))) delete values.actor
  }
  if (lens === 'knowledge' && !storyMode(text)) {
    const pair = text.match(
      /(?:给|通知|告诉|联系|提醒|发给|叫|找|对)(?:了)?(?:两人[：:]?)?([\u4e00-\u9fa5A-Z]{1,6}?)(?:和|跟|与|、)([\u4e00-\u9fa5A-Z]{1,5}?)(?:说|发|单独|分别|都|，|。|；|！|回复|打|[：:])/,
    )
    if (pair && pair[1] !== pair[2]) {
      values.a = pair[1]
      values.b = pair[2]
    }
    if (values.a === '我' && /(?:分别|都回复|都知道)/.test(text)) delete values.a
    if (values.a === values.b) delete values.b
  }
  if (lens === 'cause' && !values.metric) {
    const metric = text.match(
      /(?:按时(?:完成|办结)?率|转化率|点击率|活跃率|投诉(?:率|量|次数)|超时率|打开率|复购率|退货率|事故(?:数|量|次数)|满意度|完读率|工单量|销售额|故障率|流失率|注册量|尾随|留存率|购买率|好评率|平均耗时|人均耗时|订单量|误报率|漏报率|报修量|进水次数)/,
    )
    if (metric) values.metric = metric[0]
  }
  if (lens === 'sample' && !values.subject) {
    const s = text.match(
      /(?:超期|超时|逾期|长期|慢|积压|过期|未结|长时|长停|久停|滞留)(?:的|待办)?(?:工单|订单|单|车辆|车|条目|记录|活动|任务|客户|乘客|商品|书籍|视频|项目)/,
    )
    if (s) values.subject = s[0]
  }
  return values
}
export function schedule(slots: number, tasks: number, seconds: number, target: number) {
  const waves = Math.ceil(tasks / slots)
  const last = Number((waves * seconds).toFixed(6))
  const perSlot = Math.floor(target / seconds + 1e-8)
  return {
    waves,
    last,
    perSlot,
    within: Math.min(tasks, perSlot * slots),
    minimum: perSlot > 0 ? Math.ceil(tasks / perSlot) : Infinity,
  }
}
