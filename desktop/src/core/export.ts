import fs from 'node:fs'
import path from 'node:path'
import { localDate, type Entry } from '../shared/types'
import { lenses } from '../shared/lenses'
import { compareReaders, nice } from '../shared/labMath'
import { readAudit, describeCount } from '../shared/audit'
function escapeHtml(s: string) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}
function quotePlain(s: string) {
  // Keep imported HTML, image tags and headings in the document as literal text.
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/([\\\x60*_[\]~|!])/g, '\\$1')
}
function block(s: string) {
  return quotePlain(s)
    .split('\n')
    .map((l) => '> ' + l)
    .join('\n')
}
export function makePortable(entry: Entry, includeText = false, includeSources = false) {
  // A share contains neither the private draft nor the review log by default.
  return {
    title: entry.title,
    date: localDate(new Date(entry.created)),
    text: includeText ? entry.text : entry.focus,
    focus: entry.focus,
    lab: entry.lab,
    lens: entry.analysis.lens,
    mode: entry.analysis.mode,
    parts: { ...entry.analysis.parts, rewrite: entry.revision },
    refs: includeSources
      ? entry.analysis.matches
          .filter((r) => r.origin !== 'history')
          .map((r) => ({ title: r.title, caption: r.caption, snippet: r.snippet }))
      : [],
  }
}
export type Portable = ReturnType<typeof makePortable>
export function makeHTML(e: Entry, assets: string, includeText: boolean, includeSources: boolean) {
  const data = makePortable(e, includeText, includeSources)
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
  const js = fs.readFileSync(path.join(assets, 'standalone.js'), 'utf8').replace(/<\/script/gi, '<\\/script')
  const css = fs.readFileSync(path.join(assets, 'standalone.css'), 'utf8')
  const notice = fs
    .readFileSync(path.join(assets, 'portable-notices.txt'), 'utf8')
    .replace(/\*\//g, '* /')
    .replace(/<\/script/gi, '<\\/script')
  return (
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><title>' +
    escapeHtml(e.title) +
    ' · 旁证</title><style>' +
    css +
    '</style></head><body><main id="paper"></main><script id="data" type="application/json">' +
    json +
    '</script><script>/*\n' +
    notice +
    '\n*/\n' +
    js +
    '</script></body></html>'
  )
}
export function makeMarkdown(e: Entry, includeText: boolean, includeSources: boolean) {
  const data = makePortable(e, includeText, includeSources)
  const { title, date, text, mode, lens, parts, refs } = data
  const source = mode === 'ai' ? '本机 AI 推演' : mode === 'example' ? '内置示例' : '引导提纲'
  const label =
    data.lab.kind === 'trial'
      ? '对照试读'
      : data.lab.kind === 'capacity'
        ? '全量负载'
        : data.lab.kind === 'story'
          ? '角色知情边界'
          : lenses[lens].name
  const lines = [
    '# ' + quotePlain(title),
    date + '　·　旁证　·　' + label + '　·　' + source,
    '## ' + (includeText ? '原文' : '选句'),
    block(text),
    '## ' + quotePlain(parts.question),
    quotePlain(parts.alternative),
    '## 怎样验证',
    quotePlain(parts.check),
    '## 换一个条件',
    quotePlain(parts.condition),
    '- 如果是，' + quotePlain(parts.positive) + '\n- 如果否，' + quotePlain(parts.negative),
    mode === 'guide' ? '## 改写思路' : '## 修订稿',
    block(parts.rewrite),
  ]
  const counts = readAudit(data.lab.audit)
  if (counts && lens === 'sample') lines.push('## 复算摘要', describeCount(counts))
  if (data.lab.kind === 'trial') {
    const v = data.lab
    const r = compareReaders(+v.aGo, +v.aStop, +v.bGo, +v.bStop)
    if (r.aTotal + r.bTotal > 0)
      lines.push(
        '## 试读记录',
        '主动翻页的人数。原版 ' +
          nice(+v.aGo) +
          ' / ' +
          nice(r.aTotal) +
          '，改版 ' +
          nice(+v.bGo) +
          ' / ' +
          nice(r.bTotal) +
          '。' +
          r.description +
          '这只描述本轮试读。',
      )
  }
  if (refs.length) {
    lines.push('## 关联资料')
    for (const ref of refs) lines.push('**' + quotePlain(ref.title) + '**', block(ref.snippet))
  }
  lines.push('---', '这些是待验证的推演，引用的资料仅供对照。')
  return lines.join('\n\n') + '\n'
}
