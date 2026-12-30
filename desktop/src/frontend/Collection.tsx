import React, { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  BookOpenText,
  FileUp,
  History,
  LibraryBig,
  Search,
  X,
  Plus,
  ArrowRight,
  RefreshCw,
  NotebookPen,
  PenLine,
  Trash2,
  ArrowUpRight,
  ChevronRight,
  BookCopy,
} from 'lucide-react'
import { type Overview, type Summary, type Match, type Doc, short, isDue, MAX_TEXT } from '../shared/types'
import { lenses } from '../shared/lenses'
import { Busy, Empty, EntryRow, Modal, message } from './widgets'
import { documentText, accept } from './files'

export function HistoryPage({
  state,
  open,
  start,
}: {
  state: Overview
  open: (e: Summary) => void
  start: () => void
}) {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('updated')
  const matches = (e: Summary) =>
    filter === 'all' ||
    (filter === 'due'
      ? isDue(e)
      : filter === 'pinned'
        ? e.pinned
        : filter === 'closed'
          ? e.status === 'confirmed' || e.status === 'changed'
          : e.status === 'open' || e.status === 'unclear')
  const results = state.history
    .filter(
      (e) =>
        matches(e) &&
        (e.title + e.focus + e.file + e.evidence + lenses[e.lens].name)
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(!!b.pinned) - Number(!!a.pinned) ||
        (sort === 'created' ? b.created - a.created : b.updated - a.updated),
    )
  const due = state.history.filter(isDue).length
  return (
    <main className="page collection narrow">
      <header className="page-heading">
        <div>
          <h1>推演记录</h1>
          <p>
            {due ? '今天有 ' + due + ' 条判断到了约定回看的日子。' : '把当时的判断和后来发生的事，放在一起看。'}
          </p>
        </div>
        <button className="primary" onClick={start}>
          <Plus size={17} />
          新推演
        </button>
      </header>
      <div className="collection-tools">
        <div className="filters" role="group" aria-label="记录筛选">
          {[
            ['all', '全部'],
            ['due', '到期回看'],
            ['pending', '待验证'],
            ['closed', '已复盘'],
            ['pinned', '已置顶'],
          ].map(([id, label]) => (
            <button key={id} aria-pressed={id === filter} onClick={() => setFilter(id)}>
              {label}
              {id === 'due' && due > 0 && <em>{due}</em>}
            </button>
          ))}
        </div>
        <SearchBox value={search} change={setSearch} placeholder="搜索记录、角度、复盘…" />
      </div>
      {!state.history.length ? (
        <Empty icon={History} title="还没有推演记录">
          <p>已有的阅读和内置示例不会混进来。完成自己的第一次推演，就能在这里继续验证。</p>
          <button className="secondary" onClick={start}>
            去推演 <ArrowRight size={15} />
          </button>
        </Empty>
      ) : results.length ? (
        <section>
          <div className="list-meta">
            <span>{results.length} 条记录</span>
            <select aria-label="排序" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="updated">最近更新</option>
              <option value="created">创建时间</option>
            </select>
          </div>
          <div className="history-list">
            {results.map((e) => (
              <EntryRow key={e.id} entry={e} open={open} />
            ))}
          </div>
        </section>
      ) : (
        <Empty icon={Search} title={filter === 'due' && !search ? '今天没有到期的推演' : '没有符合条件的记录'}>
          <button
            className="text-btn accent"
            onClick={() => {
              setSearch('')
              setFilter('all')
            }}
          >
            查看全部记录
          </button>
        </Empty>
      )}
    </main>
  )
}
function SearchBox({
  value,
  change,
  placeholder,
  auto = false,
}: {
  value: string
  change: (s: string) => void
  placeholder: string
  auto?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (auto) requestAnimationFrame(() => ref.current?.focus())
  }, [])
  return (
    <div className="searchbox">
      <Search size={16} />
      <input
        ref={ref}
        aria-label={placeholder}
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      {value && (
        <button
          onClick={() => {
            change('')
            ref.current?.focus()
          }}
          aria-label="清空搜索"
        >
          <X size={15} />
        </button>
      )}
    </div>
  )
}
export function MemoryPage({
  state,
  refresh,
  open,
  create,
  settings,
}: {
  state: Overview
  refresh: () => void
  open: (d: Doc) => void
  create: () => void
  settings: () => void
}) {
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const matches = state.docs.filter(
    (d) =>
      (filter === 'all' || d.origin === filter) &&
      (d.text + d.title + (d.concept || '')).toLowerCase().includes(search.trim().toLowerCase()),
  )
  const daily = state.docs.filter((d) => d.origin === 'daily')
  return (
    <main className="page collection">
      <header className="page-heading">
        <div>
          <h1>我的资料</h1>
          <p>推演时从这里找相似的经历和原理。你可以随时回到原文核对。</p>
        </div>
        <button className="primary" onClick={create}>
          <Plus size={17} />
          添加资料
        </button>
      </header>
      <div className="collection-tools">
        <div className="filters" role="group" aria-label="资料筛选">
          {[
            ['all', '全部'],
            ['daily', '每日阅读'],
            ['note', '我的笔记'],
          ].map(([id, name]) => (
            <button key={id} aria-pressed={id === filter} onClick={() => setFilter(id)}>
              {name}{' '}
              <span>
                {id === 'all'
                  ? state.docs.length
                  : id === 'daily'
                    ? daily.length
                    : state.docs.length - daily.length}
              </span>
            </button>
          ))}
        </div>
        <SearchBox value={search} change={setSearch} placeholder="在资料原文中搜索…" />
      </div>
      <div className="library-meta">
        <span>
          <BookOpenText size={14} />
          {state.folderMessage || daily.length + ' 篇阅读已接入，原文件只读'}
        </span>
        <div>
          <button className="text-btn" onClick={refresh}>
            <RefreshCw size={14} />
            重新读取
          </button>
          <span className="vline" />
          <button className="text-btn" onClick={settings}>
            目录设置
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
      {matches.length ? (
        <div className="doc-grid">
          {matches.map((d) => (
            <button key={d.id} className="doc-card" onClick={() => open(d)}>
              <span className="doc-kicker">
                {d.origin === 'daily' ? <BookOpen size={16} /> : <NotebookPen size={16} />}
                {d.concept || '我的笔记'}
                <ArrowUpRight size={16} />
              </span>
              <h3>{d.title}</h3>
              <span className="doc-desc">
                {short(
                  d.text
                    .replace(/^#.+$/gm, '')
                    .replace(/^.*认知边界 · 第.+$/gm, '')
                    .replace(/[*#>]/g, ''),
                  112,
                )}
              </span>
              <span className="doc-foot">
                <span>{d.date.replaceAll('-', ' / ')}</span>
                {d.origin === 'daily' ? (
                  <span className={'tag ' + (d.progress === '独立答对' ? 'ok' : '')}>{d.progress}</span>
                ) : (
                  <span className="tag">{d.text.length.toLocaleString()} 字</span>
                )}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Empty icon={LibraryBig} title={search ? '没有找到这段文字' : '这里还没有资料'}>
          <p>
            {search
              ? '试试缩短搜索词，或用顶部搜索查找相似内容。'
              : '放入一条经验、一次复盘，或一份经常查阅的文稿。'}
          </p>
          {!search && (
            <button className="secondary" onClick={create}>
              添加资料
            </button>
          )}
        </Empty>
      )}
    </main>
  )
}
export function NoteEdit({ doc, close, finish }: { doc?: Doc; close: () => void; finish: () => void }) {
  const [title, setTitle] = useState(doc?.title || '')
  const [text, setText] = useState(doc?.text || '')
  const [file, setFile] = useState(doc?.file || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const ref = useRef<HTMLInputElement>(null)
  const load = async (f?: File) => {
    if (!f) return
    setLoading(true)
    setError('')
    try {
      const t = await documentText(f)
      setText(t)
      setTitle(f.name.replace(/\.[^.]+$/, ''))
      setFile(f.name)
    } catch (e) {
      setError(message(e))
    } finally {
      setLoading(false)
    }
  }
  const save = async () => {
    try {
      await window.pz.addDoc(title.trim(), text.trim(), file, doc?.id)
      finish()
    } catch (e) {
      setError(message(e))
    }
  }
  const safeClose = () => {
    if ((doc?.title || '') !== title || (doc?.text || '') !== text) setConfirm(true)
    else close()
  }
  return (
    <Modal title={doc ? '编辑笔记' : '添加资料'} kicker="仅保存在本机" wide="630px" close={safeClose}>
      <div className="modal-form">
        <label>
          标题
          <input
            className="field"
            value={title}
            maxLength={120}
            placeholder="给这条经验起个名字"
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label>
          正文
          <textarea
            className="field note-field"
            value={text}
            placeholder="粘贴一条笔记、评审意见或一次事后复盘…"
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div className="note-tools">
          <button className="text-btn accent" onClick={() => ref.current?.click()} disabled={loading || !!text}>
            <FileUp size={15} />
            从文件读取
          </button>
          <input
            hidden
            type="file"
            accept={accept}
            ref={ref}
            onChange={(e) => {
              void load(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          {loading ? (
            <Busy />
          ) : (
            <span className={'help ' + (text.length > MAX_TEXT ? 'warn' : '')}>
              {text.length.toLocaleString()} / 60,000 字
            </span>
          )}
        </div>
        {!text && <p className="help">可读取 Markdown、TXT、CSV、DOCX、可选中文字的 PDF 等文件。</p>}
        {error && (
          <p role="alert" className="help warn">
            {error}
          </p>
        )}
      </div>
      <footer className="modal-actions">
        <button className="ghost" onClick={safeClose}>
          取消
        </button>
        <button
          className="primary"
          onClick={save}
          disabled={!title.trim() || !text.trim() || text.length > MAX_TEXT || loading}
        >
          保存笔记
        </button>
      </footer>
      {confirm && (
        <Modal title="放弃这次修改？" close={() => setConfirm(false)}>
          <p className="helper">关闭后，尚未保存的内容会丢失。</p>
          <footer className="modal-actions">
            <button className="secondary" onClick={() => setConfirm(false)}>
              继续编辑
            </button>
            <button className="danger" onClick={close}>
              放弃修改
            </button>
          </footer>
        </Modal>
      )}
    </Modal>
  )
}
function inlineText(t: string, query: string) {
  const elements: React.ReactNode[] = []
  const rx = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g
  let p = 0,
    k = 0
  function append(s: string) {
    const i = query ? s.indexOf(query) : -1
    if (i < 0) {
      elements.push(s)
      return
    }
    elements.push(
      s.slice(0, i),
      <mark key={k++} data-hit>
        {query}
      </mark>,
      s.slice(i + query.length),
    )
  }
  for (const m of t.matchAll(rx)) {
    append(t.slice(p, m.index))
    if (m[1]) elements.push(<strong key={k++}>{m[1]}</strong>)
    else if (/^https?:\/\//i.test(m[3]))
      elements.push(
        <button
          key={k++}
          type="button"
          className="inline-link"
          title={m[3]}
          onClick={() => void window.pz.external(m[3])}
        >
          {m[2]} ↗
        </button>,
      )
    else elements.push(m[2])
    p = m.index + m[0].length
  }
  append(t.slice(p))
  return elements
}
export function DocumentView({
  doc,
  quote,
  close,
  edit,
  remove,
  run,
}: {
  doc: Doc
  quote?: string
  close: () => void
  edit: () => void
  remove: () => void
  run: (text: string, d: Doc) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState('')
  const [confirm, setConfirm] = useState(false)
  const query = quote?.slice(0, 23) || ''
  const active = doc.origin === 'daily'
  useEffect(() => {
    if (!query) return
    const el = ref.current?.querySelector('[data-hit]')
    if (el) setTimeout(() => el.scrollIntoView({ block: 'center' }), 80)
  }, [query])
  const select = () => {
    const s = window.getSelection()
    if (ref.current?.contains(s?.anchorNode || null) && ref.current?.contains(s?.focusNode || null))
      setSelected(s?.toString().trim() || '')
    else setSelected('')
  }
  return (
    <Modal
      title={doc.title}
      kicker={(active ? '每日阅读 · ' + doc.concept : '我的笔记') + '　/　' + doc.date}
      wide="785px"
      close={close}
      className="doc-modal"
    >
      {active && (
        <div className="progress-note">
          <span className="tag">{doc.progress}</span>
          <p>
            {doc.record || '暂无练习记录'}
            {doc.progress === '待作答' ? '，掌握程度未知。' : ''}
          </p>
        </div>
      )}
      {quote && <div className="selected-quote">{quote}</div>}
      <article className="article" ref={ref} onMouseUp={select} onKeyUp={select}>
        {doc.text.split('\n').map((l, i) => {
          if (!l.trim() || l.startsWith('# ') || l.includes('认知边界 · 第')) return null
          const content = inlineText(l.replace(/^(?:#{1,6}|>)\s*/, '').trim(), query)
          if (/^#{2,}/.test(l)) return <h3 key={i}>{content}</h3>
          if (/^>/.test(l)) return <blockquote key={i}>{content}</blockquote>
          return <p key={i}>{content}</p>
        })}
      </article>
      <footer className="modal-actions doc-actions">
        {active ? (
          <span className="help">只读原文　·　拖动选中文字可单独推演</span>
        ) : (
          <div>
            <button className="icon-btn" aria-label="删除笔记" onClick={() => setConfirm(true)}>
              <Trash2 size={17} />
            </button>
            <button className="text-btn" onClick={edit}>
              <PenLine size={15} />
              编辑笔记
            </button>
          </div>
        )}
        <button className="primary" onClick={() => run(selected || doc.text, doc)}>
          {selected ? '带入选段' : '带入推演台'} <ArrowRight size={16} />
        </button>
      </footer>
      {confirm && (
        <Modal title="删除这条笔记？" close={() => setConfirm(false)}>
          <p className="helper">
            笔记将从资料库中删除。推演记录里已经保存的引文不会改变，导入时使用的原文件也会保留。
          </p>
          <footer className="modal-actions">
            <button className="ghost" onClick={() => setConfirm(false)}>
              取消
            </button>
            <button className="danger" onClick={remove}>
              删除笔记
            </button>
          </footer>
        </Modal>
      )}
    </Modal>
  )
}
export function Finder({
  state,
  close,
  go,
  open,
  read,
  match,
}: {
  state: Overview
  close: () => void
  go: (q: string) => void
  open: (s: Summary) => void
  read: (d: Doc) => void
  match: (m: Match) => void
}) {
  const [q, set] = useState('')
  const [results, setResults] = useState<Match[]>([])
  const query = q.trim().toLowerCase()
  useEffect(() => {
    let live = true
    setResults([])
    if (query.length < 2) return
    const timer = setTimeout(
      () =>
        window.pz
          .lookup(query)
          .then((r) => {
            if (live) setResults(r.quotes)
          })
          .catch(() => {}),
      260,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [query])
  const docs = state.docs.filter((d) => (d.text + d.title + d.concept).toLowerCase().includes(query)).slice(0, 5)
  const hist = state.history
    .filter((e) => (e.title + e.focus + e.evidence + lenses[e.lens].name).toLowerCase().includes(query))
    .slice(0, 5)
  const extra = results.filter((q) => !docs.some((d) => q.id === d.id) && !hist.some((h) => q.id === h.id))
  return (
    <Modal title="搜索全部内容" wide="632px" close={close}>
      <SearchBox value={q} change={set} placeholder="输入关键词，或描述一个相似的场景…" auto />
      <div className="find-results">
        {!!hist.length && <h4>{query ? '推演记录' : '最近推演'}</h4>}
        {hist.map((e) => (
          <button key={e.id} onClick={() => open(e)}>
            <History size={15} />
            <span>{e.title}</span>
            <ArrowRight size={15} />
          </button>
        ))}
        {!!docs.length && <h4>我的资料</h4>}
        {docs.map((d) => (
          <button key={d.id} onClick={() => read(d)}>
            <BookOpenText size={15} />
            <span>{d.title}</span>
            <ArrowRight size={15} />
          </button>
        ))}
        {!!extra.length && <h4>相近内容</h4>}
        {extra.map((i) => (
          <button key={i.id} onClick={() => match(i)}>
            <BookCopy size={15} />
            <span>{i.title}</span>
            <ArrowRight size={15} />
          </button>
        ))}
        {query && !docs.length && !hist.length && !extra.length && <p className="help">没有直接匹配的结果。</p>}
      </div>
      {query && (
        <button className="text-btn accent" onClick={() => go(q)}>
          <Plus size={16} />
          带到推演台
        </button>
      )}
    </Modal>
  )
}
