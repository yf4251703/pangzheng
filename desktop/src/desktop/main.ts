import {
  app,
  BrowserWindow,
  Menu,
  clipboard,
  dialog,
  globalShortcut,
  ipcMain,
  safeStorage,
  shell,
  session,
  screen,
} from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { Services } from '../core/service'
import { Vault } from '../core/store'
import { makeHTML, makeMarkdown } from '../core/export'
import {
  MAX_TEXT,
  type Preferences,
  type Overview,
  type Job,
  type LensId,
  type Entry,
  localDate,
} from '../shared/types'
import { isLens } from '../shared/lenses'

const packaged = app.isPackaged
const root = packaged ? path.resolve(process.resourcesPath, '../..') : path.resolve(__dirname, '../portable')
const indexFile = path.join(__dirname, 'index.html')
const url = pathToFileURL(indexFile).href
const testDir = process.env.PZ_TEST_HOME
// Development and regression runs never access the user's reading directory.
const folder = testDir
  ? process.env.PZ_TEST_READING || ''
  : path.join(root, '示例阅读')
app.setName('旁证')
app.setAppUserModelId('local.pangzheng.desktop')
const home = testDir || path.join(app.getPath('appData'), 'Pangzheng')
fs.mkdirSync(home, { recursive: true })
app.setPath('userData', home)
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('disable-component-update')
app.commandLine.appendSwitch('no-default-browser-check')
app.commandLine.appendSwitch('disable-domain-reliability')
app.commandLine.appendSwitch(
  'disable-features',
  'MediaRouter,OptimizationHints,Translate,AutofillServerCommunication',
)
const shortcut = 'Control+Alt+P'
let win: BrowserWindow | undefined
let service: Services | undefined
let registered = false
function bringUp() {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}
function configureShortcut(allow: boolean) {
  if (registered) globalShortcut.unregister(shortcut)
  registered = false
  if (!allow || testDir) return
  try {
    registered = globalShortcut.register(shortcut, async () => {
      bringUp()
      const data = await clipboard.readText().catch(() => '')
      win?.webContents.send('pz:incoming', data.slice(0, MAX_TEXT + 1))
    })
  } catch {}
}
function register(svc: Services) {
  const db = svc.db
  const state = (): Overview => ({
    prefs: db.prefs,
    docs: db.docs,
    history: db.history,
    lastSync: db.lastSync,
    folderMessage: db.message,
    semantic: svc.recall.encoder.available,
    engine: svc.model.ready,
    version: app.getVersion(),
    shortcut: registered,
  })
  function handle(name: string, fn: (...args: any[]) => any) {
    ipcMain.handle('pz:' + name, (ev, ...args) => {
      if (
        !win ||
        ev.sender !== win.webContents ||
        ev.senderFrame !== win.webContents.mainFrame ||
        ev.senderFrame?.url !== url
      )
        throw Error('来源不正确')
      return fn(...args)
    })
  }
  handle('state', state)
  handle('refresh', () => {
    db.refresh()
    svc.reindex()
    return state()
  })
  handle('lookup', (q: string, chosen?: LensId) => svc.preview(q, chosen && isLens(chosen) ? chosen : undefined))
  handle('analyze', (job: Job) => svc.run(job, (u) => win?.webContents.send('pz:stream', u)))
  handle('cancel', (id: string) => svc.cancel(id))
  handle('get', (id: string) => db.get(id))
  const persist = (e: Entry) => {
    if (!isLens(e.analysis?.lens)) throw Error('请选择可用的检查角度。')
    const prev = db.history.find((h) => h.id === e.id)
    const result = db.save(e)
    if (!prev || prev.evidence !== e.evidence || prev.status !== e.status) svc.reindex()
    return result
  }
  handle('save', persist)
  // beforeunload cannot await an asynchronous IPC acknowledgement.
  ipcMain.on('pz:onExit', (ev, e: Entry, prompt: boolean) => {
    if (
      !win ||
      ev.sender !== win.webContents ||
      ev.senderFrame !== win.webContents.mainFrame ||
      ev.senderFrame?.url !== url
    ) {
      ev.returnValue = false
      return
    }
    try {
      if (prompt) {
        const choice = testDir
          ? 2
          : dialog.showMessageBoxSync(win, {
              type: 'question',
              title: '旁证',
              message: '这次推演还没保存',
              detail: '退出后无法找回这次推演和手动修改。',
              buttons: ['继续编辑', '保存并退出', '不保存并退出'],
              defaultId: 0,
              cancelId: 0,
            })
        if (choice !== 1) {
          ev.returnValue = choice === 2
          return
        }
      }
      persist(e)
      ev.returnValue = true
    } catch {
      ev.returnValue = testDir
        ? true
        : dialog.showMessageBoxSync(win, {
            type: 'warning',
            title: '旁证',
            message: '无法保存最后的修改',
            detail: '可以先返回应用，复制修订稿。',
            buttons: ['返回', '仍然退出'],
            defaultId: 0,
            cancelId: 0,
          }) === 1
    }
  })
  handle('remove', (id: string) => {
    db.remove(id, 'entry')
    svc.reindex(true)
  })
  handle('addDoc', (title: string, text: string, name: string, id?: string) => {
    db.addNote(title, text, name, id)
    svc.reindex(!!id)
  })
  handle('removeDoc', (id: string) => {
    db.remove(id, 'note')
    svc.reindex(true)
  })
  handle('preferences', (next: Partial<Preferences>) => {
    const changes: Partial<Preferences> = {}
    for (const key of ['autoSave', 'recall', 'useDaily', 'shortcut'] as const)
      if (typeof next[key] === 'boolean') changes[key] = next[key]
    db.setPrefs(changes)
    if ('shortcut' in changes) configureShortcut(db.prefs.shortcut)
    svc.reindex(true)
    return state()
  })
  handle('changeFolder', async () => {
    const result = await dialog.showOpenDialog(win!, {
      title: '选择包含编号 Markdown 文章的目录',
      defaultPath: db.prefs.folder,
      properties: ['openDirectory'],
    })
    if (result.canceled || !result.filePaths[0]) return null
    db.setPrefs({ folder: result.filePaths[0], useDaily: true })
    svc.reindex(true)
    return state()
  })
  handle('defaultFolder', () => {
    db.setPrefs({ folder, useDaily: true })
    svc.reindex(true)
    return state()
  })
  handle('copy', (text: string) => clipboard.writeText(text.slice(0, MAX_TEXT * 2)))
  handle('paste', async () => (await clipboard.readText()).slice(0, MAX_TEXT + 1))
  handle('external', async (raw: string) => {
    const target = new URL(raw)
    if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password || raw.length > 2048)
      throw Error('此链接不支持直接打开。')
    await shell.openExternal(target.href)
  })
  handle('readGuide', async () => {
    const tip = await shell.openPath(path.join(root, '使用说明.txt'))
    if (tip) throw Error('无法打开使用说明。')
  })
  handle('exportFile', async (e: Entry, format: string, includeText: boolean, includeSources: boolean) => {
    if (!['html', 'md'].includes(format) || !isLens(e.analysis?.lens)) throw Error('不支持的格式')
    const name =
      e.title
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
        .slice(0, 32)
        .trim() || '推演'
    const result = await dialog.showSaveDialog(win!, {
      title: '导出推演',
      defaultPath: path.join(app.getPath('documents'), '旁证-' + name + '-' + localDate() + '.' + format),
      filters: [{ name: format === 'html' ? '离线互动文件' : 'Markdown 文稿', extensions: [format] }],
    })
    if (result.canceled || !result.filePath) return false
    if (!result.filePath.toLowerCase().endsWith('.' + format)) throw Error('请保留 .' + format + ' 扩展名。')
    const content =
      format === 'html'
        ? makeHTML(e, __dirname, includeText, includeSources)
        : makeMarkdown(e, includeText, includeSources)
    await fs.promises.writeFile(result.filePath, content, { encoding: 'utf8' })
    return true
  })
}
async function launch() {
  Menu.setApplicationMenu(null)
  session.defaultSession.setPermissionRequestHandler((_web, _permission, cb) => cb(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] },
    (_d, cb) => cb({ cancel: true }),
  )
  if (!safeStorage.isEncryptionAvailable())
    throw Error('当前 Windows 用户无法使用本机存储保护，请重新登录后再试。')
  const db = new Vault(path.join(home, 'workspace.sqlite3'), folder, {
    encode: (s) => safeStorage.encryptString(s),
    decode: (b) => safeStorage.decryptString(b),
  })
  const svc = (service = new Services(
    db,
    root,
    packaged ? path.join(process.resourcesPath, 'node_modules', 'onnxruntime-node') : undefined,
  ))
  register(svc)
  configureShortcut(db.prefs.shortcut)

  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  const w = Math.min(1400, Math.max(960, Math.round(width * 0.87)))
  const h = Math.min(990, Math.max(705, Math.round(height * 0.91)))
  win = new BrowserWindow({
    width: Math.min(w, width),
    height: Math.min(h, height),
    minWidth: Math.min(width, 780),
    minHeight: Math.min(height, 590),
    center: true,
    show: false,
    autoHideMenuBar: true,
    title: '旁证',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#f9f8f3', symbolColor: '#364542', height: 58 },
    backgroundColor: '#f9f8f3',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      webviewTag: false,
      devTools: !packaged || !!testDir,
      backgroundThrottling: true,
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e, location) => {
    if (location !== url) e.preventDefault()
  })
  win.webContents.on('will-attach-webview', (e) => e.preventDefault())
  win.webContents.on('before-input-event', (ev, k) => {
    if (k.type !== 'keyDown' || !k.control || !win) return
    if (k.key === '0') {
      win.webContents.zoomFactor = 1
      ev.preventDefault()
    }
    if (k.key === '=' || k.key === '+' || k.key === '-') {
      const x = win.webContents.zoomFactor + (k.key === '-' ? -0.1 : 0.1)
      win.webContents.zoomFactor = Math.min(1.6, Math.max(0.75, x))
      ev.preventDefault()
    }
  })
  win.once('ready-to-show', () => {
    if (!testDir) bringUp()
    else win?.showInactive()
  })
  win.on('closed', () => {
    win = undefined
  })
  win.webContents.on('render-process-gone', (_e, detail) => {
    if (!win || detail.reason === 'clean-exit') return
    const result = dialog.showMessageBoxSync({
      type: 'warning',
      title: '旁证',
      message: '页面意外中断。已保存的记录仍在本机。',
      buttons: ['重新打开', '退出'],
    })
    if (result === 0) win.reload()
    else app.quit()
  })
  await win.loadFile(indexFile)
  void svc.recall.warm().catch(() => {})
}
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', bringUp)
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => {
    globalShortcut.unregisterAll()
    service?.stop()
  })
  app
    .whenReady()
    .then(launch)
    .catch((err) => {
      const hint = String(err?.message || '')
      if (testDir) {
        console.error('Startup failed', hint)
        app.exit(1)
        return
      }
      dialog.showErrorBox(
        '旁证没有正常启动',
        '请检查应用目录和当前 Windows 账户。已保存的数据不会被覆盖。\n' + hint.slice(0, 160),
      )
      app.quit()
    })
}
