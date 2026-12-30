import { Check, ArrowRight } from 'lucide-react'
import { nice, compareReaders } from '../shared/labMath'
import { schedule } from '../shared/extract'
import { NumberField, Answer, Slider, Bar, type Props } from './Labs'

export function BeforeAfter({ v, change }: Props) {
  const prior = Number(v.previous),
    actual = Number(v.treated),
    control = Number(v.control),
    unit = String(v.unit)
  const diff = actual - control,
    trend = actual - prior
  const pct = unit === '%',
    high = pct ? 100 : 10000000
  const range = pct ? 100 : Math.max(Number(v.upper), actual, prior, control)
  const step = pct || actual % 1 || prior % 1 ? 0.1 : 1
  const delta = (num: number) =>
    num > 0
      ? '多 ' + nice(num, 3) + (pct ? ' 个百分点' : unit)
      : num < 0
        ? '少 ' + nice(Math.abs(num), 3) + (pct ? ' 个百分点' : unit)
        : '没有变化'
  return (
    <>
      {v.metric && (
        <p className="lab-key">
          关注的结果　<b>{String(v.metric)}</b>
        </p>
      )}
      <div className="lab-columns">
        <NumberField
          label="调整之前"
          value={prior}
          max={high}
          step={step}
          unit={unit}
          change={(n) => change({ previous: n })}
        />
        <NumberField
          label="调整之后"
          value={actual}
          max={high}
          step={step}
          unit={unit}
          change={(n) => change({ treated: n })}
        />
      </div>
      <Bar name="当前记录" p={(100 * actual) / range} caption={nice(actual, 3) + unit} />
      <Slider
        label="试设同期没做调整时的结果"
        max={range}
        value={control}
        step={step}
        unit={unit}
        change={(n) => change({ control: n })}
      />
      <div className="choice-switch stretch">
        <button onClick={() => change({ control: prior })} aria-pressed={prior === control}>
          假如一直没变
        </button>
        <button onClick={() => change({ control: actual })} aria-pressed={actual === control}>
          假如本来也一样
        </button>
      </div>
      <Answer>
        和过去比，<strong>{delta(trend)}</strong>。和假设的同期结果比，<strong>{delta(diff)}</strong>。
      </Answer>
      <p className="lab-note">橙色是你假设的对照值，并非实际观测。两种差值可能相反。</p>
    </>
  )
}
export function Perspective({ v, change }: Props) {
  const actor = String(v.actor || '当事人')
  const words = String(v.object || '线索')
  const where = String(v.where || '现场')
  const firsthand = !!v.observed || !!v.told
  return (
    <>
      <div className="actor-fields">
        {[
          ['actor', '跟随谁'],
          ['object', '关键线索'],
          ['where', '地点'],
        ].map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              type="text"
              aria-label={label}
              value={String(v[key])}
              maxLength={16}
              onChange={(e) => change({ [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="story-line">
        {[
          ['reader', '镜头外', '读者知道' + words + '在' + where],
          ['observed', '行动前', actor + '亲眼看过这条线索'],
          ['told', '行动前', '有人向' + actor + '透露过位置'],
          ['found', '行动时', actor + '出于其他原因偶然发现'],
        ].map(([key, when, label]) => (
          <button key={key} aria-pressed={!!v[key]} onClick={() => change({ [key]: !v[key] })}>
            <span>{when}</span>
            <b>{label}</b>
            <span>{v[key] ? <Check size={14} /> : '＋'}</span>
          </button>
        ))}
      </div>
      <Answer>
        <strong>
          {firsthand ? '可以有目的地去找。' : v.found ? '可以偶遇，但别提前笃定。' : '还缺一条知情路径。'}
        </strong>
        {firsthand
          ? actor + '有了找向' + where + '的依据。检查这条线索是否足够具体。'
          : v.found
            ? '先给一个进入现场的理由，再让' + actor + '认出' + words + '。'
            : (v.reader ? '读者的镜头不能借给' + actor + '。' : '还没交代位置。') +
              '试着补一条行动前的证据，或把主动寻找改成意外撞见。'}
      </Answer>
      <p className="lab-note">点击切换条件。这里改动的是假设情节，原稿保持不变。</p>
    </>
  )
}
export function Capacity({ v, change }: Props) {
  const tasks = Number(v.tasks),
    slots = Number(v.slots),
    seconds = Number(v.seconds),
    target = Number(v.target)
  const result = schedule(slots, tasks, seconds, target)
  return (
    <>
      {v.resource && (
        <p className="lab-key">
          共享资源　<b>{String(v.resource)}</b>
        </p>
      )}
      <div className="lab-columns">
        <NumberField
          label={'同时到达的任务' + (v.hasTasks ? '' : '（假设）')}
          value={tasks}
          min={1}
          max={1e7}
          unit="个"
          change={(n) => change({ tasks: n })}
        />
        <NumberField
          label={'并行处理能力' + (v.hasSlots ? '' : '（假设）')}
          value={slots}
          min={1}
          max={1e6}
          unit="个"
          change={(n) => change({ slots: n })}
        />
        <NumberField
          label={'每个任务用时' + (v.hasDuration ? '' : '（假设）')}
          value={seconds}
          min={0.001}
          max={7200}
          step={0.001}
          unit="秒"
          change={(n) => change({ seconds: n })}
        />
        <NumberField
          label={'要求在多久内完成' + (v.hasTarget ? '' : '（假设）')}
          value={target}
          min={0.001}
          max={7200}
          step={0.001}
          unit="秒"
          change={(n) => change({ target: n })}
        />
      </div>
      <Bar
        name="按时完成的任务"
        p={(100 * result.within) / tasks}
        caption={nice(result.within) + ' / ' + nice(tasks)}
      />
      <Answer>
        需要 <strong>{nice(result.waves)} 批</strong>，最后一批要到 <strong>{nice(result.last, 3)} 秒</strong>{' '}
        才能完成。
        {isFinite(result.minimum)
          ? '要让每个任务都准时，至少需要 ' + nice(result.minimum) + ' 个并行处理位置。'
          : '单个任务已经超时，单靠增加并行数也无法达标。'}
      </Answer>
      <div className="lab-line">
        <p className="lab-note">假设同时到达、耗时相同，无额外开销。用于估算边界。</p>
        {isFinite(result.minimum) && result.minimum <= 1e6 && (
          <button className="lab-button" onClick={() => change({ slots: result.minimum })}>
            试试临界值 <ArrowRight size={14} />
          </button>
        )}
      </div>
    </>
  )
}
export function ReaderTrial({ v, change }: Props) {
  const r = compareReaders(+v.aGo, +v.aStop, +v.bGo, +v.bStop)
  const col = (key: 'a' | 'b', label: string, p: number | null, total: number) => {
    const go = key + 'Go',
      stop = key + 'Stop'
    const increment = (field: string) => change({ [field]: Number(v[field]) + 1, [key + 'Last']: field })
    const undoKey = v[key + 'Last'] === go ? go : v[key + 'Last'] === stop ? stop : ''
    return (
      <section className="trial-col" aria-label={label}>
        <div className="trial-caption">
          <strong>{label}</strong>
          {undoKey && +v[undoKey] > 0 && (
            <button
              className="lab-reset"
              onClick={() => change({ [undoKey]: +v[undoKey] - 1, [key + 'Last']: '' })}
            >
              撤回一次
            </button>
          )}
        </div>
        <Bar name="续读比例" p={p || 0} caption={p === null ? '待试读' : nice(p, 2) + '%'} alt={key === 'b'} />
        <p className="lab-note">
          翻页 {nice(+v[go])} 人　停下 {nice(+v[stop])} 人　共 {nice(total)} 人
        </p>
        <div className="trial-click">
          <button className="lab-button" onClick={() => increment(go)}>
            ＋ 翻页
          </button>
          <button className="lab-button" onClick={() => increment(stop)}>
            ＋ 停下
          </button>
        </div>
      </section>
    )
  }
  return (
    <div className="lab">
      <div className="lab-heading">
        <h3>原版与改版，谁让人接着读</h3>
        {r.aTotal + r.bTotal > 0 && (
          <button className="lab-reset" onClick={() => change({ confirmReset: !v.confirmReset })}>
            {v.confirmReset ? '取消' : '清空计数'}
          </button>
        )}
      </div>
      <p className="lab-sub">让每位读者随机试读一版。在同一处停下，每人只记一次，看谁主动翻页。</p>
      {v.idea && (
        <p className="trial-top">
          这次只改一件事　<b>{v.idea}</b>
        </p>
      )}
      {v.confirmReset && (
        <div className="lab-line">
          <span>清空这两组人数？</span>
          <button
            className="lab-button"
            onClick={() =>
              change({ aGo: 0, aStop: 0, bGo: 0, bStop: 0, aLast: '', bLast: '', confirmReset: false })
            }
          >
            确认清空
          </button>
        </div>
      )}
      <div className="trial-grid">
        {col('a', '原版', r.a, r.aTotal)}
        {col('b', '改版', r.b, r.bTotal)}
      </div>
      <Answer>
        <strong>{r.description}</strong> 这里只描述这一轮，小样本的结果可能有很大波动。
      </Answer>
      <p className="lab-note">只记人数。计数随本次推演保存和导出。若为试操作，记得清空。</p>
    </div>
  )
}
