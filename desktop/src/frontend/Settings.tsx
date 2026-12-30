import React, { useState } from 'react'
import { FolderOpen, RotateCcw, BookOpenText, Cpu, ArrowUpRight, ChevronRight } from 'lucide-react'
import type { Overview, Preferences, Entry } from '../shared/types'
import { Modal, Switch, message, ResolvedCheck } from './widgets'
export function Settings({
  state,
  close,
  update,
  initial = 'use',
}: {
  initial?: 'use' | 'about'
  state: Overview
  close: () => void
  update: (s: Overview) => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [tab, changeTab] = useState<'use' | 'about'>(initial)
  const action = async (p: Promise<Overview | null>) => {
    try {
      setError('')
      setBusy(true)
      const next = await p
      if (next) update(next)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  const item = (key: Exclude<keyof Preferences, 'folder'>, title: string, info: React.ReactNode) => (
    <div className="setting-line">
      <div>
        <b>{title}</b>
        <p className="help">{info}</p>
      </div>
      <Switch
        checked={state.prefs[key]}
        label={title}
        change={(v) => {
          if (!busy) void action(window.pz.preferences({ [key]: v }))
        }}
      />
    </div>
  )
  return (
    <Modal title="设置" close={close} wide="590px" className="settings-modal">
      <div className="segmented tabs">
        <button onClick={() => changeTab('use')} aria-pressed={tab === 'use'}>
          使用偏好
        </button>
        <button onClick={() => changeTab('about')} aria-pressed={tab === 'about'}>
          本机 AI 与数据
        </button>
      </div>
      {tab === 'use' ? (
        <>
          {item(
            'shortcut',
            '快捷唤起',
            <>
              复制文字后按 <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>P</kbd> 带入旁证。仅在按下快捷键时读取。
              {state.prefs.shortcut && !state.shortcut && (
                <span className="warn"> 快捷键未注册，可尝试重新开启。</span>
              )}
            </>,
          )}
          {item(
            'autoSave',
            '自动保存推演',
            '只保存完成的推演。内置示例需要手动保存，尚未提交的输入会在退出时丢弃。',
          )}
          {item(
            'recall',
            '参考过去的复盘',
            '查询标为「得到支持」或「已修正」的记录，只引用你填写的实际结果。示例不参与。',
          )}
          {item(
            'useDaily',
            '接入每日阅读',
            '默认使用随附示例。选定自己的目录后，只读取最新的 200 篇编号 Markdown 文章和学习记录，不改动原文。',
          )}
          <div className="setting-folder">
            <p className="help">{state.prefs.folder}</p>
            <div>
              <button className="text-btn accent" onClick={() => action(window.pz.changeFolder())}>
                <FolderOpen size={15} />
                选择目录
              </button>
              <button className="text-btn" onClick={() => action(window.pz.defaultFolder())}>
                <RotateCcw size={14} />
                恢复默认
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="engine-box">
            <div>
              <Cpu size={20} />
              <b>本机推理</b>
            </div>
            <p>
              <span className={'dot ' + (state.engine ? 'on' : '')} />
              Qwen3.5-4B · Q4_K_M <span>{state.engine ? '可用' : '未就绪'}</span>
            </p>
            <p>
              <span className={'dot ' + (state.semantic ? 'on' : '')} />
              BGE-small-zh-v1.5 <span>{state.semantic ? '语义检索' : '文本匹配'}</span>
            </p>
          </div>
          <p className="settings-copy">
            {!state.engine && '如需本机生成，请在解压目录运行「安装本机模型.cmd」，完成后重启旁证。'}
            推演使用本机 CPU。初次推演会加载模型，闲置约 3
            分钟后释放，内存不足时会提前释放。关闭窗口会退出应用，并释放快捷键与模型进程。
          </p>
          <h3>哪些内容会被使用？</h3>
          <p className="settings-copy">
            选段、相邻上下文和少量相关摘录用于本机推演。长文只精读选段附近的内容。你的初判不会交给模型。软件不会在后台扫描剪贴板、桌面或其他工程。
          </p>
          <p className="settings-copy">
            笔记与推演记录保存在当前 Windows
            账户的应用数据目录，可在各自页面删除。导出的文件可以在应用外读取。原文中的外部链接由你主动点击后在浏览器打开。
          </p>
          <h3>如何读结果？</h3>
          <p className="settings-copy">
            模型可能理解错上下文或算错数字。引文是思路来源，推演和实验结果需要拿实际证据核对。示例是预先编写的演示，使用“重新推演”可调用本机模型。
          </p>
        </>
      )}
      {error && (
        <p className="help warn" role="alert">
          {error}
        </p>
      )}
      <div className="settings-foot">
        <button className="text-btn" onClick={() => window.pz.readGuide().catch((e) => setError(message(e)))}>
          <BookOpenText size={15} />
          使用说明
          <ArrowUpRight size={13} />
        </button>
        <span>旁证　v{state.version}</span>
      </div>
    </Modal>
  )
}
export function ExportDialog({ entry, close, done }: { entry: Entry; close: () => void; done: () => void }) {
  const [format, setFormat] = useState<'html' | 'md'>('html')
  const [full, setFull] = useState(false)
  const [source, setSource] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const save = async () => {
    try {
      setLoading(true)
      setError('')
      if (await window.pz.exportFile(entry, format, full, source)) done()
    } catch (e) {
      setError(message(e))
    } finally {
      setLoading(false)
    }
  }
  return (
    <Modal title="导出这次推演" close={close} wide="510px">
      <div className="segmented">
        <button aria-pressed={format === 'html'} onClick={() => setFormat('html')}>
          互动 HTML
        </button>
        <button aria-pressed={format === 'md'} onClick={() => setFormat('md')}>
          Markdown
        </button>
      </div>
      <p className="help export-tip">
        {format === 'html'
          ? '单个离线文件。在浏览器中打开，仍可调整条件、试算和打印。'
          : '纯文稿，包含选句、追问、验证方法、两个分支与修订稿。'}
      </p>
      {entry.text !== entry.focus && (
        <ResolvedCheck checked={full} toggle={setFull}>
          附上完整原文
        </ResolvedCheck>
      )}
      {entry.analysis.matches.some((r) => r.origin !== 'history') && (
        <ResolvedCheck checked={source} toggle={setSource}>
          附上资料标题和关联摘录
        </ResolvedCheck>
      )}
      <p className="help export-tip">
        默认只摘录选句，初判和复盘记录不随附。结果中可能写有原文或相关笔记的细节，分享前请先检查。
      </p>
      {error && <p className="help warn">{error}</p>}
      <footer className="modal-actions">
        <button className="ghost" onClick={close}>
          取消
        </button>
        <button className="primary" disabled={loading} onClick={save}>
          选择保存位置 <ChevronRight size={15} />
        </button>
      </footer>
    </Modal>
  )
}
