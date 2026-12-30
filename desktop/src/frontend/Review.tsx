import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Copy,
  Download,
  Trash2,
  RotateCcw,
  Pin,
  PenLine,
  ArrowRight,
  Save,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ScanText,
  TextQuote,
  FlaskConical,
  Bookmark,
  Maximize2,
  FileText,
  TriangleAlert,
  CircleHelp,
  CircleStop,
  PinOff,
  Link2,
} from 'lucide-react'
import {
  type Entry,
  type LabValues,
  type LensId,
  type Match,
  type Status,
  localDate,
  judgments,
  statuses,
  short,
} from '../shared/types'
import { type Draft, type Run, asDraft } from './state'
import { lenses, lensList } from '../shared/lenses'
import { prepareLab } from '../shared/lab'
import { FocusPicker } from './Home'
import { dateStr, Modal, MatchRow, message } from './widgets'
import { ExportDialog } from './Settings'
import { Lab, Fork } from './Labs'
import { Audit } from './Audit'

function Highlight({ text, focus, full = false }: { text: string; focus: string; full?: boolean }) {
  const idx = text.indexOf(focus)
  if (idx < 0) return <>{text}</>
  const end = idx + focus.length
  return (
    <>
      {!full && idx > 90 ? '…' : ''}
      {text.slice(full ? 0 : Math.max(0, idx - 90), idx)}
      <mark>{focus}</mark>
      {text.slice(end, full ? text.length : end + 92)}
      {!full && text.length > end + 92 ? '…' : ''}
    </>
  )
}
function Source({
  draft,
  refs,
  open,
  change,
  mayEdit = true,
}: {
  draft: Draft
  refs: Match[]
  open: (m: Match) => void
  change?: () => void
  mayEdit?: boolean
}) {
  const [full, setFull] = useState(false)
  return (
    <aside className="source-aside">
      <div className="source-block">
        <div className="aside-heading">
          <h2>
            <TextQuote size={16} />
            原文
          </h2>
          <button
            className="icon-btn"
            title="查看完整原文"
            aria-label="查看完整原文"
            onClick={() => setFull(true)}
          >
            <Maximize2 size={14} />
          </button>
        </div>
        {draft.file && (
          <div className="src-file">
            <FileText size={13} />
            {short(draft.file, 29)}
          </div>
        )}
        <div className="src-text">
          <Highlight text={draft.text} focus={draft.focus} />
        </div>
        {change && mayEdit && (
          <button className="text-btn" onClick={change}>
            <ScanText size={15} />
            重选句子
          </button>
        )}
        {(draft.initial || draft.thought) && (
          <div className="initial-note">
            <span>我的初判</span>
            {draft.initial && <b>{judgments[draft.initial]}</b>}
            <p>{draft.thought}</p>
          </div>
        )}
      </div>
      {!!refs.length && (
        <div className="source-refs">
          <div className="aside-heading">
            <h2>
              <Link2 size={16} />
              想到你读过的
            </h2>
          </div>
          {refs.map((m) => (
            <MatchRow key={m.id} item={m} open={open} />
          ))}
          <div className="help">只作类比，不能代替这次的证据。</div>
        </div>
      )}
      {full && (
        <Modal title={draft.file || '完整原文'} wide="725px" close={() => setFull(false)}>
          <div className="reading-body">
            <Highlight text={draft.text} focus={draft.focus} full />
          </div>
          <footer className="modal-actions">
            <button className="secondary" onClick={() => setFull(false)}>
              关闭
            </button>
            {change && mayEdit && (
              <button
                className="primary"
                onClick={() => {
                  setFull(false)
                  change()
                }}
              >
                重选句子
              </button>
            )}
          </footer>
        </Modal>
      )}
    </aside>
  )
}
function Alt({ text, label = '另一种可能' }: { text: string; label?: string }) {
  return (
    <div className="alternative">
      <span className="red-label">
        <span className="garnish" />
        {label}
      </span>
      <p>{text}</p>
    </div>
  )
}
function Running({
  run,
  cancel,
  submit,
  open,
  back,
  change,
}: {
  run: Run
  change: (v: LabValues, reset?: boolean) => void
  cancel: () => void
  submit: (d: Draft, guide?: boolean) => void
  open: (m: Match) => void
  back: () => void
}) {
  const update = run.update
  const lens = update.lens || run.draft.lens || 'general'
  const parts = update.fields || {}
  const lookup = update.lookup
  const values = { ...prepareLab(lens, run.draft.text, run.sample, {}, run.draft.focus), ...run.values }
  const live = !!lookup && (lens !== 'general' || values.kind === 'trial')
  const [now, setNow] = useState(Date.now())
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (run.error) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [run.error])
  const elapsed = Math.floor((now - run.started) / 1000)
  const stage = {
    search: '查找关联资料',
    loading: '正在加载本机模型',
    generating: '正在检查判断',
    writing: '正在整理修订稿',
  }[update.stage]
  return (
    <main className="page review-page">
      <header className="review-actions">
        <button className="text-btn" onClick={cancel}>
          <ArrowLeft size={17} />
          返回修改
        </button>
        {!run.error && (
          <div className="right-actions">
            <button
              className="text-btn"
              onClick={() => submit({ ...run.draft, lens: update.lens || run.draft.lens }, true)}
              title="停止生成，保留已调整的参数，立即打开引导"
            >
              切到引导模式
            </button>
            <button className="secondary small" onClick={cancel}>
              <CircleStop size={15} />
              停止推演
            </button>
          </div>
        )}
      </header>
      <div className="review-columns">
        <Source draft={run.draft} refs={lookup?.quotes || []} open={open} mayEdit={false} />
        {run.error ? (
          <section className="review-body error-pane">
            <TriangleAlert size={29} />
            <h2>这次没能完成</h2>
            <p>{run.error}</p>
            <div>
              <button className="primary" onClick={() => submit(run.draft)}>
                <RotateCcw size={16} />
                重试
              </button>
              <button className="secondary" onClick={() => submit(run.draft, true)}>
                先用引导模式
              </button>
              <button className="ghost" onClick={back}>
                返回修改
              </button>
            </div>
            <p className="help">引导模式提供所选角度的通用问题和实验，不会冒充本机模型生成的内容。</p>
          </section>
        ) : (
          <article className="review-body streaming">
            <div className="running-meta">
              <span className="running-signal">
                <i />
                <i />
                <i />
              </span>
              <b>{stage}</b>
              <span>{Math.max(0, elapsed)} s</span>
            </div>
            {lookup && (
              <div className="live-method">
                <span>
                  {values.kind === 'trial'
                    ? '对照试读'
                    : values.kind === 'capacity'
                      ? '全量负载'
                      : values.kind === 'story'
                        ? '角色知情边界'
                        : lenses[lens].name}
                </span>
                {values.kind === 'trial'
                  ? '把续读意愿落实到同一处的翻页行为。'
                  : values.kind === 'capacity'
                    ? '分别看单次耗时和高峰时的排队。'
                    : values.kind === 'story'
                      ? '只留下角色亲自见过或听过的证据。'
                      : lenses[lens].method}
              </div>
            )}
            {live && (
              <div className="running-lab">
                <p className="help">可以先试一试。调整的参数会保留到推演完成。</p>
                <Lab lens={lens} v={values} change={change} reset={() => change({}, true)} />
              </div>
            )}
            {parts.question ? (
              <h1>{parts.question}</h1>
            ) : (
              !live && (
                <div className="thinking">
                  <h2>你会先核实哪一点？</h2>
                  <p>本机模型正在读这段文字。你可以先自己判断，或展开一条提示。</p>
                </div>
              )
            )}
            {parts.alternative && (
              <Alt text={parts.alternative} label={lens === 'cost' ? '把时间算清楚' : '另一种可能'} />
            )}
            {parts.check && (
              <div className="live-result">
                <h3>怎么验证</h3>
                <p>{parts.check}</p>
              </div>
            )}
            {parts.rewrite && (
              <div className="live-result">
                <h3>正在拟稿</h3>
                <p>{parts.rewrite}</p>
              </div>
            )}
            {!live && !parts.alternative && (
              <>
                <button className="text-btn accent" onClick={() => setShow(!show)}>
                  <CircleHelp size={15} />
                  {show ? '收起提示' : '给我一条提示'}
                </button>
                {show && <div className="running-hint">{lenses[lens].guide.question}</div>}
              </>
            )}
            <div className="progress-rule">
              <i />
            </div>
            <p className="help">
              {elapsed > 42
                ? '这段文字读得久了一点，可以继续等，或停止后缩小选段。'
                : '全程在本机处理。第一次载入模型会稍慢。'}
            </p>
          </article>
        )}
      </div>
    </main>
  )
}
function Revisit({
  entry,
  update,
  saved,
  save,
}: {
  entry: Entry
  update: (p: Partial<Entry>) => void
  saved: boolean
  save: () => void
}) {
  const [visible, show] = useState(!!(entry.status !== 'open' || entry.evidence || entry.revisit))
  const schedule = (days: number) => {
    const date = new Date()
    date.setDate(date.getDate() + days)
    update({ revisit: localDate(date) })
  }
  return (
    <section id="evidence" className={'revisit ' + (visible ? 'expanded' : '')}>
      <button className="review-toggle" onClick={() => show(!visible)} aria-expanded={visible}>
        <span>
          <CalendarClock size={19} />
          <b>{entry.status === 'open' ? '等有了结果，再回来验证' : '我的复盘'}</b>
        </span>
        {entry.revisit && <span className="due-date">{entry.revisit}</span>}
        {visible ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {visible && (
        <div className="revisit-content">
          {(entry.initial || entry.thought) && (
            <div className="then-note">
              <b>当时的我</b>
              {entry.initial && judgments[entry.initial]}　{entry.thought}
            </div>
          )}
          <div className="resolved-tabs">
            {Object.entries(statuses).map(([k, v]) => (
              <button
                key={k}
                aria-pressed={entry.status === k}
                onClick={() =>
                  update({ status: k as Status, ...(k === 'changed' || k === 'confirmed' ? { revisit: '' } : {}) })
                }
              >
                {v}
              </button>
            ))}
          </div>
          <textarea
            className="field evidence"
            rows={3}
            value={entry.evidence}
            aria-label="复盘记录"
            placeholder="后来发生了什么？哪条证据改变或支持了你的判断？"
            maxLength={6000}
            onChange={(e) => update({ evidence: e.target.value })}
          />
          {['open', 'unclear'].includes(entry.status) && (
            <>
              <div className="schedule-line">
                <span>约个回看日期</span>
                <input
                  type="date"
                  aria-label="回看日期"
                  min={localDate()}
                  max="2099-12-31"
                  value={entry.revisit}
                  onChange={(e) => update({ revisit: e.target.value })}
                />
                <button className="text-btn" onClick={() => schedule(1)}>
                  明天
                </button>
                <button className="text-btn" onClick={() => schedule(7)}>
                  一周后
                </button>
                {entry.revisit && (
                  <button className="text-btn" onClick={() => update({ revisit: '' })}>
                    清除
                  </button>
                )}
              </div>
              <p className="help">到期后会在你打开旁证时显示。</p>
            </>
          )}
          <div className="revisit-footer">
            {!saved ? (
              <button className="secondary small" onClick={save}>
                <Save size={15} />
                保存这次推演
              </button>
            ) : (
              <span className="help">
                <Check size={14} /> 修改会同步到本机记录
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
function Finished({
  entry,
  update,
  open,
  back,
  edit,
  remove,
  saved,
  save,
  rerun,
  toast,
  engine,
  historyOrigin,
}: {
  entry: Entry
  update: (p: Partial<Entry>) => void
  open: (m: Match) => void
  back: () => void
  edit: () => void
  remove: () => void
  saved: boolean
  save: () => void
  rerun: (d: Draft, guide?: boolean) => void
  toast: (s: string) => void
  engine: boolean
  historyOrigin: boolean
}) {
  const [dialog, setDialog] = useState<'' | 'focus' | 'lens' | 'delete' | 'export'>('')
  const [newLens, setLens] = useState<LensId>(entry.analysis.lens)
  const [copied, setCopied] = useState(false)
  const { analysis } = entry
  const { parts, lens, mode } = analysis
  const calculated =
    entry.lab.kind === 'before' ||
    entry.lab.kind === 'readers' ||
    (lens === 'selection' && !!entry.lab.respondents) ||
    (lens === 'cost' && entry.lab.source === 'inferred')
  const desc =
    (mode === 'example' ? '内置示例' : mode === 'guide' ? '引导模式' : '本机 AI') +
    (calculated ? ' · 程序复算' : '')
  const change = (v: LabValues) => update({ lab: { ...entry.lab, ...v } })
  const close = () => setDialog('')
  const resetLab = () =>
    update({
      lab: {
        ...prepareLab(lens, entry.text, entry.sample, analysis.bindings, entry.focus),
        fork: String(entry.lab.fork || 'unknown'),
        audit: String(entry.lab.audit || ''),
      },
    })
  const copy = async () => {
    try {
      await window.pz.copy(entry.revision)
      setCopied(true)
      toast('修订稿已复制')
      setTimeout(() => setCopied(false), 1800)
    } catch (e) {
      toast(message(e))
    }
  }
  const go = (id: string) => {
    const el = document.getElementById(id)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const startLens = () => {
    const next = { ...asDraft(entry), lens: newLens }
    close()
    rerun(next, !engine)
  }
  return (
    <main className="page review-page">
      <header className="review-actions">
        <button className="text-btn" onClick={back}>
          <ArrowLeft size={17} />
          {historyOrigin ? '返回记录' : '返回推演台'}
        </button>
        <div className="right-actions">
          {saved ? (
            <>
              <span className="save-state">
                <Check size={14} />
                已保存在本机
              </span>
              <button
                className={'icon-btn ' + (entry.pinned ? 'active' : '')}
                aria-label={entry.pinned ? '取消置顶' : '置顶'}
                title={entry.pinned ? '取消置顶' : '置顶'}
                onClick={() => update({ pinned: !entry.pinned })}
              >
                {entry.pinned ? <PinOff size={16} /> : <Pin size={16} />}
              </button>
              <button
                className="icon-btn"
                aria-label="删除记录"
                title="删除记录"
                onClick={() => setDialog('delete')}
              >
                <Trash2 size={16} />
              </button>
            </>
          ) : (
            <button className="text-btn accent" onClick={save}>
              <Bookmark size={16} />
              保存记录
            </button>
          )}
          <span className="vline" />
          <button className="text-btn" onClick={edit}>
            <PenLine size={15} />
            修改原文
          </button>
          <button className="secondary small" onClick={() => setDialog('export')}>
            <Download size={15} />
            导出
          </button>
        </div>
      </header>
      <div className="review-columns">
        <div className="left-review">
          <Source draft={asDraft(entry)} refs={analysis.matches} open={open} change={() => setDialog('focus')} />
          <div className="jump-links">
            <button className="text-btn" onClick={() => go('lab')}>
              <FlaskConical size={15} />
              动手试一试
            </button>
            <button className="text-btn" onClick={() => go('revision')}>
              <PenLine size={15} />
              查看修订稿
            </button>
            <button className="text-btn" onClick={() => go('evidence')}>
              <CalendarClock size={15} />
              记录与回看
            </button>
          </div>
        </div>
        <article className="review-body">
          <div className="review-kicker">
            <span className="concept">
              <span className="garnish" />
              {entry.lab.kind === 'trial'
                ? '对照试读'
                : entry.lab.kind === 'capacity'
                  ? '全量负载'
                  : entry.lab.kind === 'story'
                    ? '角色知情边界'
                    : lenses[lens].name}
            </span>
            <span className="meta-text">
              {desc}　·　{dateStr(entry.created)}
            </span>
            <button className="text-btn" onClick={() => setDialog('lens')}>
              <RefreshCw size={14} />
              {mode === 'example' && engine ? '换角度或用 AI 重读' : '换角度推演'}
            </button>
          </div>
          <h1>{parts.question}</h1>
          <Alt text={parts.alternative} label={lens === 'cost' ? '把时间算清楚' : '另一种可能'} />
          <div className="section-line" id="lab">
            <FlaskConical size={18} />
            <h2>换个条件试试</h2>
          </div>
          <Lab lens={lens} v={entry.lab} change={change} reset={resetLab} />
          {lens === 'sample' && <Audit value={entry.lab.audit} retain={(s) => change({ audit: s })} />}
          <Fork parts={parts} v={entry.lab} change={change} />
          {entry.lab.fork && entry.lab.fork !== 'unknown' && (
            <div className="test-tip">
              <b>怎么验证</b>
              <p>{parts.check}</p>
            </div>
          )}
          <section className="revision" id="revision">
            <div className="section-line">
              <PenLine size={18} />
              <h2>{mode === 'guide' ? '改写思路' : '修订稿'}</h2>
              <div>
                {entry.revision !== parts.rewrite && (
                  <button className="text-btn" onClick={() => update({ revision: parts.rewrite })}>
                    <RotateCcw size={14} />
                    还原
                  </button>
                )}
                <button className="secondary small" disabled={!entry.revision.trim()} onClick={copy}>
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {copied ? '已复制' : '复制修订稿'}
                </button>
              </div>
            </div>
            <textarea
              aria-label="修订稿"
              className="field revision-input"
              value={entry.revision}
              onChange={(e) => update({ revision: e.target.value })}
              rows={3}
              maxLength={6000}
              placeholder="直接在这里改写…"
            />
            <p className="help">
              {mode === 'guide'
                ? '这里是通用的引导提纲，你可以直接改写。'
                : mode === 'example'
                  ? '这是提前写好的示例。你可以编辑修订稿或用本机 AI 重新推演。'
                  : '可以直接编辑。模型也会判断错，使用前请核对数字和事实。'}
            </p>
          </section>
          <Revisit entry={entry} update={update} saved={saved} save={save} />
        </article>
      </div>
      {dialog === 'focus' && (
        <FocusPicker
          draft={asDraft(entry)}
          close={close}
          choose={(focus) => {
            close()
            rerun({ ...asDraft(entry), focus }, !engine)
          }}
        />
      )}
      {dialog === 'lens' && (
        <Modal title="换个角度重读" wide="616px" close={close}>
          <p className="help">会新建一次推演。之前已保存的版本不会改变。</p>
          <div className="lens-grid">
            {lensList.map((l) => (
              <button key={l.id} aria-pressed={newLens === l.id} onClick={() => setLens(l.id)}>
                <b>{l.name}</b>
                <span>{l.short}</span>
              </button>
            ))}
          </div>
          <p className="helper">{lenses[newLens].method}</p>
          <footer className="modal-actions">
            {engine && (
              <button
                className="ghost"
                onClick={() => {
                  close()
                  rerun({ ...asDraft(entry), lens: newLens }, true)
                }}
              >
                仅看引导
              </button>
            )}
            <button className="primary" onClick={startLens}>
              {engine ? '用本机 AI 推演' : '引导推演'} <ArrowRight size={16} />
            </button>
          </footer>
        </Modal>
      )}
      {dialog === 'delete' && (
        <Modal title="删除这次推演？" close={close}>
          <p className="helper">这条记录、修订稿和复盘笔记都会从本机记录中删除。原文件不会改动。</p>
          <footer className="modal-actions">
            <button className="ghost" onClick={close}>
              保留
            </button>
            <button
              className="danger"
              onClick={() => {
                close()
                remove()
              }}
            >
              删除记录
            </button>
          </footer>
        </Modal>
      )}
      {dialog === 'export' && (
        <ExportDialog
          entry={entry}
          close={close}
          done={() => {
            close()
            toast('推演文件已导出')
          }}
        />
      )}
    </main>
  )
}
export { Running, Finished }
