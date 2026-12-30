import React, { useEffect, useState, useRef, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import {
  PanelsTopLeft,
  History,
  LibraryBig,
  Search,
  Settings as Cog,
  ArrowRight,
  TriangleAlert,
} from 'lucide-react'
import { Brand } from './Art'
import {
  type Entry,
  type Summary,
  type Doc,
  type Match,
  type Overview,
  MAX_TEXT,
  type LabValues,
  newId,
  short,
  pickFocus,
  isDue,
} from '../shared/types'
import { type Example } from '../shared/examples'
import { prepareLab } from '../shared/lab'
import { type Page, type Draft, type Run, currentDraft, asDraft } from './state'
import { Home } from './Home'
import { Running, Finished } from './Review'
import { HistoryPage, MemoryPage, DocumentView, NoteEdit, Finder } from './Collection'
import { Settings } from './Settings'
import { Busy, Modal, message } from './widgets'
import './base.css'
import './home.css'
import './inner.css'
import './labs.css'

type Overlay =
  | 'settings'
  | 'engine'
  | 'search'
  | 'note'
  | 'doc'
  | 'replace'
  | 'missing'
  | 'draft'
  | 'historyRef'
  | 'leave'
  | null
function AppBar({
  page,
  state,
  nav,
  modal,
  activeJob,
}: {
  page: Page
  state: Overview
  nav: (p: Page) => void
  modal: (o: Overlay) => void
  activeJob: boolean
}) {
  return (
    <header id="appbar">
      <div className="appbar-inner">
        <button aria-label="旁证首页" onClick={() => nav('home')}>
          <Brand />
        </button>
        <nav aria-label="主导航" className="app-nav">
          <button
            aria-current={page === 'home' || page === 'review' ? 'page' : undefined}
            onClick={() => nav(activeJob ? 'review' : 'home')}
          >
            <PanelsTopLeft size={16.5} />
            推演台{activeJob && <span className="dot" />}
          </button>
          <button aria-current={page === 'history' ? 'page' : undefined} onClick={() => nav('history')}>
            <History size={17} />
            推演记录{state.history.some(isDue) && <span className="dot" />}
          </button>
          <button aria-current={page === 'memory' ? 'page' : undefined} onClick={() => nav('memory')}>
            <LibraryBig size={17} />
            我的资料
          </button>
        </nav>
        <div className="app-actions">
          <button className="engine-status" title="查看本机 AI 设置" onClick={() => modal('engine')}>
            <i className={'dot ' + (state.engine ? 'on' : '')} />
            {state.engine ? '本机 AI' : '引导模式'}
          </button>
          <span className="vline" />
          <button
            className="icon-btn"
            title="搜索全部内容 (Ctrl+K)"
            aria-label="搜索全部内容"
            onClick={() => modal('search')}
          >
            <Search size={18} strokeWidth={1.8} />
          </button>
          <button className="icon-btn" title="设置 (Ctrl+,)" aria-label="设置" onClick={() => modal('settings')}>
            <Cog size={18.5} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </header>
  )
}
function App() {
  const [page, setPage] = useState<Page>('home')
  const [state, setState] = useState<Overview | null>(null)
  const autoSave = useRef(true)
  autoSave.current = state?.prefs.autoSave ?? true
  const [fault, setFault] = useState('')
  const [draft, setDraft] = useState(currentDraft())
  const [overlay, setModal] = useState<Overlay>(null)
  const [nextDraft, setNextDraft] = useState<Draft>()
  const [selected, setDoc] = useState<Doc>()
  const [quote, setQuote] = useState('')
  const [refItem, setRefItem] = useState<Match>()
  const [entry, setEntry] = useState<Entry>()
  const [run, setRun] = useState<Run>()
  const [saved, setSaved] = useState(false)
  const [fromHistory, setHistory] = useState(false)
  const [notice, setNotice] = useState('')
  const [leaving, setLeaving] = useState<(() => void) | null>(null)
  const active = useRef('')
  const pendingValues = useRef<LabValues>({})
  const currentPage = useRef<Page>('home')
  const [background, setBackground] = useState(false)
  const persisting = useRef('')
  const toastTimer = useRef<number>(0)
  const current = useRef<Entry | undefined>(undefined)
  const didEdit = useRef(false)
  const saveTimer = useRef<number>(0)
  const lastSaved = useRef('')
  const toast = useCallback((s: string) => {
    setNotice(s)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setNotice(''), 2900)
  }, [])
  const load = useCallback(async () => {
    try {
      const value = await window.pz.state()
      setState(value)
      setFault('')
    } catch (e) {
      setFault(message(e))
    }
  }, [])
  const refresh = useCallback(async (warn = false) => {
    try {
      const s = await window.pz.refresh()
      setState(s)
      if (warn)
        toast(s.folderMessage || '已重新读取 ' + s.docs.filter((d) => d.origin === 'daily').length + ' 篇文章')
    } catch (e) {
      toast(message(e))
    }
  }, [])
  useEffect(() => {
    void load()
    const last = { value: Date.now() }
    const check = () => {
      if (Date.now() - last.value < 30000) return
      last.value = Date.now()
      void refresh()
    }
    window.addEventListener('focus', check)
    const unsubscribe = window.pz.listen((update) => {
      if (update.jobId !== active.current) return
      setRun((prev) =>
        prev && prev.id === update.jobId ? { ...prev, update: { ...prev.update, ...update } } : prev,
      )
    })
    return () => {
      unsubscribe()
      window.removeEventListener('focus', check)
    }
  }, [])
  const close = () => setModal(null)
  const remember = async (e: Entry, quiet = false) => {
    persisting.current = e.id
    try {
      await window.pz.save(e)
      if (current.current?.id === e.id) {
        lastSaved.current = e.id
        setSaved(true)
        if (current.current === e) didEdit.current = false
        else if (!saveTimer.current) void remember(current.current, true)
      }
      if (!quiet) toast('已保存到推演记录')
      await load()
      return true
    } catch (ex) {
      toast('保存失败。' + message(ex))
      if (current.current?.id === e.id) {
        setSaved(false)
        lastSaved.current = ''
      }
      return false
    } finally {
      if (persisting.current === e.id) persisting.current = ''
    }
  }
  const flush = () => {
    if (!saveTimer.current) return
    window.clearTimeout(saveTimer.current)
    saveTimer.current = 0
    const e = current.current
    if (e && e.id === lastSaved.current) void remember(e, true)
  }
  useEffect(() => {
    const finish = (ev: BeforeUnloadEvent) => {
      const item = current.current
      if (!item) return
      const persist = item.id === lastSaved.current || item.id === persisting.current
      if (persist && !didEdit.current && !saveTimer.current && item.id !== persisting.current) return
      if (!persist && item.sample && !didEdit.current) return
      if (!window.pz.onExit(item, !persist)) {
        ev.preventDefault()
        ev.returnValue = false
      }
    }
    window.addEventListener('beforeunload', finish)
    return () => window.removeEventListener('beforeunload', finish)
  }, [])
  const changeEntry = (e?: Entry, isSaved = false) => {
    flush()
    current.current = e
    setEntry(e)
    setSaved(isSaved)
    lastSaved.current = isSaved ? e?.id || '' : ''
    didEdit.current = false
  }
  const patchEntry = (patch: Partial<Entry>) => {
    if (!current.current) return
    const next = { ...current.current, ...patch }
    setEntry(next)
    current.current = next
    didEdit.current = true
    if (next.id === lastSaved.current) {
      window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        saveTimer.current = 0
        void remember(next, true)
      }, 180)
    }
  }
  const guard = (cb: () => void) => {
    if ((page === 'review' || background) && entry && !saved && (!entry.sample || didEdit.current)) {
      setLeaving(() => cb)
      setModal('leave')
    } else cb()
  }
  const go = (p: Page) => {
    flush()
    close()
    currentPage.current = p
    if (p === 'review') setBackground(false)
    if (p === 'home' || (p === 'history' && page === 'review' && entry)) {
      setBackground(false)
      changeEntry()
    }
    setPage(p)
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }
  const navigate = (p: Page) => {
    if ((p === 'home' || p === 'review') && (run || background)) {
      go('review')
      return
    }
    if (page !== 'review' && p !== 'home' && p !== 'review') {
      go(p)
      return
    }
    guard(() => {
      if (page === 'review' && p === 'memory' && entry) changeEntry()
      go(p)
    })
  }
  const resolveDraft = (newDraft: Draft) => {
    if (active.current) {
      setNextDraft(newDraft)
      setModal('replace')
      return
    }
    if (draft.text.trim() && draft.text !== newDraft.text) {
      setNextDraft(newDraft)
      setModal('replace')
      return
    }
    guard(() => {
      setDraft(newDraft)
      go('home')
    })
  }
  const acceptDraft = (text: string, file = '') => {
    if (!text.trim()) {
      toast('剪贴板中没有文字。')
      return
    }
    if (text.length > MAX_TEXT) {
      toast('这段文字超过 6 万字，请先选取需要的部分。')
      return
    }
    resolveDraft(currentDraft(text.trim(), file))
  }
  useEffect(() => {
    const off = window.pz.receive((text) => {
      if (overlay) {
        toast('请先完成当前操作，再使用快捷键。')
        return
      }
      acceptDraft(text)
    })
    const key = (e: KeyboardEvent) => {
      if (e.isComposing || overlay || document.querySelector('dialog[open]')) return
      if (e.ctrlKey && !e.altKey) {
        if (e.key.toLowerCase() === 'k') {
          e.preventDefault()
          setModal('search')
        }
        if (e.key === ',') {
          e.preventDefault()
          setModal('settings')
        }
        if (e.key === 'n') {
          e.preventDefault()
          navigate('home')
        }
        if (e.key.toLowerCase() === 's' && page === 'review' && entry) {
          e.preventDefault()
          void remember(entry)
        }
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      off()
      window.removeEventListener('keydown', key)
    }
  })
  const read = (doc: Doc, quote?: string) => {
    setDoc(doc)
    setQuote(quote || '')
    setModal('doc')
  }
  const match = (m: Match) => {
    const doc = state?.docs.find((d) => d.id === m.id)
    if (doc) {
      read(doc, m.snippet)
      return
    }
    setRefItem(m)
    setModal(m.origin === 'history' ? 'historyRef' : 'missing')
  }
  const abortRun = () => {
    const last = active.current
    active.current = ''
    setBackground(false)
    if (last) void window.pz.cancel(last)
    setRun(undefined)
  }
  const openEntry = async (s: Summary) => {
    if (active.current) {
      go('review')
      toast('请先完成或停止当前推演。')
      return
    }
    try {
      flush()
      const e = await window.pz.get(s.id)
      if (!e) {
        toast('这条记录已移除。')
        await load()
        return
      }
      guard(() => {
        changeEntry(e, true)
        setHistory(true)
        go('review')
      })
    } catch (e) {
      toast(message(e))
    }
  }
  const submit = async (d: Draft, guide = false, example?: Example) => {
    const resume = !!run && run.draft.text === d.text && run.draft.focus === d.focus
    if (!resume) pendingValues.current = {}
    if (active.current) abortRun()
    const text = d.text.trim()
    const focus = d.focus?.trim() && text.includes(d.focus.trim()) ? d.focus.trim() : pickFocus(text)
    if (!text || !focus) {
      toast('请先放入一段文字。')
      return
    }
    const init = { ...d, text, focus }
    const id = newId()
    const started = Date.now()
    active.current = id
    const force = guide || (!state?.engine && !example)
    setRun({
      id,
      draft: init,
      values: pendingValues.current,
      started,
      sample: example?.id,
      update: { jobId: id, stage: 'search' },
    })
    changeEntry(undefined)
    setHistory(false)
    go('review')
    try {
      const analysis = await window.pz.analyze({
        jobId: id,
        text,
        focus,
        lens: d.lens || undefined,
        sample: example?.id,
        guide: force,
      })
      if (id !== active.current) return
      const e: Entry = {
        id,
        analysis,
        text,
        focus,
        file: d.file,
        title: example?.name || short(focus, 40),
        status: 'open',
        initial: d.initial,
        thought: d.thought,
        evidence: '',
        revisit: '',
        updated: Date.now(),
        created: started,
        revision: analysis.parts.rewrite,
        lab: {
          ...prepareLab(analysis.lens, text, example?.id, analysis.bindings, focus),
          ...pendingValues.current,
        },
        sample: example?.id,
      }
      active.current = ''
      setRun(undefined)
      changeEntry(e)
      if (currentPage.current !== 'review') {
        setBackground(true)
        toast('推演已完成，点「推演台」查看')
      }
      if (!example && autoSave.current) await remember(e, true)
    } catch (e) {
      if (id !== active.current) return
      active.current = ''
      setRun((r) => (r && r.id === id ? { ...r, error: message(e) } : r))
    }
  }
  const cancel = () => {
    if (run && !run.sample) setDraft(run.draft)
    changeEntry()
    abortRun()
    go('home')
  }
  const pendingChange = (patch: LabValues, reset = false) => {
    const values = (pendingValues.current = reset ? {} : { ...pendingValues.current, ...patch })
    setRun((r) => (r ? { ...r, values } : r))
  }
  const back = () => {
    guard(() => {
      if (!fromHistory && entry && !entry.sample && entry.text === draft.text.trim()) setDraft(currentDraft())
      go(fromHistory ? 'history' : 'home')
    })
  }
  const edit = () => {
    if (entry)
      guard(() => {
        setDraft(asDraft(entry))
        go('home')
      })
  }
  if (fault && !state)
    return (
      <div className="empty">
        <TriangleAlert />
        <h2>载入本机内容时遇到问题</h2>
        <p>{fault}</p>
        <button className="secondary" onClick={load}>
          重试
        </button>
      </div>
    )
  if (!state)
    return (
      <div className="splash">
        <Brand />
        <Busy text="正在打开" />
      </div>
    )
  return (
    <>
      <AppBar page={page} state={state} nav={navigate} modal={setModal} activeJob={!!run || background} />
      {page === 'home' && (
        <Home
          state={state}
          draft={draft}
          update={(d) => setDraft((old) => ({ ...old, ...d }))}
          submit={(d) => submit(d)}
          example={(e) => submit({ ...currentDraft(e.text), focus: e.focus }, false, e)}
          settings={() => setModal('settings')}
          toast={toast}
          match={match}
          open={openEntry}
          more={() => navigate('history')}
        />
      )}
      {page === 'history' && <HistoryPage state={state} start={() => navigate('home')} open={openEntry} />}
      {page === 'memory' && (
        <MemoryPage
          state={state}
          refresh={() => refresh(true)}
          settings={() => setModal('settings')}
          open={(d) => read(d)}
          create={() => {
            setDoc(undefined)
            setModal('note')
          }}
        />
      )}
      {page === 'review' && run && (
        <Running
          key={run.id}
          run={run}
          change={pendingChange}
          cancel={cancel}
          submit={submit}
          open={match}
          back={cancel}
        />
      )}
      {page === 'review' && !run && entry && (
        <Finished
          key={entry.id}
          entry={entry}
          open={match}
          update={patchEntry}
          back={back}
          edit={edit}
          saved={saved}
          save={() => void remember(entry)}
          historyOrigin={fromHistory}
          engine={state.engine}
          rerun={(d, g) => guard(() => void submit(d, g))}
          toast={toast}
          remove={async () => {
            try {
              flush()
              await window.pz.remove(entry.id)
              changeEntry()
              await load()
              go('history')
              toast('推演记录已删除')
            } catch (e) {
              toast(message(e))
            }
          }}
        />
      )}
      {(overlay === 'settings' || overlay === 'engine') && (
        <Settings initial={overlay === 'engine' ? 'about' : 'use'} state={state} close={close} update={setState} />
      )}
      {overlay === 'search' && (
        <Finder
          state={state}
          close={close}
          go={(q) => acceptDraft(q)}
          open={openEntry}
          read={(d) => read(d)}
          match={match}
        />
      )}
      {overlay === 'doc' && selected && (
        <DocumentView
          doc={selected}
          quote={quote}
          close={close}
          edit={() => setModal('note')}
          run={(text, d) => acceptDraft(text, d.file || d.title)}
          remove={async () => {
            try {
              await window.pz.removeDoc(selected.id)
              await load()
              close()
              toast('笔记已删除')
            } catch (e) {
              toast(message(e))
            }
          }}
        />
      )}
      {overlay === 'note' && (
        <NoteEdit
          doc={selected}
          close={close}
          finish={async () => {
            await load()
            close()
            toast('笔记已保存，可用于下次推演')
          }}
        />
      )}
      {overlay === 'replace' && nextDraft && (
        <Modal title={active.current ? '停止当前推演并带入新文字？' : '替换当前输入？'} close={close}>
          <p className="helper">推演台中的未保存输入会被替换。已保存的推演记录会保留。</p>
          <div className="selected-quote">{short(nextDraft.text, 100)}</div>
          <footer className="modal-actions">
            <button className="ghost" onClick={close}>
              保留原文
            </button>
            <button
              className="primary"
              onClick={() =>
                guard(() => {
                  abortRun()
                  setDraft(nextDraft)
                  setNextDraft(undefined)
                  go('home')
                })
              }
            >
              使用新内容
            </button>
          </footer>
        </Modal>
      )}
      {overlay === 'leave' && leaving && (
        <Modal title="要留下这次推演吗？" close={close}>
          <p className="helper">推演和手动修改还没有保存。离开后将无法从记录中找回。</p>
          <footer className="modal-actions">
            <button className="ghost" onClick={close}>
              取消
            </button>
            <button
              className="secondary"
              onClick={() => {
                close()
                leaving()
              }}
            >
              直接离开
            </button>
            <button
              className="primary"
              onClick={async () => {
                if (entry && (await remember(entry))) {
                  close()
                  leaving()
                }
              }}
            >
              保存并离开
            </button>
          </footer>
        </Modal>
      )}
      {(overlay === 'historyRef' || overlay === 'missing') && refItem && (
        <Modal title={refItem.title} kicker={refItem.caption} close={close}>
          <div className="selected-quote">{refItem.snippet}</div>
          {state.history.some((h) => h.id === refItem.id) ? (
            <footer className="modal-actions">
              <button
                className="secondary"
                onClick={() => openEntry(state.history.find((h) => h.id === refItem.id)!)}
              >
                打开这次复盘 <ArrowRight size={15} />
              </button>
            </footer>
          ) : (
            <p className="help" style={{ marginTop: 12 }}>
              当前资料库中找不到对应原文。这里保留的是推演当时的摘录。
            </p>
          )}
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </>
  )
}
class Boundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <main className="empty">
        <Brand />
        <h2>这页未能正常显示</h2>
        <p>重开后可以从推演记录中继续。</p>
        <button className="secondary" onClick={() => location.reload()}>
          重新载入
        </button>
      </main>
    ) : (
      this.props.children
    )
  }
}
createRoot(document.getElementById('root')!).render(
  <Boundary>
    <App />
  </Boundary>,
)
