import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import os from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import { schemaFor, buildMessages, safeParts, generatedKeys } from './coach'
import { type Review, type LensId, type Match, type Field, type LabValues } from '../shared/types'
import { evidenceOf, validBindings } from '../shared/extract'

const MODEL = 'Qwen3.5-4B-Q4_K_M.gguf'
export const modelReady = (base: string) => {
  try {
    return (
      fs.statSync(path.join(base, 'models', MODEL)).size === 2740937888 &&
      ['runner.exe', 'llama-server.exe', 'llama.dll', 'llama-server-impl.dll'].every((k) =>
        fs.existsSync(path.join(base, 'engine', k)),
      )
    )
  } catch {
    return false
  }
}
async function freePort() {
  const probe = net.createServer()
  return new Promise<number>((resolve, reject) => {
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const port = (probe.address() as net.AddressInfo).port
      probe.close(() => resolve(port))
    })
  })
}
export function readParts(raw: string): Partial<Review> {
  const result: Partial<Review> = {}
  for (const match of raw.matchAll(
    /"(question|alternative|check|rewrite|condition|positive|negative)"\s*:\s*"((?:[^"\\]|\\.)*)"?/g,
  )) {
    try {
      result[match[1] as Field] = JSON.parse('"' + match[2] + '"').trim()
    } catch {}
  }
  return result
}
type Info = { port: number; auth: string; child: ChildProcess }
export class LocalModel {
  private state?: Info
  private idle?: NodeJS.Timeout
  private busy = false
  private closing = false
  constructor(private base: string) {}
  get ready() {
    return modelReady(this.base)
  }
  private async open(signal: AbortSignal): Promise<Info> {
    if (this.closing) throw Error('推理进程正在关闭。')
    if (this.state && this.state.child.exitCode == null) return this.state
    if (!this.ready) throw Error('未检测到完整的本机模型。')
    const port = await freePort()
    signal.throwIfAborted()
    const auth = randomBytes(28).toString('hex')
    const threads = Math.max(2, Math.min(6, Math.floor(os.availableParallelism() / 2)))
    const root = path.join(this.base, 'engine')
    const env: NodeJS.ProcessEnv = {}
    for (const key of [
      'SystemRoot',
      'WINDIR',
      'TEMP',
      'TMP',
      'USERPROFILE',
      'APPDATA',
      'LOCALAPPDATA',
      'SystemDrive',
      'NUMBER_OF_PROCESSORS',
      'PROCESSOR_ARCHITECTURE',
      'PROGRAMDATA',
    ])
      if (process.env[key]) env[key] = process.env[key]
    env.PATH = root + ';' + process.env.SystemRoot + '\\System32'
    env.LLAMA_API_KEY = auth
    const child = spawn(path.join(root, 'runner.exe'), [String(port), String(threads)], {
      cwd: root,
      env,
      windowsHide: true,
      stdio: ['pipe', 'ignore', 'ignore'],
    })
    const state = (this.state = { port, auth, child })
    let ended = false
    const exited = () => {
      ended = true
      if (this.state === state) this.state = undefined
    }
    child.on('error', exited)
    child.on('exit', exited)
    child.stdin?.on('error', () => {})
    const until = Date.now() + 90000
    while (Date.now() < until) {
      signal.throwIfAborted()
      if (ended) throw Error('本机模型启动失败。请检查内存和 engine 目录中的文件。')
      try {
        const res = await fetch('http://127.0.0.1:' + port + '/health', {
          headers: { Authorization: 'Bearer ' + auth },
          signal: AbortSignal.any([signal, AbortSignal.timeout(1600)]),
        })
        const healthy = res.ok
        await res.body?.cancel()
        if (healthy) return state
      } catch {}
      await delay(190, undefined, { signal })
    }
    throw Error('加载本机模型超时，稍后可以重试。')
  }
  private release() {
    clearTimeout(this.idle)
    const old = this.state
    this.state = undefined
    if (old) {
      old.child.stdin?.end('\n')
      const guard = setTimeout(() => {
        if (old.child.exitCode === null) old.child.kill()
      }, 2200)
      guard.unref()
    }
  }
  stop() {
    this.closing = true
    this.release()
  }
  async run(
    opts: { text: string; focus: string; lens: LensId; matches: Match[]; manual?: boolean },
    signal: AbortSignal,
    emit: (fields: Partial<Review>) => void,
  ): Promise<{ parts: Review; bindings: LabValues }> {
    if (this.busy) throw Error('上一次推演还在收尾，请稍后再试。')
    this.busy = true
    clearTimeout(this.idle)
    const combined = AbortSignal.any([signal, AbortSignal.timeout(230000)])
    try {
      const { port, auth } = await this.open(combined)
      emit({})
      const context = evidenceOf(opts.text, opts.focus, opts.lens)
      const payload = {
        model: 'local',
        messages: buildMessages(opts.text, opts.focus, opts.lens, opts.matches, opts.manual),
        stream: true,
        temperature: 0.55,
        top_p: 0.8,
        top_k: 20,
        repeat_penalty: 1.02,
        presence_penalty: 0.45,
        max_tokens: 600,
        chat_template_kwargs: { enable_thinking: false },
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'review', strict: true, schema: schemaFor(opts.lens, context) },
        },
        cache_prompt: true,
      }
      const res = await fetch('http://127.0.0.1:' + port + '/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + auth, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: combined,
      })
      if (!res.ok || !res.body) {
        await res.body?.cancel()
        throw Error('推理服务没有返回结果（' + res.status + '）。可以缩短所选段落后重试。')
      }
      const stream = res.body.getReader()
      const decoder = new TextDecoder()
      let pending = '',
        content = '',
        last = 0
      while (true) {
        const { done, value } = await stream.read()
        if (done) break
        pending += decoder.decode(value, { stream: true })
        const lines = pending.split('\n')
        pending = lines.pop() || ''
        for (const l of lines) {
          if (!l.startsWith('data:')) continue
          const s = l.slice(5).trim()
          if (!s || s === '[DONE]') continue
          const part = JSON.parse(s)
          if (part.error) throw Error('这段材料无法继续推演。请缩短后再试。')
          content += part.choices?.[0]?.delta?.content || ''
          if (Date.now() - last > 105) {
            last = Date.now()
            emit(safeParts(readParts(content), context, opts.lens))
          }
        }
      }
      let answer: Review
      try {
        answer = JSON.parse(content.trim())
      } catch {
        throw Error('本机模型没有写完。可缩小选段后重试，或先用引导模式。')
      }
      if (
        !answer ||
        !generatedKeys(opts.lens, context).every(
          (k) => typeof answer[k] === 'string' && answer[k].trim().length > 1,
        )
      )
        throw Error('推演的内容不完整，请重新生成。')
      const safe = safeParts(answer, context, opts.lens, true) as Review
      emit(safe)
      return { parts: safe, bindings: validBindings(opts.lens, context, answer) }
    } catch (err) {
      this.release()
      if (signal.aborted) throw Error('已停止推演')
      if (combined.aborted) throw Error('推演时间较长，已停止。请选一段短些的文字再试。')
      if (err instanceof Error && /[\u4e00-\u9fff]/.test(err.message)) throw err
      throw Error('本机推理中断了。可以重试，或先用引导模式。')
    } finally {
      this.busy = false
      if (!this.closing)
        this.idle = setTimeout(() => this.release(), os.freemem() < 3 * 1024 ** 3 ? 40_000 : 180_000).unref()
    }
  }
}
