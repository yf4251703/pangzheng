import { unzipSync } from 'fflate'
import { MAX_TEXT } from '../shared/types'

export const accept = '.txt,.md,.markdown,.docx,.pdf,.csv,.json,.text,.log'
export function validText(text: string) {
  const value = text
    .replace(/\r\n?/g, '\n')
    .replace(/\u0000/g, '')
    .trim()
  if (!value) throw Error('没有读到正文。扫描件需要先转成文字。')
  if (value.length > MAX_TEXT) throw Error('内容超过 6 万字，请分段放入。当前文稿未被替换。')
  return value
}
export async function documentText(file: File) {
  if (!file || file.size > 18 * 1024 * 1024) throw Error('请选择 18 MB 以内的文件。')
  const ext = '.' + file.name.split('.').pop()!.toLowerCase()
  if (!accept.split(',').includes(ext))
    throw Error('支持 TXT、Markdown、DOCX、带文字的 PDF、CSV、JSON 和日志文件。')
  const data = new Uint8Array(await file.arrayBuffer())
  if (ext === '.docx') {
    let content: Uint8Array
    try {
      const docs = unzipSync(data, {
        filter: (f) => f.name === 'word/document.xml' && f.originalSize < 16 * 1024 * 1024,
      })
      content = docs['word/document.xml']
      if (!content) throw Error()
    } catch {
      throw Error('无法读取这个 DOCX。请确认文件未加密且正文没有超限。')
    }
    const xml = new DOMParser().parseFromString(new TextDecoder().decode(content), 'application/xml')
    const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
    const paras = Array.from(xml.getElementsByTagNameNS(ns, 'p'))
    return validText(
      paras
        .map((p) =>
          Array.from(p.getElementsByTagNameNS(ns, 't'))
            .map((r) => r.textContent)
            .join(''),
        )
        .join('\n'),
    )
  }
  if (ext === '.pdf') {
    const pdf = await import('pdfjs-dist')
    pdf.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.mjs', document.baseURI).href
    const task = pdf.getDocument({
      data,
      isEvalSupported: false,
      disableFontFace: true,
      useSystemFonts: false,
      stopAtErrors: false,
      verbosity: 0,
    })
    task.onPassword = () => {
      void task.destroy()
    }
    try {
      const doc = await task.promise
      if (doc.numPages > 180) throw Error('PDF 超过 180 页，请先选取相关的几页。')
      let result = ''
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const items = (await page.getTextContent()).items
        result += items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : '') : '')).join('') + '\n'
        page.cleanup()
        if (result.length > MAX_TEXT + 100) break
      }
      return validText(result)
    } catch (e) {
      if (e instanceof Error && /超过|正文/.test(e.message)) throw e
      throw Error('这份 PDF 无法读取。请用未加密且可选中文字的版本。')
    } finally {
      await task.destroy().catch(() => {})
    }
  }
  let content: string
  if (data[0] === 255 && data[1] === 254) content = new TextDecoder('utf-16le').decode(data)
  else if (data[0] === 254 && data[1] === 255) content = new TextDecoder('utf-16be').decode(data)
  else {
    try {
      content = new TextDecoder('utf-8', { fatal: true }).decode(data)
    } catch {
      content = new TextDecoder('gb18030').decode(data)
    }
  }
  return validText(content)
}
