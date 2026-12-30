import React, { useId, useMemo, useState } from 'react'
import { RotateCcw, Check, X, ArrowRight, Eye, RefreshCw, CornerDownRight } from 'lucide-react'
import { type LabValues, type LensId, type Review } from '../shared/types'
import { selection, cost, exposure, roads, nice, clamp, defaults } from '../shared/lab'
import { lenses } from '../shared/lenses'
import { BeforeAfter, Perspective, Capacity, ReaderTrial } from './Variants'
type Change = (delta: LabValues) => void
export type Props = { v: LabValues; change: Change }

export function Fork({ parts, v, change }: { parts: Review } & Props) {
  const sel = String(v.fork || 'unknown')
  const content = sel === 'yes' ? parts.positive : sel === 'no' ? parts.negative : parts.check
  return (
    <section className="fork-box">
      <h3>{parts.condition}</h3>
      <div className="choice-switch" role="group" aria-label="切换条件">
        {[
          ['yes', '如果是'],
          ['no', '如果否'],
          ['unknown', '还不知道'],
        ].map(([val, label]) => (
          <button key={val} aria-pressed={sel === val} onClick={() => change({ fork: val })}>
            {label}
          </button>
        ))}
      </div>
      <div className="fork-output" aria-live="polite" key={sel}>
        <CornerDownRight size={17} />
        <p>
          <b>{sel === 'unknown' ? '怎么验证' : '接下来'}</b>
          {content}
        </p>
      </div>
    </section>
  )
}
export function Slider({
  label,
  min = 0,
  max = 100,
  value,
  unit = '',
  step = 1,
  change,
}: {
  label: string
  min?: number
  max?: number
  value: number
  unit?: string
  step?: number
  change: (n: number) => void
}) {
  const id = useId()
  return (
    <div className="slider-control">
      <label htmlFor={id}>
        {label}{' '}
        <b>
          {nice(value, 2)}
          <small>{unit}</small>
        </b>
      </label>
      <input
        aria-label={label}
        type="range"
        id={id}
        value={value}
        min={min}
        max={max}
        step={step}
        style={{ '--progress': ((value - min) / (max - min)) * 100 + '%' } as React.CSSProperties}
        onChange={(e) => change(+e.target.value)}
      />
    </div>
  )
}
export function NumberField({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  change,
  unit,
}: {
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  change: (n: number) => void
  unit: string
}) {
  const [typed, setTyped] = useState('')
  const [editing, setEditing] = useState(false)
  const apply = (raw: string, blur = false) => {
    setTyped(raw)
    if (!raw) return
    const num = +raw
    if (!isFinite(num)) return
    if (!blur && (num < min || num > max)) return
    const safe = Number((Math.round(clamp(num, min, max) / step) * step).toFixed(3))
    change(clamp(safe, min, max))
  }
  return (
    <label className="number-field">
      {label}
      <span>
        <input
          type="number"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={editing ? typed : value}
          onFocus={(e) => {
            setTyped(String(value))
            setEditing(true)
            e.target.select()
          }}
          onChange={(e) => apply(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          onBlur={() => {
            apply(typed, true)
            setEditing(false)
          }}
        />
        {unit}
      </span>
    </label>
  )
}
export function Bar({
  name,
  p,
  alt = false,
  caption,
}: {
  name: string
  p: number
  alt?: boolean
  caption?: string
}) {
  return (
    <div className="bar-stat">
      <div>
        {name}
        <b>{caption || nice(p) + '%'}</b>
      </div>
      <div className="bar-track">
        <div className={alt ? 'other' : ''} style={{ width: clamp(p, 0, 100) + '%' }} />
      </div>
    </div>
  )
}
export function Answer({ children }: { children: React.ReactNode }) {
  return (
    <div className="lab-answer" aria-live="polite">
      {children}
    </div>
  )
}
function Cause({ v, change }: Props) {
  const a = Number(v.treated),
    b = Number(v.control),
    diff = a - b
  const known = Boolean(v.showControl)
  return (
    <>
      {v.metric && (
        <p className="lab-key">
          关注的结果　<b>{String(v.metric)}</b>
        </p>
      )}
      <div className="lab-columns">
        <NumberField
          label="实施组的结果比例"
          value={a}
          unit="%"
          step={0.1}
          change={(n) => change({ treated: n })}
        />
        <label className="number-field">
          对照数据
          <span>
            <select
              aria-label="对照数据"
              value={known ? 'yes' : 'no'}
              onChange={(e) => change({ showControl: e.target.value === 'yes' })}
            >
              <option value="yes">试设一个值</option>
              <option value="no">没有对照</option>
            </select>
          </span>
        </label>
      </div>
      <Bar name="做了这一步" p={a} />
      {known ? (
        <Slider label="假如没做这一步" value={b} step={0.1} unit="%" change={(n) => change({ control: n })} />
      ) : (
        <div className="unknown-bar">没有实施这一步时，结果未知</div>
      )}
      <Answer>
        {known ? (
          <>
            两组相差{' '}
            <strong>
              {diff > 0 ? '+' : ''}
              {nice(diff)} 个百分点
            </strong>
            。
            {Math.abs(diff) < 0.001
              ? '即使实施组的比例很高，两组的结果也可以一样。'
              : '拖动对照值，看看同一份结果能对应多少种差值。'}
          </>
        ) : (
          <>
            只有 <strong>{nice(a)}%</strong> 这个结果，算不出这一步的净影响。
          </>
        )}
      </Answer>
      <p className="lab-note">试设的对照只用来比较。要解释成因果效果，还需可靠的分组与一致的统计口径。</p>
    </>
  )
}
function Knowledge({ v, change }: Props) {
  const a = String(v.a),
    b = String(v.b),
    fact = String(v.fact)
  const A = !!v.aSaw,
    B = !!v.bSaw,
    ab = !!v.ab && B,
    ba = !!v.ba && A
  const pov = v.pov === 'a'
  const who = pov ? a : b,
    other = pov ? b : a,
    knows = pov ? A : B,
    seen = pov ? ab : ba
  return (
    <>
      <div className="actor-fields">
        {[
          ['a', '人物甲'],
          ['b', '人物乙'],
          ['fact', '消息'],
        ].map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              maxLength={k === 'fact' ? 16 : 7}
              aria-label={label}
              value={String(v[k])}
              onChange={(e) => change({ [k]: e.target.value })}
              onBlur={() => {
                if (!String(v[k]).trim()) change({ [k]: defaults.knowledge[k] })
              }}
            />
          </label>
        ))}
      </div>
      <div className="fact-diagram">
        <div className="fact-origin">{fact || '消息'}</div>
        <div className="people">
          <button aria-pressed={A} onClick={() => change({ aSaw: !A, ba: false })}>
            {A ? <Check /> : <X />}
            {a || '甲'}
            {A ? '已知情' : '未知情'}
          </button>
          <button aria-pressed={B} onClick={() => change({ bSaw: !B, ab: false })}>
            {B ? <Check /> : <X />}
            {b || '乙'}
            {B ? '已知情' : '未知情'}
          </button>
        </div>
        <div className="receipts">
          <button disabled={!B} aria-pressed={ab} onClick={() => change({ ab: !ab })}>
            <Eye />
            {a || '甲'}
            {ab ? '看过' : '没看过'}
            {b || '乙'}的回执
          </button>
          <button disabled={!A} aria-pressed={ba} onClick={() => change({ ba: !ba })}>
            <Eye />
            {b || '乙'}
            {ba ? '看过' : '没看过'}
            {a || '甲'}的回执
          </button>
        </div>
      </div>
      <div className="lab-line">
        <span>从谁的视角看？</span>
        <div className="choice-switch">
          <button aria-pressed={pov} onClick={() => change({ pov: 'a' })}>
            {a || '甲'}
          </button>
          <button aria-pressed={!pov} onClick={() => change({ pov: 'b' })}>
            {b || '乙'}
          </button>
        </div>
      </div>
      <Answer>
        <strong>{who}</strong>
        {knows ? '知道消息。' : '没收到原消息。'}
        {seen
          ? '看过可靠回执，可以确定' + other + '知情。'
          : '没有看到对方的回执，不能只凭旁观者的信息断言' + other + '知情。'}
      </Answer>
      <p className="lab-note">点选知情与回执状态。这里的回执仅证明对方知情，不包含具体消息，也不代表承诺。</p>
    </>
  )
}
function Tickets({ v, change }: Props) {
  const appearances = clamp(Number(v.days ?? 9), 1, 9)
  const unique = !!v.unique
  const portion = (appearances * 100) / (9 + appearances)
  const labels = 'ABCDEFGHI'
  return (
    <>
      <div className="lab-line ticket-note">
        <span>9 天 · 每天一张新快单，慢单 X 在第 1 天出现。</span>
        {v.kind !== 'tickets' && (
          <button className="lab-reset" onClick={() => change({ tickets: false })}>
            回到原参数
          </button>
        )}
      </div>
      <div className="ticket-grid" aria-label="九天的快照">
        {Array.from(labels, (c, i) => {
          const included = i < appearances
          return (
            <div key={c}>
              <small>
                {i + 1}
                <span> 日</span>
              </small>
              <div>{c}</div>
              <div className={!included ? 'blank' : unique && i ? 'repeat' : 'target'}>{included ? 'X' : '·'}</div>
            </div>
          )
        })}
      </div>
      <div className="choice-switch stretch">
        <button aria-pressed={!unique} onClick={() => change({ unique: false })}>
          每一行都算
        </button>
        <button aria-pressed={unique} onClick={() => change({ unique: true })}>
          同一编号只算一次
        </button>
      </div>
      <Slider
        label="慢单 X 连续出现"
        min={1}
        max={9}
        value={appearances}
        unit="天"
        change={(days) => change({ days })}
      />
      <Bar
        name={unique ? '按唯一编号' : '按快照行数'}
        p={unique ? 10 : portion}
        alt={!unique}
        caption={
          unique ? '1 / 10　·　10%' : appearances + ' / ' + (9 + appearances) + '　·　' + nice(portion, 2) + '%'
        }
      />
      <Answer>
        {appearances === 1 ? (
          '每个编号恰好出现了一次，两个比例相同。'
        ) : unique ? (
          <>
            把重复的 X 划掉，剩下 <strong>10 个编号</strong>。慢单仍然只有 1 张。
          </>
        ) : (
          <>
            同一张慢单贡献了 <strong>{appearances} 行</strong>。它在整叠快照里占 {nice(portion, 2)}
            %，在出现过的编号中占 10%。
          </>
        )}
      </Answer>
      <p className="lab-note">快照看不到未入镜的编号。下面可以再加一张完整清单复算。</p>
    </>
  )
}
function Sample({ v, change }: Props) {
  if (v.tickets || v.kind === 'tickets') return <Tickets v={v} change={change} />
  const share = Number(v.share),
    repeat = Number(v.repeat),
    other = Number(v.other)
  const trueShare = v.rowsMode ? (100 * share * other) / (share * other + (100 - share) * repeat) : share
  const { rows, portion } = exposure(trueShare, repeat, other)
  return (
    <>
      {v.subject && (
        <p className="lab-key">
          目标对象　<b>{String(v.subject)}</b>
        </p>
      )}
      <div className="choice-switch stretch">
        <button
          aria-pressed={!v.rowsMode}
          onClick={() => change({ share: clamp(Math.round(trueShare), 1, 99), rowsMode: false })}
        >
          已知对象占比
        </button>
        <button
          aria-pressed={!!v.rowsMode}
          onClick={() => change({ share: clamp(Math.round(portion), 1, 99), rowsMode: true })}
        >
          已知记录占比
        </button>
      </div>
      <Slider
        label={v.rowsMode ? '每 100 行记录中，目标对象出现' : '每 100 个对象中，目标对象有'}
        min={1}
        max={99}
        value={share}
        unit={v.rowsMode ? '行' : '个'}
        change={(n) => change({ share: n })}
      />
      <div className="lab-columns">
        <NumberField
          label="每个目标对象出现"
          value={repeat}
          min={1}
          max={500}
          unit="次"
          change={(n) => change({ repeat: n })}
        />
        <NumberField
          label="每个其他对象出现"
          value={other}
          min={1}
          max={500}
          unit="次"
          change={(n) => change({ other: n })}
        />
      </div>
      <Bar name="按对象数" p={trueShare} />
      <Bar name="按出现次数" p={portion} alt />
      <Answer>
        {v.rowsMode ? (
          <>
            把每类记录除以各自的出现次数，目标对象估计占 <strong>{nice(trueShare)}%</strong>。
          </>
        ) : (
          <>
            {nice(share * repeat)} 次 ÷ 总计 {nice(rows)} 次 = <strong>{nice(portion)}%</strong>。
          </>
        )}
        {repeat === other
          ? '出现频次一致时，两个比例相同。'
          : '两个比例相差 ' + nice(Math.abs(portion - trueShare)) + ' 个百分点。'}
      </Answer>
      <p className="lab-note">这里假设每个对象至少出现一次。要找从未入样的对象，还得查完整清单。</p>
      <div className="lab-line">
        <button className="lab-button" onClick={() => change({ tickets: true })}>
          用 9 天工单演示去重 <ArrowRight size={14} />
        </button>
      </div>
    </>
  )
}
function Vision({ v, change }: Props) {
  const a = String(v.bg1),
    b = String(v.bg2),
    op = Number(v.op)
  const colors = op === 0 ? [a, b] : op === 1 ? [b, a] : ['#9d9e95', '#9d9e95']
  return (
    <>
      <div className="vision-scene">
        {colors.map((bg, i) => (
          <div key={i} style={{ backgroundColor: bg }}>
            <span style={{ backgroundColor: String(v.dot) }} />
          </div>
        ))}
      </div>
      <div className="lab-line color-row">
        {[
          ['bg1', '背景 A'],
          ['dot', '两处前景'],
          ['bg2', '背景 B'],
        ].map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              type="color"
              aria-label={label}
              value={String(v[k])}
              onChange={(e) => change({ [k]: e.target.value })}
            />
            <small>{String(v[k])}</small>
          </label>
        ))}
      </div>
      <div className="choice-switch stretch">
        {['初始位置', '交换背景', '统一背景'].map((label, i) => (
          <button key={label} aria-pressed={op === i} onClick={() => change({ op: i })}>
            {label}
          </button>
        ))}
      </div>
      <Answer>
        两个圆点始终是 <strong>{String(v.dot).toUpperCase()}</strong>。
        {op === 2 ? '换回原背景，再看看你的判断会不会变。' : '哪一个显得更亮？对调底色后，再比较一次。'}
      </Answer>
      <p className="lab-note">这是屏幕上的视觉演示。主观亮度和实际能否识别状态仍需分别测试。</p>
    </>
  )
}
function Binding({ v, change }: Props) {
  const skill = v.kind === 'skill'
  const item = String(v.item) || (skill ? '编号' : '钥匙'),
    place = String(v.place) || (skill ? '对应操作' : '值班室'),
    n = Number(v.count),
    seed = Number(v.seed)
  const options = useMemo(() => {
    const places = (
      skill
        ? [
            '预约登记',
            '查询库存',
            '确认工时',
            '整理附件',
            '核对班次',
            '提交复核',
            '归档记录',
            '填写备注',
            '查阅手册',
            '打印副本',
          ]
        : ['露台', '阁楼', '站台', '阁间', '书店', '后院', '木匣', '病房', '船舱', '渡口']
    ).filter((p) => p !== place)
    const things = (
      skill
        ? ['A07', 'B26', 'C41', 'D18', 'G31', 'H35', 'J17', 'K29', 'L60', 'P12']
        : ['银针', '手帕', '车票', '手套', '戏单', '邮票', '金钗', '信封', '印章', '围巾']
    ).filter((p) => p !== item)
    const distractors = [0, 1, 2, 3, 4].map((i) => places[(i + seed) % places.length])
    const rest = distractors.map((p, i) => ({
      place: p,
      item: i < n - 1 ? item : things[(i + seed) % things.length],
    }))
    rest.splice((seed * 3 + 2) % 6, 0, { item, place })
    const t = (seed * 2 + 3) % 6
    return [...rest.slice(t), ...rest.slice(0, t)]
  }, [item, place, n, seed, skill])
  const wrong = options.findIndex((p) => p.item !== item)
  const decoy = seed % 2 === 0
  const target = decoy ? options[wrong].place : place
  const reveal = v.trial === 'reveal'
  const right = v.pick === (decoy ? 'no' : 'yes')
  if (v.trial === 'test')
    return (
      <div className="pair-test">
        <p>刚刚的六组里有这一对吗？</p>
        <h3>
          {target}　·　{item}
        </h3>
        <div className="choice-switch stretch">
          <button onClick={() => change({ trial: 'reveal', pick: 'yes' })}>有</button>
          <button onClick={() => change({ trial: 'reveal', pick: 'no' })}>没有</button>
        </div>
      </div>
    )
  return (
    <>
      <div className="actor-fields pair">
        {[
          ['item', skill ? '术语或编号' : '线索'],
          ['place', skill ? '需要配对的操作' : '需要记住的场景'],
        ].map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              value={String(v[k])}
              maxLength={10}
              onChange={(e) => change({ [k]: e.target.value, trial: 'read' })}
            />
          </label>
        ))}
      </div>
      <Slider
        label={skill ? '同一编号出现的配对数' : '同一线索出现的场景数'}
        min={1}
        max={5}
        value={n}
        change={(num) => change({ count: num, trial: 'read', pick: '' })}
      />
      <div className="pair-grid">
        {options.map((p, i) => (
          <div key={i} className={reveal && p.place === target ? 'selected' : ''}>
            {p.place}
            <span>{p.item}</span>
          </div>
        ))}
      </div>
      {reveal ? (
        <>
          <Answer>
            <strong>{right ? '答对了。' : '这次记混了。'}</strong>
            {target}配的是{options.find((o) => o.place === target)?.item}。
            {decoy ? '题目把两个见过的词重新配成了一对。' : '这条关系在原来的分组里。'}
          </Answer>
          <button className="lab-button" onClick={() => change({ seed: seed + 1, trial: 'read', pick: '' })}>
            <RefreshCw size={14} />
            换组再试
          </button>
        </>
      ) : (
        <div className="lab-line">
          <span className="lab-note">
            {skill ? '干扰项为虚构示例。看完六组再自测。' : '先看这六组配对，然后合上试试。'}
          </span>
          <button className="lab-button" onClick={() => change({ trial: 'test' })}>
            盖住自测 <ArrowRight size={14} />
          </button>
        </div>
      )}
      <p className="lab-note">这是体验用的单题，不计入每日阅读的作答和掌握记录。</p>
    </>
  )
}
function Network({ v, change }: Props) {
  const total = Number(v.total),
    p = Number(v.percent),
    fixed = Number(v.fixed),
    toll = Number(v.toll)
  const r = roads(total, p, fixed, toll)
  const delta = r.after - r.before
  const uid = 'arr' + useId().replace(/[^a-z0-9]/gi, '')
  return (
    <>
      <div className="network">
        <svg viewBox="0 0 344 160" role="img" aria-label="两条旧路和一条连接便道的通行时间">
          <defs>
            <marker
              id={uid}
              viewBox="0 0 6 6"
              markerWidth="5"
              markerHeight="5"
              refX="4"
              refY="3"
              orient="auto-start-reverse"
              markerUnits="userSpaceOnUse"
            >
              <path d="M0 0L6 3L0 6Z" fill="#3c6454" />
            </marker>
          </defs>
          <g stroke="#97a89d" strokeWidth="2.4" markerEnd={'url(#' + uid + ')'}>
            <path stroke="#326552" strokeWidth={3 + (3 * p) / 100} d="M40 74L155 27" />
            <path d="M189 27L304 74" />
            <path d="M40 86L155 133" />
            <path stroke="#326552" strokeWidth={3 + (3 * p) / 100} d="M189 133L304 86" />
            <path stroke="#c45230" strokeDasharray="5 4" strokeWidth={1.3 + p * 0.031} d="M172 39V121" />
          </g>
          {[
            [24, 80, '起'],
            [172, 20, '甲'],
            [172, 140, '乙'],
            [320, 80, '终'],
          ].map(([x, y, label]) => (
            <g key={label}>
              <circle cx={x} cy={y} r={15} fill="#fffef6" stroke="#517d69" strokeWidth="1.5" />
              <text x={x} y={Number(y) + 4.3}>
                {label}
              </text>
            </g>
          ))}
          <text x={84} y={40}>
            {nice(r.variable)}
          </text>
          <text x={260} y={40}>
            {fixed}
          </text>
          <text x={84} y={133}>
            {fixed}
          </text>
          <text x={260} y={133}>
            {nice(r.variable)}
          </text>
          <text x="211" y="85" fill="#b64222">
            便道 {toll}
          </text>
        </svg>
        <div className="network-summary">
          <p>
            开通前 <b>{nice(r.before)}</b>
          </p>
          <p>
            当前平均 <b>{nice(r.after)}</b>
          </p>
          <p>
            均衡时 <b>{nice(r.eqTime)}</b>
          </p>
          <small>单位为分钟</small>
        </div>
      </div>
      <div className="lab-columns three">
        <NumberField
          label="总车流"
          value={total}
          min={500}
          max={10000}
          step={100}
          unit="辆"
          change={(n) => change({ total: n })}
        />
        <NumberField
          label="固定路段"
          value={fixed}
          min={15}
          max={80}
          unit="分"
          change={(n) => change({ fixed: n })}
        />
        <NumberField
          label="便道耗时"
          value={toll}
          min={0}
          max={50}
          unit="分"
          change={(n) => change({ toll: n })}
        />
      </div>
      <Slider label="改走便道的比例" value={p} unit="%" step={0.1} change={(n) => change({ percent: n })} />
      <div className="lab-line">
        <span>
          旧路 {nice(r.oldRoute)} 分 · 新路线 {nice(r.shortcut)} 分
        </span>
        <button className="lab-button" onClick={() => change({ percent: r.equilibrium })}>
          推到均衡 <ArrowRight size={14} />
        </button>
      </div>
      <Answer>
        当前分配比开通前
        <strong>
          {Math.abs(delta) < 0.0001
            ? '耗时相同'
            : (delta > 0 ? '慢 ' : '快 ') + nice(Math.abs(delta), 2) + ' 分钟'}
        </strong>
        。所有人自由选路时，约 {nice(r.equilibrium)}% 的车会走便道。
      </Answer>
      <p className="lab-note">
        教学路网。车辆视为连续流量，未改道的车辆平分旧路。绿色路段耗时为该段车流量 ÷
        100。未使用路线标的是少量车辆切换时的估计时间。
      </p>
    </>
  )
}
function Readers({ v, change }: Props) {
  const all = Number(v.all),
    kept = Number(v.kept),
    yes = Number(v.positive),
    known = Number(v.known),
    missing = Number(v.missing)
  const fraction = ((yes + ((all - known) * missing) / 100) * 100) / all
  return (
    <>
      <Bar name="最初的读者" p={100} caption={nice(all) + ' 人'} />
      <Bar name="读到这一步" p={(100 * kept) / all} caption={nice(kept) + ' 人'} />
      <Bar name="明确给了正面评价" p={(100 * yes) / all} caption={nice(yes) + ' 人'} alt />
      <p className="lab-note">
        {v.full
          ? '将读到这里且全部作答的人视为已知样本。'
          : '只把明确给出正面评价的人算作态度已知。读到这里也可能没作答。'}
      </p>
      {known < all && (
        <Slider
          label={'假如态度未知的 ' + nice(all - known) + ' 人中，喜欢开头的占'}
          value={missing}
          unit="%"
          change={(n) => change({ missing: n })}
        />
      )}
      <Answer>
        按这个假设，首批读者中有 <strong>{nice(fraction, 2)}%</strong> 喜欢开头。
        {known < all && (
          <>
            现有描述允许的范围是{' '}
            <strong>
              {nice(+v.lo, 2)}% 到 {nice(+v.hi, 2)}%
            </strong>
            。
          </>
        )}
      </Answer>
      <p className="lab-note">假定读者不重复、回答真实，各组来自同一批读者。滑块表达假设，不能代替补访。</p>
    </>
  )
}
function Selection({ v, change }: Props) {
  if (v.kind === 'readers') return <Readers v={v} change={change} />
  const known = Number(v.known),
    approval = Number(v.approval),
    missing = Number(v.missing)
  const r = selection(known, approval, missing)
  const label =
    v.opinion === '满意'
      ? '满意度'
      : v.opinion === '喜欢'
        ? '喜欢的比例'
        : v.opinion === '认可'
          ? '认可率'
          : '支持率'
  return (
    <>
      {v.group && (
        <p className="lab-key">
          缺席的群体　<b>{String(v.group)}</b>
        </p>
      )}
      <div className="lab-columns">
        <NumberField
          label="最初人群中的回应率"
          value={known}
          min={0.1}
          max={100}
          unit="%"
          step={0.1}
          change={(n) => change({ known: n })}
        />
        <NumberField
          label={'回应者中的' + label}
          value={approval}
          step={0.1}
          unit="%"
          change={(n) => change({ approval: n })}
        />
      </div>
      <div className="bound-chart">
        <div className="bound-text">
          <span>总体{label}</span>
          <b>{nice(r.total, 2)}%</b>
        </div>
        <div className="bound-track">
          <i style={{ left: r.lo + '%', width: r.hi - r.lo + '%' }} />
          <em style={{ left: r.total + '%' }} />
        </div>
        <div className="bound-caption">
          <span>0%</span>
          <span>100%</span>
        </div>
      </div>
      {known < 100 && (
        <Slider
          label={'假如未回应者的' + label + '是'}
          value={missing}
          unit="%"
          change={(n) => change({ missing: n })}
        />
      )}
      <Answer>
        {known === 100 ? (
          <>
            人人都回应了，总体{label}为 <strong>{nice(approval, 2)}%</strong>。
          </>
        ) : (
          <>
            光看这批回应，总体{label}可能在{' '}
            <strong>
              {nice(r.lo, 2)}% 到 {nice(r.hi, 2)}%
            </strong>{' '}
            之间。缺席的人占 {nice(100 - known)}%。
          </>
        )}
      </Answer>
      <p className="lab-note">假设每人只计一次，回应内容准确。阴影为未回应者全部反对到全部支持时的范围。</p>
    </>
  )
}
function Cost({ v, change }: Props) {
  const hours = Number(v.hours),
    before = Number(v.before),
    after = Number(v.after),
    weekly = Number(v.weekly)
  const r = cost(hours, before, after, weekly)
  return (
    <>
      <div className="lab-columns">
        <NumberField
          label="前期投入"
          value={hours}
          min={0.1}
          max={10000}
          step={0.1}
          unit="小时"
          change={(n) => change({ hours: n })}
        />
        <NumberField
          label="每周使用"
          value={weekly}
          min={1}
          max={10000}
          unit="次"
          change={(n) => change({ weekly: n })}
        />
        <NumberField
          label={v.net ? '每次净节省' : '原来每次'}
          value={before}
          min={v.net ? -9999 : 0.1}
          max={9999}
          step={0.1}
          unit="分钟"
          change={(n) => change({ before: n })}
        />
        <NumberField
          label={v.net ? '另计的新增耗时' : '现在每次，含复核'}
          value={after}
          min={0}
          max={9999}
          step={0.1}
          unit="分钟"
          change={(n) => change({ after: n })}
        />
      </div>
      {r.saving > 0 && (
        <Bar
          name="四周可收回的投入"
          p={(100 * r.saving * weekly * 4) / (hours * 60)}
          caption={nice((r.saving * weekly * 4) / 60, 2) + ' / ' + nice(hours) + ' 小时'}
        />
      )}
      <Answer>
        {r.saving <= 0 ? (
          '单次没有净节省。即使用得更多，也无法靠省下的时间抵消前期投入。'
        ) : (
          <>
            每次省 {nice(r.saving)} 分钟，至少要 <strong>{nice(r.times)} 次</strong> 才回本。按当前频率，会在第{' '}
            <strong>{nice(r.weeks)} 周</strong> 抵消投入。
          </>
        )}
      </Answer>
      <p className="lab-note">假设每次净节省不变。可把日常维护时间均摊到每次复核时间里。</p>
    </>
  )
}
const views = {
  cause: Cause,
  knowledge: Knowledge,
  sample: Sample,
  vision: Vision,
  binding: Binding,
  network: Network,
  selection: Selection,
  cost: Cost,
}
export function Lab({ lens, v, change, reset }: { lens: LensId; reset: () => void } & Props) {
  if (v.kind === 'trial') return <ReaderTrial v={v} change={change} />
  if (lens === 'general') return null
  const Component =
    v.kind === 'before'
      ? BeforeAfter
      : v.kind === 'story'
        ? Perspective
        : v.kind === 'capacity'
          ? Capacity
          : views[lens]
  const title =
    v.kind === 'readers'
      ? '走到这里的人，能代表最初的读者吗'
      : v.kind === 'tickets' || v.tickets
        ? '让同一张工单只投一票'
        : v.kind === 'before'
          ? '分开看前后差和同期差'
          : v.kind === 'story'
            ? '把镜头交给当事人'
            : v.kind === 'capacity'
              ? '一起到达，最后一个要等多久'
              : lenses[lens].lab
  return (
    <div className="lab">
      <div className="lab-heading">
        <h3>{title}</h3>
        <button className="lab-reset" onClick={reset}>
          <RotateCcw size={14} />
          重置
        </button>
      </div>
      <p className="lab-sub">
        {v.tickets
          ? '下方使用模拟工单，切回后保留原参数。'
          : v.source === 'inferred'
            ? '已从原文试填部分参数，其余为假设。请核对后再试。'
            : v.source === 'example'
              ? '示例情景，调整条件看看结果如何变化。'
              : '这里用假设值演示。你可以按实际情况调整。'}
      </p>
      <Component v={v} change={change} />
    </div>
  )
}
