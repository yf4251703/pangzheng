import fs from 'node:fs'
import path from 'node:path'
import type * as ORT from 'onnxruntime-node'
import { lensList } from '../shared/lenses'
import type { Candidate, Lookup, Match, LensId } from '../shared/types'
import { extractTime, beforeAfter, surveyData, readerGroup, readerTrial } from '../shared/extract'
import { type Passage } from './store'

// BERT Chinese basic tokenization + greedy WordPiece. No model hub is used at runtime.
export class Wordpiece {
  index: Map<string, number>
  cls: number
  sep: number
  unk: number
  constructor(vocab: string) {
    this.index = new Map(
      vocab
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map((w, i) => [w, i]),
    )
    this.cls = this.index.get('[CLS]')!
    this.sep = this.index.get('[SEP]')!
    this.unk = this.index.get('[UNK]')!
    if (!this.cls || !this.sep || !this.unk) throw Error('缺少分词表')
  }
  encode(text: string, max = 240) {
    const src = text
      .normalize('NFD')
      .toLowerCase()
      .replace(/[\p{Mn}\u0000\uFFFD]/gu, '')
      .replace(/[\u0001-\u001f\u007f]/g, ' ')
    const parts = src.match(/[\p{Script=Han}]|[\p{P}\p{S}]|[^\s\p{P}\p{S}\p{Script=Han}]+/gu) || []
    const ids = [this.cls]
    for (const p of parts) {
      if (ids.length >= max - 1) break
      const n = this.index.get(p)
      if (n != null) {
        ids.push(n)
        continue
      }
      if (p.length > 100) {
        ids.push(this.unk)
        continue
      }
      const pieces: number[] = []
      let start = 0
      while (start < p.length) {
        let end = p.length
        while (end > start) {
          const sub = (start ? '##' : '') + p.slice(start, end)
          const id = this.index.get(sub)
          if (id !== undefined) {
            pieces.push(id)
            break
          }
          end--
        }
        if (end === start) {
          pieces.splice(0, pieces.length, this.unk)
          break
        }
        start = end
      }
      ids.push(...pieces)
    }
    return [...ids.slice(0, max - 1), this.sep]
  }
}
export function cosine(a?: Float32Array, b?: Float32Array) {
  if (!a || !b) return 0
  let product = 0
  for (let i = 0; i < a.length; i++) product += a[i] * b[i]
  return product
}
export class Encoder {
  public available: boolean
  public failure = ''
  private session?: Promise<ORT.InferenceSession>
  private tok?: Wordpiece
  private ort?: typeof ORT
  private cache = new Map<string, Float32Array>()
  constructor(
    private models: string,
    private runtime?: string,
  ) {
    this.available =
      fs.existsSync(path.join(models, 'vocab.txt')) && fs.existsSync(path.join(models, 'model_quantized.onnx'))
  }
  private async init() {
    if (!this.session) {
      const ort: typeof ORT = this.runtime ? require(this.runtime) : require('onnxruntime-node')
      this.ort = ort
      this.tok = new Wordpiece(fs.readFileSync(path.join(this.models, 'vocab.txt'), 'utf8'))
      this.session = ort.InferenceSession.create(path.join(this.models, 'model_quantized.onnx'), {
        executionProviders: ['cpu'],
        intraOpNumThreads: 3,
        interOpNumThreads: 1,
        executionMode: 'sequential',
        graphOptimizationLevel: 'all',
        logSeverityLevel: 3,
      })
    }
    return this.session
  }
  get(s: string) {
    return this.cache.get(s)
  }
  clear() {
    this.cache.clear()
  }
  async prepare(input: string[], signal?: AbortSignal) {
    if (!this.available || !input.length) return
    try {
      const session = await this.init(),
        ort = this.ort!
      const remaining = [...new Set(input.filter((s) => !this.cache.has(s)))]
        .map((text) => ({ text, ids: this.tok!.encode(text) }))
        .sort((a, b) => a.ids.length - b.ids.length)
      for (let i = 0; i < remaining.length; i += 6) {
        signal?.throwIfAborted()
        const batch = remaining.slice(i, i + 6)
        const w = batch.at(-1)!.ids.length,
          count = w * batch.length
        const tokens = new BigInt64Array(count),
          mask = new BigInt64Array(count)
        batch.forEach(({ ids }, b) => {
          ids.forEach((id, k) => {
            tokens[b * w + k] = BigInt(id)
            mask[b * w + k] = 1n
          })
        })
        const tensor = (a: BigInt64Array) => new ort.Tensor('int64', a, [batch.length, w])
        const result = await session.run({
          input_ids: tensor(tokens),
          attention_mask: tensor(mask),
          token_type_ids: tensor(new BigInt64Array(count)),
        })
        const output = result.last_hidden_state
        const h = output.data as Float32Array,
          d = output.dims[2]
        for (let b = 0; b < batch.length; b++) {
          const vec = h.slice(b * w * d, b * w * d + d)
          const norm = Math.sqrt(cosine(vec, vec)) || 1
          for (let j = 0; j < vec.length; j++) vec[j] /= norm
          this.cache.set(batch[b].text, vec)
        }
        output.dispose()
        while (this.cache.size > 3600) this.cache.delete(this.cache.keys().next().value!)
      }
    } catch (err) {
      if (signal?.aborted) throw err
      this.available = false
      this.failure = (err as Error).message
    }
  }
}
const anchors = lensList.flatMap((l) => l.anchors)
const ignore = new Set(
  '这个 那个 一个 可以 这样 为什么 如果 如何 他们 还有 个很 并且 所以 认为 时候 只是 一个 已经 就是 的是 是否 但是 还是 那么 结果 因为 需要 不能 以后 的人 的一 了的 这样 这个 的时 之前 现在 之后 什么 应该 一样 知道 我们 都是'.split(
    ' ',
  ),
)
export function grams(str: string) {
  const pieces = str.toLowerCase().match(/[\p{Script=Han}]+|[a-z0-9]{2,}/gu) || []
  const g = new Set<string>()
  for (const s of pieces) {
    if (/^[a-z\d]/.test(s)) {
      g.add(s)
      continue
    }
    for (let i = 0; i < s.length - 1; i++) {
      const b = s.slice(i, i + 2)
      if (!ignore.has(b)) g.add(b)
    }
  }
  return g
}
function overlap(a: Set<string>, b: Set<string>) {
  let n = 0
  for (const w of a) {
    if (b.has(w)) n++
  }
  return n / Math.sqrt(Math.max(4, a.size) * Math.max(5, b.size))
}
export function rankLenses(text: string, encoder: Encoder) {
  const query = encoder.get(text)
  const lex = grams(text)
  const scored: Candidate[] = []
  // Prefer structurally verified tasks to a high similarity on a single shared noun.
  const formal: Partial<Record<LensId, boolean>> = {
    cost: !!extractTime(text),
    selection: !!(readerGroup(text) || surveyData(text)),
    cause:
      !!beforeAfter(text) &&
      /(因此|所以|证明|说明|效果|就是|意味着|作用|导致|有用|带来|可见|贡献|由于|得益于|归功)/.test(text),
  }
  for (const l of lensList) {
    if (l.id === 'general') continue
    const hits = l.keywords.split('|').filter((k) => text.includes(k)).length
    const similarities = l.anchors.map((anchor) => cosine(query, encoder.get(anchor))).sort((a, b) => b - a)
    const bestLex = Math.max(...l.anchors.map((anchor) => overlap(lex, grams(anchor))))
    const sem = similarities[0] * 0.84 + similarities[1] * 0.16
    const kw = hits > 0 ? 0.132 + Math.min(0.1, (hits - 1) * 0.046) : 0
    const structural =
      (l.id === 'cause' &&
        /(?:证明|归因|确定|说明|看来).{0,19}(?:有效|造成|带来|起效|发挥|效果|功劳|贡献|起了)|(?:改版|实施|投放|培训|调整|更换).{0,13}后.{0,24}(?:多了|少了|提高|降低|增加|下降|升至|减少)/.test(
          text,
        )) ||
      (l.id === 'sample' &&
        /(?:每日|每次|每天|巡查|合并|随机).{0,18}(?:截图|快照|行数|天数|在架|停留|时长|数一遍|拍一张|看一遍)|(?:停留|持续).{0,12}(?:天|个月|小时).{0,30}(?:占|数量|分母)/.test(
          text,
        )) ||
      (l.id === 'network' &&
        /(?:单人|单个|首个|少量|小流量|单次).{0,55}(?:默认|所有|全量|全体|全部).{0,18}(?:切|改|线路|路径|使用|打开)/.test(
          text,
        ))
        ? 0.132
        : 0
    const patterns: Partial<Record<LensId, RegExp>> = {
      vision:
        /(?:面板|屏幕|取色|灰点|图标|指示灯|色块|底色|色板|黑底|白底|背景|深色|浅色|大屏|看板|色值).{0,36}(?:发亮|发暗|偏暗|比较暗|亮|暗|浅了|刺眼|深了|看不清|醒目|辨认|强光)|(?:明暗|发亮|亮度|发暗|颜色).{0,22}(?:深色|浅色|底色|色块|背景|屏幕)/,
      cause:
        /(?:改成|替换|改为|换上|更换|变更|停止|取消|装修|加装|安装|启用|使用|发了|发布|上线|改了|增加|引入|采用|投放|开始|换了|更新|部署|做了|调整|推行|实行|推出|开启|推广|加入|接入|设置|开通|新建|新增|改用|改革|扩容|下调).{0,28}(?:后|以来|以来|起|结果|从|了).{0,44}(?:降到|降为|降至|降了|减少|涨到|涨了|翻倍|翻番|飙升|升到|升为|提升|变高|增长|增加|变少|更多|明显|下降|上升|减少|提高|多了|少了|有用|成效|效果|有效|没发生|没出事|没再|所以)|(?:降|升|涨|跌|增|减)(?:至|到|了).{0,22}(?:说明|所以|证明|可见|表明|归功)/,
      knowledge:
        /(?:没告诉|瞒着|没有人知道|未告知|不知情|没有告诉|没人知道|独自藏|偷偷藏|藏了起来|没和.{1,6}说过|没说过|分别通知|分别发给|各自得知|没见过|分别告诉|私下通知|还没告诉|独自发现|瞒过|不曾见过).{0,88}(?:竟|直接|知道|拿出|说|指出|来|约|明白|确定|肯定|照做|都|走进|打开|找到|找到了)|(?:章节|剧情|第.{1,4}章|小说).{0,55}(?:隐瞒|证词|藏|信息|不知|无从|知晓|知情)/,
      selection:
        /(?:只|仅|单独|专门)(?:向|对|找|给|去|挑|看|研究|调查|分析|访谈|采访|回访|问|联系|统计|抽取|询问|访问|关注|选).{0,28}(?:坚持|做完|写完|毕业|达标|入选|通过|买过|还在|在职|长期|得奖|胜出|出席|活下来|留下|成绩好|获奖|转正|上岸|成功|参加)|(?:只|仅|全是|都是|就问|只问).{0,18}(?:买完|看完|续费|订阅|付费|购买|留下|还在用|活跃|完结|读到|通关|下单|存活|幸存|参加|完读|读完|成功).{0,24}(?:样本|客户|调查|反馈|用户|读者|满意|喜欢|觉得|好评|数据)/,
      network:
        /(?:单人|单独|单次|低负载|测试|试用|试跑|测了|一台|一人|一条|一个|单个).{0,28}(?:秒|速度|等待|延迟|耗时|很快|吞吐|用时).{0,35}(?:同时|一起|全体|高峰|并发|全班|集体|全校|公司所有|全员|全量)|(?:一人|单测|小流量|单用户|单个|单台|单独|少量|只跑|一条请求|一辆|一个账号).{0,65}(?:高峰|所有|全体|全部|人人|大家|万人|双十一|都能).{0,26}(?:时延|延迟|秒|走|快|响应|打开|完成|速度|耗时)|(?:所有|全部|每个).{0,12}(?:车辆|司机|客户端|用户|请求).{0,35}(?:空闲|最快|最短|冷门|速度|延迟最低)/,
      cost: /(?:值吗|值得|划算|必要|合算).{0,26}(?:写个|写成|脚本|自动化|程序|开发|工具)|(?:脚本|写成|写个|写一|开发|搭建|做个|花费|工具|自动化|程序).{0,37}(?:值吗|值得|划算|合算|省时|节省)|(?:投入|花|开发|制作|写|做).{0,18}(?:小时|分钟|天).{0,75}(?:回本|省|节约|少用|节省|自动化)/,
      binding:
        /(?:提到|提了|写了|出现|提及|多次|反复|重复).{0,30}(?:记起|记得|忘记|记住|记牢|记清|想起|记不|印象|记忆|读者|联系起来|对应|配对|认出)|(?:大结局|剧情|读者|观众|学生|听众).{0,30}(?:记起|记住|记得|记清|记熟|想起|能把|记牢|联想|关联|忘记|认出)/,
      sample:
        /(?:挑个时间|抽个时间|随时看|抽个点|路过|随便看|随机抽|随机选|抽个时刻|某个时刻|任意时间|隔一阵).{0,40}(?:久|长|停留|多次|频繁|慢|耗时|卡着|积压|滞销)|(?:定时|每日|每天|每晚|每周|每次|随机时刻|抽查).{0,25}(?:积压|总能看见|画面|截图|在库|在场|看板|列表|待办|摄像头|监控|车牌|在售|盘点|拍照)/,
    }
    const pattern = formal[l.id] ? 0.45 : patterns[l.id]?.test(text) ? 0.237 : 0
    const weakCost =
      l.id === 'cost' &&
      !pattern &&
      !hits &&
      !/(?:耗费|开发|改造|回收|时间成本|投入|省|节约|抵|效率|成本|简化|手工|手动|编程|脚本)/.test(text)
    const unsupported =
      (l.id === 'selection' &&
        !pattern &&
        !/(?:人群|发言|喜欢|评价|评分|接受|反馈|采访|评论|订阅|读到|读完|看完|完读|留到|通关|通过|成功|流失|抽样|样本|筛选|调查|参与|回访|在场|满意|用户说|读者说|大家说|客户说|留下|表单|打分|愿意|活跃|剩下|投票|买过|打赏|回应|回复|同意|幸存|结果|报名|好评|弃|放弃)/.test(
          text,
        )) ||
      (l.id === 'network' &&
        !pattern &&
        !structural &&
        !/(?:拥|高峰|个人|延迟|速度|共享|最快|最短|效率|排队|队伍|并发|网络|慢|开通|推荐|分流|换路|路径|线路|流量|司机|路口|负载|堵|道路|捷径|便道|绕路|近路|隧道|桥|匝道|集体|都走|车辆)/.test(
          text,
        ))
    const score =
      sem +
      kw +
      structural +
      pattern +
      Math.min(0.11, bestLex * 0.4) -
      (weakCost ? 0.085 : 0) -
      (unsupported ? 0.27 : 0)
    scored.push({ id: l.id, score })
  }
  scored.sort((a, b) => b.score - a.score)
  const s = scored[0],
    s2 = scored[1]
  const threshold = encoder.available ? 0.572 : 0.126
  if (!formal.selection && readerTrial(text) && !(['knowledge', 'binding'].includes(s.id) && s.score > 0.78))
    scored.unshift({ id: 'general', score: Math.max(s.score + 0.055, 0.7) })
  else if (s.score < threshold || (s.score < threshold + 0.043 && s.score - s2.score < 0.036))
    scored.unshift({ id: 'general', score: threshold })
  return scored
}
// Favor the transferable principle over a scene that happens to share a noun.
// A candidate must exist verbatim in the currently indexed source.
const principles: Partial<Record<LensId, RegExp>> = {
  cause: /两种解释都能|一旦人能|原先的危险|同一时刻没有|未经干预/,
  knowledge: /别把读者看到的镜头|读者能把两条线索|双方可见的范围/,
  sample: /每个对象有几次|挂得久的工单|每个编号只有一次/,
  vision: /最有用的动作是对调|较亮的感觉跟着/,
  binding: /写伏笔和写交接文档|认出的.{0,8}哪两个/,
  network: /只让一辆车试走|所有司机都能根据/,
}
export class Recall {
  private list: (Passage & { grams: Set<string> })[] = []
  constructor(public encoder: Encoder) {}
  index(passages: Passage[]) {
    this.list = passages.map((p) => ({ ...p, grams: grams(p.search || p.text) }))
  }
  async warm() {
    await this.encoder.prepare(anchors)
    if (this.list.length <= 175) await this.encoder.prepare(this.list.map((p) => p.search || p.text))
  }
  async find(input: string, selected?: LensId, signal?: AbortSignal): Promise<Lookup> {
    const text = input.replace(/\s+/g, ' ').trim().slice(0, 360)
    if (!text) return { quotes: [], lenses: [], semantic: this.encoder.available }
    const words = grams(text)
    await this.encoder.prepare([text, ...anchors], signal)
    const candidates = rankLenses(text, this.encoder)
    const preferred = selected || candidates[0].id
    const list = this.list.map((p) => ({ p, lex: overlap(words, p.grams) }))
    const relevant =
      list.length <= 175
        ? list
        : list
            .sort(
              (a, b) =>
                b.lex + (b.p.lens === preferred ? 0.07 : 0) - (a.lex + (a.p.lens === preferred ? 0.07 : 0)),
            )
            .slice(0, 95)
    await this.encoder.prepare(
      relevant.map((x) => x.p.search || x.p.text),
      signal,
    )
    const v = this.encoder.get(text)
    const high = new Map<string, Match>()
    for (const { p, lex } of relevant) {
      const sem = cosine(v, this.encoder.get(p.search || p.text))
      const isSame = p.lens === preferred && preferred !== 'general' && p.origin === 'daily'
      const principle = isSame && principles[preferred]?.test(p.text)
      const outcome = p.origin === 'history' && p.lens === preferred
      const score =
        sem +
        Math.min(0.17, lex * 0.65) +
        (isSame ? 0.115 : 0) +
        (p.origin === 'daily' ? 0 : 0.025) +
        (principle ? 0.31 : 0) +
        (outcome ? 0.055 : 0)
      // Similar situations can still rest on different principles. Require a strong
      // independent match before borrowing a reading from another topic.
      const unrelated = p.lens && !isSame && p.origin === 'daily'
      if (!isSame && v && (unrelated ? score < 0.735 || sem < 0.586 : score < 0.633 && lex < 0.22)) continue
      if (!isSame && !v && lex < 0.18) continue
      if ((high.get(p.id)?.score || -1) >= score) continue
      high.set(p.id, {
        id: p.id,
        title: p.title,
        origin: p.origin,
        lens: p.lens,
        snippet: p.text,
        caption: p.caption,
        score,
      })
    }
    const quotes = [...high.values()].sort((a, b) => b.score - a.score).slice(0, 3)
    return { quotes, lenses: candidates.slice(0, 3), semantic: !!v }
  }
}
