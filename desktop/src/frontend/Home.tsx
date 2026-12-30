import { searchOf, capacityParams, storyMode, readerTrial } from '../shared/extract'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardPaste,
  Paperclip,
  ScanLine,
  X,
  FileText,
  LockKeyhole,
  CornerDownLeft,
  PenLine,
  RefreshCw,
  CalendarClock,
  Command,
} from 'lucide-react'
import { currentDraft, type Draft } from './state'
import {
  type Overview,
  MAX_TEXT,
  type Lookup,
  type Judgment,
  type Match,
  type Summary,
  isDue,
  pickFocus,
  short,
  judgments,
  MAX_FOCUS,
} from '../shared/types'
import { examples, type Example } from '../shared/examples'
import { lenses } from '../shared/lenses'
import { Landscape } from './Landscape'
import { ExampleArt } from './Art'
import { Modal, EntryRow, LensSelect, MatchRow, Busy, message } from './widgets'
import { accept, documentText, validText } from './files'

export function InitialChoice({ draft, update }: { draft: Draft; update: (p: Partial<Draft>) => void }) {
  return (
    <div className="initial-choice">
      <p>你现在觉得，这个判断能成立吗？</p>
      <div className="segmented">
        {(['yes', 'unsure', 'no'] as Judgment[]).map((k) => (
          <button
            key={k}
            aria-pressed={draft.initial === k}
            onClick={() => update({ initial: draft.initial === k ? '' : k })}
          >
            {judgments[k]}
          </button>
        ))}
      </div>
      <textarea
        className="field"
        rows={3}
        maxLength={600}
        aria-label="初判理由"
        placeholder="也可以记下你最在意的理由…"
        value={draft.thought}
        onChange={(e) => update({ thought: e.target.value })}
      />
      <p className="help">这段话只留给你对照，不会发给本机模型。</p>
    </div>
  )
}
export function FocusPicker({
  draft,
  close,
  choose,
}: {
  draft: Draft
  close: () => void
  choose: (f: string) => void
}) {
  const def = draft.focus || pickFocus(draft.text)
  const [proposed, set] = useState(def)
  const [tooLong, setTooLong] = useState(false)
  const article = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = article.current!
    const idx = draft.text.indexOf(def)
    if (idx >= 0) {
      el.focus()
      el.setSelectionRange(idx, idx + def.length)
      const temp = el.value
      el.value = temp.slice(0, idx + def.length)
      el.scrollTop = el.scrollHeight
      const top = el.scrollTop
      el.value = temp
      el.setSelectionRange(idx, idx + def.length)
      el.scrollTop = top + 42
    }
  }, [])
  const selection = () => {
    const el = article.current!
    const v = el.value.slice(el.selectionStart, el.selectionEnd).trim()
    if (v) {
      setTooLong(v.length > MAX_FOCUS)
      if (v.length <= MAX_FOCUS) set(v)
    }
  }
  return (
    <Modal title="想重点看哪一句？" kicker="选取原文" wide="710px" close={close}>
      <p className="help">已预选一句。也可以在下方拖动选中文字，最多 {MAX_FOCUS} 字。</p>
      <textarea
        ref={article}
        className="field focus-picker"
        aria-label="选取需要分析的片段"
        readOnly
        value={draft.text}
        onSelect={selection}
      />
      <div className={'selected-quote ' + (tooLong ? 'warning' : '')}>
        {tooLong ? '选段过长，请缩小范围。' : proposed}
      </div>
      <footer className="modal-actions">
        <button className="ghost" onClick={close}>
          取消
        </button>
        <button className="primary" disabled={tooLong || !proposed} onClick={() => choose(proposed)}>
          推演这段 <ArrowRight size={16} />
        </button>
      </footer>
    </Modal>
  )
}
function Prompt({
  draft,
  update,
  submit,
  toast,
  match,
  hasEngine,
}: {
  draft: Draft
  update: (p: Partial<Draft>) => void
  submit: (d: Draft) => void
  toast: (s: string) => void
  match: (m: Match) => void
  hasEngine: boolean
}) {
  const area = useRef<HTMLTextAreaElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [importing, setImporting] = useState(false)
  const [drag, setDrag] = useState(false)
  const [initial, showInitial] = useState(false)
  const [preview, showPreview] = useState<Lookup | null>(null)
  const [replace, setReplace] = useState<Draft | null>(null)
  const [emptyError, setEmptyError] = useState(false)
  const [focus, showFocus] = useState(false)
  const [marked, setMarked] = useState('')
  const text = draft.text
  const long = text.trim().length > 220
  const hasInitial = !!(draft.thought || draft.initial)
  const invalid = text.length > MAX_TEXT
  useEffect(() => {
    let active = true
    if (text.trim().length < 7 || invalid) {
      showPreview(null)
      return
    }
    const timer = setTimeout(async () => {
      const focus = marked && marked.length <= MAX_FOCUS ? marked : draft.focus || pickFocus(text)
      const result = await window.pz.lookup(searchOf(text, focus), draft.lens || undefined).catch(() => null)
      if (active) showPreview(result)
    }, 450)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [text, draft.focus, draft.lens, marked])
  useEffect(() => {
    if (text.trim()) setEmptyError(false)
  }, [text])
  const change = (value: string, file = '') => {
    const v = currentDraft(value, file)
    if (text.trim() && text.trim() !== v.text.trim()) {
      setReplace(v)
      return
    }
    update(v)
    area.current?.focus()
  }
  const paste = async () => {
    try {
      const content = await window.pz.paste()
      if (!content.trim()) {
        area.current?.focus()
        toast('剪贴板里还没有文字。')
        return
      }
      change(validText(content))
    } catch (e) {
      toast(message(e))
    }
  }
  const loadFile = async (f?: File) => {
    if (!f) return
    setImporting(true)
    try {
      change(await documentText(f), f.name)
    } catch (e) {
      toast(message(e))
    } finally {
      setImporting(false)
    }
  }
  const action = () => {
    if (invalid || importing) return
    if (!text.trim()) {
      setEmptyError(true)
      area.current?.focus()
      return
    }
    if (marked && text.includes(marked) && marked.length <= MAX_FOCUS) {
      submit({ ...draft, focus: marked })
      return
    }
    if (long && !draft.focus) {
      showFocus(true)
      return
    }
    submit({ ...draft, focus: draft.focus || text.trim() })
  }
  const resultLens = preview?.lenses[0]?.id
  const resultId = draft.lens || resultLens || 'general'
  const viewing = searchOf(text, marked && marked.length <= MAX_FOCUS ? marked : draft.focus || pickFocus(text))
  const resultName =
    resultId === 'general' && readerTrial(viewing)
      ? '对照试读'
      : resultId === 'network' && capacityParams(viewing)
        ? '全量负载'
        : resultId === 'knowledge' && storyMode(viewing)
          ? '角色知情边界'
          : lenses[resultId].name
  const possible =
    preview?.lenses.filter(
      (l, i) =>
        i > 0 &&
        l.id !== 'general' &&
        l.score > 0.46 &&
        (resultId === 'general' || l.score > (preview.lenses[0]?.score || 0) - 0.055),
    ) || []
  const sampleCount = text.trim().length
  return (
    <>
      <section
        className={'composer ' + (drag ? 'dragging ' : '') + (emptyError ? 'invalid ' : '') + (long ? 'long' : '')}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDrag(true)
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false)
        }}
        onDrop={(e) => {
          if (e.dataTransfer.files.length) {
            e.preventDefault()
            setDrag(false)
            void loadFile(e.dataTransfer.files[0])
          }
        }}
      >
        {drag && (
          <div className="drop-zone">
            <Paperclip />
            松开导入这份文稿
          </div>
        )}
        {draft.file && (
          <div className="file-name">
            <FileText size={15} />
            {draft.file}
          </div>
        )}
        <div className="input-wall">
          <textarea
            ref={area}
            className="main-input"
            autoCorrect="off"
            spellCheck={false}
            aria-label="要推演的文字"
            value={text}
            placeholder="写下或粘贴一段需求、小说情节，或一个你正准备采纳的结论…"
            onChange={(e) => {
              update({ text: e.target.value, focus: '' })
              setMarked('')
            }}
            onKeyDown={(e) => {
              if (!e.nativeEvent.isComposing && e.ctrlKey && e.key === 'Enter') {
                e.preventDefault()
                action()
              }
            }}
            onSelect={(e) => {
              const t = e.currentTarget
              setMarked(t.value.slice(t.selectionStart, t.selectionEnd).trim())
            }}
          />
          {!text ? (
            <button className="paste-btn" title="粘贴剪贴板中的文字" onClick={paste}>
              <ClipboardPaste size={15} />
              粘贴
            </button>
          ) : (
            <button
              className="clear-input icon-btn"
              title="清空输入"
              aria-label="清空输入"
              onClick={() => {
                update(currentDraft())
                setMarked('')
                area.current?.focus()
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
        {(long || emptyError || importing || invalid || draft.focus) && (
          <div className={'draft-info ' + (invalid || emptyError ? 'warn' : '')}>
            {importing ? (
              <Busy text="正在读取本机文件" />
            ) : invalid ? (
              '文字超过 6 万字，请分段放入。'
            ) : emptyError ? (
              '先写下一句话，或从下方选一个例子。'
            ) : (
              <>
                {sampleCount.toLocaleString()} 字
                {draft.focus
                  ? '　·　重点看「' + short(draft.focus, 28) + '」'
                  : marked && marked.length <= MAX_FOCUS
                    ? '　·　已选中 ' + marked.length + ' 字'
                    : '　·　推演前可以先选一句'}
              </>
            )}
          </div>
        )}
        <div className="composer-toolbar">
          <div className="tools">
            <input
              type="file"
              hidden
              ref={fileInput}
              accept={accept}
              onChange={(e) => {
                void loadFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <button
              className="tool-label"
              disabled={importing}
              title="导入 TXT、Markdown、PDF、DOCX、CSV 或 JSON"
              onClick={() => fileInput.current?.click()}
            >
              <Paperclip size={17} strokeWidth={1.7} />
              导入文件
            </button>
            <span className="vline" />
            <LensSelect lens={draft.lens} onChange={(lens) => update({ lens })} />
            <span className="vline" />
            <button
              className={'tool-label initial-btn ' + (hasInitial ? 'chosen' : '')}
              onClick={() => showInitial(true)}
            >
              <PenLine size={16} strokeWidth={1.7} />
              {hasInitial ? '已记初判' : '记下初判'}
            </button>
          </div>
          <div className="submit-wrap">
            <span className="shortcut-note">
              Ctrl <CornerDownLeft size={12} />
            </span>
            <button className="primary run" disabled={invalid || importing} onClick={action}>
              {long && !marked && !draft.focus ? '选句推演' : hasEngine ? '开始推演' : '打开引导'}
              <ArrowRight size={18} strokeWidth={1.9} />
            </button>
          </div>
        </div>
      </section>
      {text.trim().length >= 7 && preview && !invalid && (
        <div className="live-preview">
          <div className="lens-suggestion">
            <ScanLine size={15} />
            {draft.lens ? '指定角度' : preview.semantic ? '语义匹配' : '文本匹配'}
            <b>{resultName}</b>
          </div>
          {!draft.lens && possible.length > 0 && (
            <div className="possible">
              <span>也可以试</span>
              {possible.map((l) => (
                <button key={l.id} onClick={() => update({ lens: l.id })} title={lenses[l.id].method}>
                  {lenses[l.id].name}
                </button>
              ))}
            </div>
          )}
          {preview.quotes[0] && <MatchRow item={preview.quotes[0]} open={match} compact />}
        </div>
      )}
      {focus && (
        <FocusPicker
          draft={draft}
          close={() => showFocus(false)}
          choose={(f) => {
            showFocus(false)
            submit({ ...draft, focus: f })
          }}
        />
      )}
      {initial && (
        <Modal title="先留一个自己的判断" close={() => showInitial(false)}>
          <InitialChoice draft={draft} update={update} />
          <footer className="modal-actions">
            <button className="ghost" onClick={() => update({ initial: '', thought: '' })}>
              清除
            </button>
            <button className="primary" onClick={() => showInitial(false)}>
              完成
            </button>
          </footer>
        </Modal>
      )}
      {replace && (
        <Modal title="替换正在写的内容？" close={() => setReplace(null)}>
          <p className="helper">当前的输入和初判会被替换。已有的推演记录会保留。</p>
          <div className="selected-quote">{short(replace.text, 95)}</div>
          <footer className="modal-actions">
            <button className="secondary" onClick={() => setReplace(null)}>
              保留原文
            </button>
            <button
              className="primary"
              onClick={() => {
                update(replace)
                setReplace(null)
                setMarked('')
              }}
            >
              使用新内容
            </button>
          </footer>
        </Modal>
      )}
    </>
  )
}
export function Samples({ pick }: { pick: (e: Example) => void }) {
  const [batch, setBatch] = useState(0)
  return (
    <section className="samples">
      <div className="section-title">
        <h2>从一个例子开始</h2>
        <button onClick={() => setBatch((v) => (v + 1) % 3)} className="text-btn">
          <RefreshCw size={14} />
          换一组
        </button>
      </div>
      <div className="sample-grid" key={batch}>
        {examples.slice(batch * 3, batch * 3 + 3).map((e, i) => (
          <button key={e.id} className={'sample-card style-' + i} onClick={() => pick(e)}>
            <div>
              <span className="sample-type">{e.type}</span>
              <h3>{e.name}</h3>
              <ArrowUpRight size={18} strokeWidth={1.7} />
            </div>
            <ExampleArt art={e.art} />
          </button>
        ))}
      </div>
    </section>
  )
}
export function Home({
  state,
  draft,
  update,
  submit,
  toast,
  match,
  example,
  open,
  more,
  settings,
}: {
  state: Overview
  draft: Draft
  update: (d: Partial<Draft>) => void
  submit: (d: Draft) => void
  toast: (s: string) => void
  match: (m: Match) => void
  example: (e: Example) => void
  open: (e: Summary) => void
  more: () => void
  settings: () => void
}) {
  const due = state.history.filter(isDue)
  return (
    <main className="page home">
      <header className="hero">
        <Landscape />
        <div className="hero-content">
          <h1>
            这句话，
            <span>
              站得住
              <svg viewBox="0 0 150 10" preserveAspectRatio="none" aria-hidden="true">
                <path d="M1.5 8.5Q58-2 149 4.5Q72 2.5 9 9L5 8.8Z" fill="var(--red)" />
              </svg>
            </span>
            吗？
          </h1>
          <p>
            {state.engine
              ? state.docs.length
                ? '让 AI 结合你读过的内容，找出还没验证的假设。'
                : '让本机 AI 检查一个判断，找出还没验证的假设。'
              : '引导模式已开启。用问题和互动实验检查判断。'}
          </p>
        </div>
      </header>
      <Prompt {...{ draft, update, submit, toast, match }} hasEngine={state.engine} />
      {!!due.length && (
        <button className="due-strip" onClick={() => open(due[0])}>
          <CalendarClock size={19} />
          <span>今天有 {due.length} 条推演待回看</span>
          <b>{short(due[0].title, 24)}</b>
          <ArrowRight size={17} />
        </button>
      )}
      {state.history.length > 0 && (
        <section className="recents">
          <div className="section-title">
            <h2>最近推演</h2>
            <button className="text-btn" onClick={more}>
              全部记录 <ArrowRight size={15} />
            </button>
          </div>
          {state.history.slice(0, 2).map((e) => (
            <EntryRow key={e.id} entry={e} open={open} />
          ))}
        </section>
      )}
      <Samples pick={example} />
      <footer className="home-bottom">
        <button onClick={settings} className="shortcut-help" title="打开快捷键设置">
          {state.shortcut ? (
            <>
              <kbd>Ctrl</kbd>
              <kbd>Alt</kbd>
              <kbd>P</kbd> <span>从剪贴板唤起旁证</span>
            </>
          ) : (
            <>
              <Command size={14} /> 快捷键设置
            </>
          )}
        </button>
        <span>
          <LockKeyhole size={13} /> 文字只在本机处理
        </span>
      </footer>
    </main>
  )
}
