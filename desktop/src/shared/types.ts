export type LensId =
  | 'cause'
  | 'knowledge'
  | 'sample'
  | 'vision'
  | 'binding'
  | 'network'
  | 'selection'
  | 'cost'
  | 'general'
export type Status = 'open' | 'confirmed' | 'changed' | 'unclear'
export type Origin = 'daily' | 'note' | 'history'
export type Judgment = 'yes' | 'no' | 'unsure' | ''
export interface Doc {
  id: string
  title: string
  text: string
  origin: 'daily' | 'note'
  file: string
  date: string
  lens?: LensId
  progress?: string
  record?: string
  concept?: string
}
export interface Match {
  id: string
  title: string
  origin: Origin
  snippet: string
  lens?: LensId
  caption: string
  score: number
}
export interface Candidate {
  id: LensId
  score: number
}
export interface Lookup {
  quotes: Match[]
  lenses: Candidate[]
  semantic: boolean
}
export const fields = ['question', 'alternative', 'check', 'rewrite', 'condition', 'positive', 'negative'] as const
export type Field = (typeof fields)[number]
export type Review = Record<Field, string>
export type Mode = 'ai' | 'example' | 'guide'
export interface Analysis {
  lens: LensId
  mode: Mode
  parts: Review
  matches: Match[]
  semantic: boolean
  duration?: number
  bindings?: LabValues
}
export interface LabValues {
  [key: string]: number | string | boolean
}
export interface Entry {
  id: string
  title: string
  text: string
  focus: string
  file: string
  initial: Judgment
  thought: string
  analysis: Analysis
  status: Status
  evidence: string
  created: number
  updated: number
  revisit: string
  revision: string
  lab: LabValues
  sample?: string
  pinned?: boolean
}
export type Summary = Pick<
  Entry,
  | 'id'
  | 'title'
  | 'focus'
  | 'status'
  | 'evidence'
  | 'created'
  | 'updated'
  | 'revisit'
  | 'pinned'
  | 'sample'
  | 'initial'
  | 'file'
> & { lens: LensId; mode: Mode }
export interface Preferences {
  folder: string
  autoSave: boolean
  recall: boolean
  useDaily: boolean
  shortcut: boolean
}
export interface Overview {
  prefs: Preferences
  docs: Doc[]
  history: Summary[]
  lastSync: number
  folderMessage: string
  engine: boolean
  semantic: boolean
  shortcut: boolean
  version: string
}
export type Stage = 'search' | 'loading' | 'generating' | 'writing'
export interface Job {
  jobId: string
  text: string
  focus: string
  lens?: LensId
  sample?: string
  guide?: boolean
}
export interface Update {
  jobId: string
  stage: Stage
  lookup?: Lookup
  lens?: LensId
  fields?: Partial<Review>
}
export interface Saved {
  id: string
  updated: number
}
export interface Bridge {
  state(): Promise<Overview>
  refresh(): Promise<Overview>
  lookup(query: string, lens?: LensId): Promise<Lookup>
  analyze(job: Job): Promise<Analysis>
  cancel(jobId: string): Promise<void>
  listen(fn: (message: Update) => void): () => void
  receive(fn: (text: string) => void): () => void
  get(id: string): Promise<Entry | null>
  save(entry: Entry): Promise<Saved>
  onExit(entry: Entry, prompt: boolean): boolean
  remove(id: string): Promise<void>
  addDoc(title: string, text: string, file: string, id?: string): Promise<void>
  removeDoc(id: string): Promise<void>
  preferences(next: Partial<Preferences>): Promise<Overview>
  changeFolder(): Promise<Overview | null>
  defaultFolder(): Promise<Overview>
  copy(text: string): Promise<void>
  paste(): Promise<string>
  external(url: string): Promise<void>
  exportFile(entry: Entry, format: 'html' | 'md', includeText: boolean, includeSources: boolean): Promise<boolean>
  readGuide(): Promise<void>
}
declare global {
  interface Window {
    pz: Bridge
  }
}
export const MAX_TEXT = 60000
export const MAX_FOCUS = 520
export const judgments: Record<Judgment, string> = { yes: '能成立', no: '站不住', unsure: '说不准', '': '未判断' }
export const statuses: Record<Status, string> = {
  open: '待验证',
  confirmed: '得到支持',
  changed: '已修正',
  unclear: '仍存疑',
}
export function localDate(date = new Date()) {
  const p = (i: number) => String(i).padStart(2, '0')
  return date.getFullYear() + '-' + p(date.getMonth() + 1) + '-' + p(date.getDate())
}
export function short(text: string, max = 35) {
  const s = text.replace(/\s+/g, ' ').trim()
  return s.length > max ? s.slice(0, max).replace(/[，。；：、,.\s]+$/, '') + '…' : s
}
export const isDue = (s: Pick<Entry, 'status' | 'revisit'>) =>
  (s.status === 'open' || s.status === 'unclear') && !!s.revisit && s.revisit <= localDate()
export function splitPassages(text: string, size = 180): string[] {
  const raw = text.match(/[^。！？!?\n；]+(?:[。！？!?；]+[”」’"』】]*|(?=\n|$))/g) || [text]
  const passages: string[] = []
  for (const row of raw) {
    const t = row.trim()
    if (!t) continue
    let start = 0
    while (t.length - start > size) {
      let end = start + size
      const last = t.slice(start, end).search(/[,，、\s][^,，、\s]*$/)
      if (last > size * 0.66) end = start + last + 1
      passages.push(t.slice(start, end).trim())
      start = end
    }
    if (t.slice(start).trim()) passages.push(t.slice(start).trim())
  }
  return passages.filter(Boolean)
}
export function pickFocus(text: string): string {
  const value = text.trim()
  if (value.length <= 200) return value
  const parts = splitPassages(value, 190)
  let selected = parts[0] || value.slice(0, 160),
    best = -1
  parts.forEach((line, i) => {
    const score =
      (
        line.match(
          /所以|说明|因此|这意味着|证明|一定|肯定|决定|只要|足以|必须|建议|结论|显然|只需|就能|打算|保证|于是|准备|认为|导致|不可能|全部|必然|该不该|意味着|应该|总是|据此/g,
        ) || []
      ).length *
        4 +
      (/[?？]/.test(line) ? 1 : 0) +
      Math.min(1, line.length / 24) +
      (line.length > 155 ? -0.2 : 0) +
      (/[\d%％]/.test(line) ? 1 : 0) +
      (i / parts.length) * 0.4
    if (score > best) {
      best = score
      selected = line
    }
  })
  return selected
}
export const newId = () => crypto.randomUUID()
