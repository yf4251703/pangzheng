import { contextBridge, ipcRenderer } from 'electron'
import type { Bridge } from '../shared/types'
const invoke = (op: string, ...args: unknown[]) => ipcRenderer.invoke('pz:' + op, ...args)
function on<T>(channel: string, fn: (value: T) => void) {
  const cb = (_: unknown, v: T) => fn(v)
  ipcRenderer.on(channel, cb)
  return () => {
    ipcRenderer.removeListener(channel, cb)
  }
}
const bridge: Bridge = {
  state: () => invoke('state'),
  refresh: () => invoke('refresh'),
  lookup: (q, lens) => invoke('lookup', q, lens),
  analyze: (job) => invoke('analyze', job),
  cancel: (id) => invoke('cancel', id),
  listen: (fn) => on('pz:stream', fn),
  receive: (fn) => on('pz:incoming', fn),
  get: (id) => invoke('get', id),
  save: (e) => invoke('save', e),
  onExit: (e, prompt) => ipcRenderer.sendSync('pz:onExit', e, prompt),
  remove: (id) => invoke('remove', id),
  addDoc: (title, text, file, id) => invoke('addDoc', title, text, file, id),
  removeDoc: (id) => invoke('removeDoc', id),
  preferences: (settings) => invoke('preferences', settings),
  changeFolder: () => invoke('changeFolder'),
  defaultFolder: () => invoke('defaultFolder'),
  copy: (text) => invoke('copy', text),
  paste: () => invoke('paste'),
  external: (url) => invoke('external', url),
  exportFile: (e, f, inc, src) => invoke('exportFile', e, f, inc, src),
  readGuide: () => invoke('readGuide'),
}
contextBridge.exposeInMainWorld('pz', bridge)
