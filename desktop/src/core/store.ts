import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'
import {
  localDate,
  MAX_TEXT,
  type Doc,
  type Summary,
  type Entry,
  type Preferences,
  type Origin,
  type LensId,
} from '../shared/types'
import { lensList } from '../shared/lenses'

type Codec = { encode(t: string): Buffer; decode(b: Buffer): string }
export const plainCodec: Codec = { encode: (s) => Buffer.from(s, 'utf8'), decode: (b) => b.toString('utf8') }

export function plainText(text: string) {
  return text
    .replace(/!\[.*?\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|\.\/)[^)]+\)/g, '$1')
    .replace(/^#+\s*|^>\s?|^[-*]\s+/gm, '')
    .replace(/\*\*|__|~~|['\x60]{3}/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
}
function knownLens(filename: string, record: string): LensId | undefined {
  const val = filename + ' ' + record
  return lensList.find((l) => l.id !== 'general' && (val.includes(l.name) || val.includes(l.principle)))?.id
}
function readSmall(p: string, max: number) {
  const s = fs.lstatSync(p)
  if (!s.isFile() || s.isSymbolicLink() || s.size > max) return ''
  return fs
    .readFileSync(p, 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
}
export function loadReading(folder: string): { docs: Doc[]; message: string } {
  if (!folder) return { docs: [], message: '还没有选定阅读目录' }
  let filenames: string[]
  try {
    filenames = fs
      .readdirSync(folder, { withFileTypes: true })
      .filter((f) => f.isFile() && !f.isSymbolicLink() && /^\d{1,5}[-_、. ].+\.md$/i.test(f.name))
      .map((f) => f.name)
      .sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true }))
      .reverse()
  } catch {
    return { docs: [], message: '没有找到阅读目录。可以在设置里重新选择。' }
  }
  let records: string[] = []
  try {
    records = readSmall(path.join(folder, '学习记录.md'), 2 * 1024 * 1024)
      .split('\n')
      .filter((l) => /^\|\s*\d{4}-\d\d-\d\d/.test(l))
  } catch {}
  const docs: Doc[] = []
  let skipped = Math.max(0, filenames.length - 200)
  for (const file of filenames.slice(0, 200)) {
    try {
      const text = readSmall(path.join(folder, file), 256 * 1024).trim()
      if (!text || text.length > MAX_TEXT) {
        skipped++
        continue
      }
      const row =
        records
          .find((r) => r.includes('./' + file + ')'))
          ?.split('|')
          .map((s) => s.trim()) || []
      const m = row[5] || ''
      const progress = !m
        ? '未记录'
        : m.includes('待作答')
          ? '待作答'
          : /均独立|全部独立|全都独立|独立答对\s*3/.test(m)
            ? '独立答对'
            : m.includes('提示')
              ? '用过提示'
              : '已有作答'
      const title = text.match(/^#\s+(.+?)\s*$/m)?.[1] || file.replace(/\.md$/i, '')
      const id = 'daily-' + createHash('sha256').update(path.resolve(folder, file)).digest('hex').slice(0, 20)
      const date = row[1] || localDate(fs.statSync(path.join(folder, file)).mtime)
      const concept = file.replace(/^\d{1,5}[-_、. ]+|\.md$/gi, '')
      docs.push({
        id,
        title,
        origin: 'daily',
        file,
        text,
        date,
        progress,
        record: m,
        concept,
        lens: knownLens(file, row[3] || ''),
      })
    } catch {
      skipped++
    }
  }
  const message = skipped
    ? '已跳过 ' + skipped + ' 篇超限或无法读取的文稿'
    : docs.length
      ? ''
      : '目录里还没有带编号的 Markdown 文章'
  return { docs, message }
}
export function summary(e: Entry): Summary {
  const { id, title, focus, file, status, evidence, created, updated, revisit, pinned, sample, initial } = e
  return {
    id,
    title,
    focus,
    file,
    status,
    evidence,
    created,
    updated,
    revisit,
    pinned,
    sample,
    initial,
    lens: e.analysis.lens,
    mode: e.analysis.mode,
  }
}
export interface Passage {
  id: string
  origin: Origin
  title: string
  lens?: LensId
  text: string
  // The full query can help identify a prior case, but only user-written evidence is quoted.
  search?: string
  caption: string
}
export class Vault {
  db: DatabaseSync
  history: Summary[] = []
  notes: Doc[] = []
  daily: Doc[] = []
  prefs: Preferences
  lastSync = 0
  message = ''
  constructor(
    public file: string,
    public folder: string,
    private codec: Codec = plainCodec,
  ) {
    this.db = new DatabaseSync(file)
    this.db.exec(
      'PRAGMA secure_delete = ON; PRAGMA busy_timeout = 4000; CREATE TABLE IF NOT EXISTS vault (key TEXT PRIMARY KEY, kind TEXT NOT NULL, updated INTEGER NOT NULL, data BLOB NOT NULL);',
    )
    this.prefs = {
      folder,
      autoSave: true,
      recall: true,
      useDaily: true,
      shortcut: true,
      ...this.read<Preferences>('preferences'),
    }
    this.history = this.list<Entry>('entry').map(summary)
    this.notes = this.list<Doc>('note')
    this.refresh()
  }
  read<T>(key: string): T | null {
    const row = this.db.prepare('SELECT data FROM vault WHERE key=?').get(key)
    return row ? JSON.parse(this.codec.decode(Buffer.from(row.data as Uint8Array))) : null
  }
  private list<T>(kind: string): T[] {
    const rows = this.db.prepare('SELECT data FROM vault WHERE kind=? ORDER BY updated DESC').all(kind)
    return rows.map((r) => JSON.parse(this.codec.decode(Buffer.from(r.data as Uint8Array))))
  }
  private write(key: string, kind: string, obj: unknown) {
    this.db
      .prepare('INSERT OR REPLACE INTO vault (key,kind,updated,data) VALUES (?,?,?,?)')
      .run(key, kind, Date.now(), this.codec.encode(JSON.stringify(obj)))
  }
  refresh() {
    const { docs, message } = this.prefs.useDaily
      ? loadReading(this.prefs.folder)
      : { docs: [], message: '已暂停读取' }
    this.daily = docs
    this.message = message
    this.lastSync = Date.now()
  }
  setPrefs(p: Partial<Preferences>) {
    const next = { ...this.prefs, ...p }
    this.write('preferences', 'pref', next)
    this.prefs = next
    this.refresh()
  }
  get docs() {
    return [...this.notes, ...this.daily]
  }
  addNote(title: string, text: string, file: string, id?: string) {
    if (!title.trim() || !text.trim() || text.length > MAX_TEXT) throw Error('请检查标题与正文长度。')
    if (id && !this.notes.some((n) => n.id === id)) throw Error('找不到这条资料。')
    const note: Doc = {
      id: id || 'note-' + randomUUID(),
      title: title.trim().slice(0, 120),
      text: text.trim(),
      origin: 'note',
      file: file.slice(0, 255),
      date: localDate(),
    }
    this.write(note.id, 'note', note)
    this.notes = [note, ...this.notes.filter((n) => n.id !== note.id)]
    return note
  }
  remove(key: string, kind: 'entry' | 'note') {
    this.db.prepare('DELETE FROM vault WHERE key=? AND kind=?').run(key, kind)
    if (kind === 'note') this.notes = this.notes.filter((n) => n.id !== key)
    else this.history = this.history.filter((h) => h.id !== key)
  }
  save(e: Entry) {
    if (
      !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(e.id) ||
      !e.text.trim() ||
      e.text.length > MAX_TEXT ||
      !e.text.includes(e.focus) ||
      !e.analysis?.parts ||
      JSON.stringify(e).length > 140000
    )
      throw Error('这次推演的内容或长度不符合保存条件。')
    const updated = Date.now()
    const saved = { ...e, updated }
    this.write(e.id, 'entry', saved)
    this.history = [summary(saved), ...this.history.filter((h) => h.id !== e.id)]
    return { id: e.id, updated }
  }
  get(id: string): Entry | null {
    if (!this.history.some((h) => h.id === id)) return null
    return this.read<Entry>(id)
  }
  passages(): Passage[] {
    const items: Passage[] = []
    for (const doc of this.docs) {
      const header = doc.origin === 'daily' ? '每日阅读 · ' + doc.concept : '我的资料 · ' + doc.date
      const content = plainText(doc.text.split(/\n##\s*(三道自测|自测题|随读练习)/)[0])
      const p = content
        .split(/\n+/)
        .map((a) => a.trim())
        .filter((a) => a.length > 12 && !a.includes('认知边界 · 第') && !/^https?:/.test(a))
      if (!p.length) p.push(content)
      for (const line of p) {
        for (let i = 0; i < line.length; i += 190) {
          const text = line.slice(i, i + 190).trim()
          if (text.length > 3)
            items.push({ id: doc.id, origin: doc.origin, title: doc.title, lens: doc.lens, text, caption: header })
        }
      }
    }
    if (this.prefs.recall) {
      for (const h of this.history) {
        if (h.sample || !['changed', 'confirmed'].includes(h.status) || !h.evidence.trim()) continue
        items.push({
          id: h.id,
          origin: 'history',
          title: h.title,
          lens: h.lens,
          text: h.evidence.slice(0, 220),
          search: h.focus.slice(0, 88) + ' ' + h.evidence.slice(0, 102),
          caption: '我的复盘 · ' + localDate(new Date(h.updated)),
        })
      }
    }
    return items
  }
  close() {
    this.db.close()
  }
}
