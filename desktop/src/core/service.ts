import path from 'node:path'
import { Vault } from './store'
import { safeParts } from './coach'
import { searchOf, evidenceOf, validBindings } from '../shared/extract'
import { Encoder, Recall } from './recall'
import { LocalModel } from './model'
import { examples } from '../shared/examples'
import { isLens, lenses } from '../shared/lenses'
import {
  MAX_FOCUS,
  type Review,
  type LensId,
  MAX_TEXT,
  type Job,
  type Analysis,
  type Update,
} from '../shared/types'
export class Services {
  recall: Recall
  model: LocalModel
  current?: { id: string; abort: AbortController; finished: Promise<unknown> }
  constructor(
    public db: Vault,
    root: string,
    runtime?: string,
  ) {
    this.model = new LocalModel(root)
    this.recall = new Recall(new Encoder(path.join(root, 'models'), runtime))
    this.reindex()
  }
  reindex(clear = false) {
    if (clear) this.recall.encoder.clear()
    this.recall.index(this.db.passages())
  }
  async preview(text: string, selected?: LensId) {
    return this.recall.find(text.slice(0, 480), selected)
  }
  cancel(id: string) {
    if (this.current?.id === id) this.current.abort.abort()
  }
  async run(job: Job, send: (u: Update) => void): Promise<Analysis> {
    if (this.current) {
      this.current.abort.abort()
      await this.current.finished.catch(() => {})
    }
    const abort = new AbortController()
    const task = this.doAnalysis(job, send, abort.signal)
    const active = { id: job.jobId, abort, finished: task }
    this.current = active
    try {
      return await task
    } finally {
      if (this.current === active) this.current = undefined
    }
  }
  private async doAnalysis(job: Job, send: (u: Update) => void, signal: AbortSignal): Promise<Analysis> {
    const t0 = Date.now()
    const { jobId, text, focus } = job
    if (
      !text.trim() ||
      !focus.trim() ||
      text.length > MAX_TEXT ||
      focus.length > MAX_FOCUS ||
      !text.includes(focus)
    )
      throw Error('请选择原文中的一句话，最多 ' + MAX_FOCUS + ' 个字。')
    if (job.lens && !isLens(job.lens)) throw Error('请重新选择检查角度。')
    const sample = examples.find((e) => e.id === job.sample && e.text === text && e.focus === focus)
    const chosen = job.lens || sample?.lens
    send({ jobId, stage: 'search' })
    const query = searchOf(text, focus)
    const lookup = await this.recall.find(query, chosen, signal)
    signal.throwIfAborted()
    const lens = chosen || lookup.lenses[0]?.id || 'general'
    const result = { lens, matches: lookup.quotes, semantic: lookup.semantic }
    send({ jobId, stage: 'loading', lookup, lens })
    if (sample && !job.guide && lens === sample.lens) return { ...result, mode: 'example', parts: sample.answer }
    if (job.guide) {
      const context = evidenceOf(text, focus, lens)
      return {
        ...result,
        mode: 'guide',
        bindings: validBindings(lens, context, {}),
        parts: safeParts(lenses[lens].guide, context, lens, true) as Review,
      }
    }
    const { parts, bindings } = await this.model.run(
      { text, focus, lens, matches: lookup.quotes, manual: !!chosen },
      signal,
      (fields) => {
        if (!signal.aborted) send({ jobId, stage: fields.rewrite ? 'writing' : 'generating', lens, fields })
      },
    )
    return { ...result, mode: 'ai', parts, bindings, duration: Date.now() - t0 }
  }
  stop() {
    this.current?.abort.abort()
    this.model.stop()
    this.db.close()
  }
}
