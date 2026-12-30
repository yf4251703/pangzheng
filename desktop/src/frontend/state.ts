import type { Entry, Judgment, LabValues, LensId, Update } from '../shared/types'
export interface Draft {
  text: string
  focus: string
  file: string
  lens: LensId | ''
  initial: Judgment
  thought: string
}
export function currentDraft(text = '', file = ''): Draft {
  return { text, file, focus: '', lens: '', initial: '', thought: '' }
}
export type Page = 'home' | 'history' | 'memory' | 'review'
export interface Run {
  id: string
  draft: Draft
  values: LabValues
  update: Update
  started: number
  sample?: string
  error?: string
}
export const asDraft = (e: Entry): Draft => ({
  text: e.text,
  file: e.file,
  focus: e.focus,
  lens: '',
  initial: e.initial,
  thought: e.thought,
})
