import React, { useEffect, useRef } from 'react'
import {
  X,
  Check,
  ChevronDown,
  ArrowRight,
  BookOpenText,
  NotebookText,
  History,
  ScanSearch,
  LoaderCircle,
} from 'lucide-react'
import { lensList, lenses } from '../shared/lenses'
import { type Summary, type LensId, type Match, localDate, isDue, statuses } from '../shared/types'
export function message(e: unknown) {
  if (!(e instanceof Error)) return '暂时没有完成，请再试一次。'
  return e.message.replace(/^(?:Error invoking remote method '[^']+':\s*)?(?:Error:\s*)?/, '').slice(0, 220)
}
export const dateStr = (t: number) => {
  const d = new Date(t),
    s = localDate(d)
  if (s === localDate()) return '今天 ' + d.toTimeString().slice(0, 5)
  if (d.getFullYear() === new Date().getFullYear()) return d.getMonth() + 1 + ' 月 ' + d.getDate() + ' 日'
  return s
}
export function Modal({
  title,
  kicker,
  close,
  children,
  wide = '',
  className = '',
}: {
  title: string
  kicker?: string
  close: () => void
  children: React.ReactNode
  wide?: string
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const action = useRef(close)
  action.current = close
  useEffect(() => {
    const d = ref.current!
    const cancel = (e: Event) => {
      e.preventDefault()
      action.current()
    }
    d.addEventListener('cancel', cancel)
    d.showModal()
    return () => {
      d.removeEventListener('cancel', cancel)
      d.close()
    }
  }, [])
  const down = useRef(false)
  return (
    <dialog
      className={'modal ' + className}
      ref={ref}
      aria-label={title}
      style={wide ? { width: wide } : undefined}
      onMouseDown={(e) => (down.current = e.target === ref.current)}
      onClick={(e) => {
        if (down.current && e.target === ref.current) close()
      }}
    >
      <div className="modal-inner">
        <div className="modal-head">
          <div>
            {kicker && <span className="small-label">{kicker}</span>}
            <h2>{title}</h2>
          </div>
          <button className="icon-btn" aria-label="关闭" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Switch({
  checked,
  label,
  change,
}: {
  checked: boolean
  label: string
  change: (v: boolean) => void
}) {
  return (
    <button
      role="switch"
      className="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => change(!checked)}
    >
      <span />
    </button>
  )
}
export function LensSelect({
  lens,
  onChange,
  manual = false,
}: {
  lens: LensId | ''
  onChange: (l: LensId | '') => void
  manual?: boolean
}) {
  return (
    <label className={'lens-select ' + (lens ? 'chosen' : '')} title="指定检查角度">
      <ScanSearch size={17} strokeWidth={1.7} />
      <span>{lens ? lenses[lens].name : '自动选角度'}</span>
      <ChevronDown size={13} />
      <select value={lens} aria-label="检查角度" onChange={(e) => onChange(e.target.value as LensId | '')}>
        {!manual && <option value="">自动选角度</option>}
        {lensList.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name} · {l.short}
          </option>
        ))}
      </select>
    </label>
  )
}
export function MatchRow({ item, open, compact }: { item: Match; open: (i: Match) => void; compact?: boolean }) {
  const Icon = item.origin === 'daily' ? BookOpenText : item.origin === 'history' ? History : NotebookText
  return (
    <button className={'match-row' + (compact ? ' compact' : '')} onClick={() => open(item)}>
      <span className="match-top">
        <Icon size={15} />
        {item.caption}
        <ArrowRight size={15} className="match-arrow" />
      </span>
      {!compact && (
        <>
          <span className="match-title">{item.title}</span>
          <span className="match-text">{item.snippet}</span>
        </>
      )}
    </button>
  )
}
export function EntryRow({ entry, open }: { entry: Summary; open: (e: Summary) => void }) {
  const due = isDue(entry)
  return (
    <button className="entry-row" onClick={() => open(entry)}>
      <span className={'side-mark ' + entry.status} />
      <span className="entry-info">
        <b>
          {entry.pinned ? '★　' : ''}
          {entry.title}
        </b>
        <span>
          {lenses[entry.lens].name}　·　{entry.sample ? '示例　·　' : ''}
          {dateStr(entry.updated)}
        </span>
      </span>
      <span className={'tag ' + (due ? 'due' : entry.status)}>{due ? '到期回看' : statuses[entry.status]}</span>
      <ArrowRight className="entry-arrow" size={18} />
    </button>
  )
}
export function ResolvedCheck({
  checked,
  toggle,
  children,
}: {
  checked: boolean
  toggle: (b: boolean) => void
  children: React.ReactNode
}) {
  return (
    <label className="check-row">
      <input type="checkbox" checked={checked} onChange={(e) => toggle(e.target.checked)} />
      <span className="check-box">{checked && <Check size={12} strokeWidth={3} />}</span>
      {children}
    </label>
  )
}
export function Empty({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ElementType
  title: string
  children?: React.ReactNode
}) {
  return (
    <div className="empty">
      <Icon size={34} strokeWidth={1.35} />
      <h3>{title}</h3>
      {children}
    </div>
  )
}
export function Busy({ text = '正在载入' }: { text?: string }) {
  return (
    <div className="busy-line" role="status">
      <LoaderCircle size={17} className="spin" />
      {text}
    </div>
  )
}
