// 使用 Node 内置模块将源码、许可与模拟数据合并为可双击的离线页面。
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const path = (name) => new URL('../' + name, import.meta.url)
const read = (name) =>
  readFileSync(path(name), 'utf8')
    .replaceAll('\r\n', '\n')
    .replace(/^\uFEFF/, '')
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const samples = { snapshots: read('examples/snapshots.csv'), tickets: read('examples/tickets.csv') }
const script = [
  read('src/core.js'),
  'const samples = ' + JSON.stringify(samples).replaceAll('<', '\\u003c'),
  read('src/ui.js'),
].join('\n')
if (/<\/script/i.test(script)) throw Error('Unexpected script delimiter')
const cspHash = createHash('sha256').update(script, 'utf8').digest('base64')
let html = read('src/page.html')
const insert = (marker, value) => {
  if (!html.includes(marker)) throw Error('Missing template marker ' + marker)
  html = html.replaceAll(marker, () => value)
}
insert('@@HASH@@', cspHash)
insert('@@ICON@@', 'data:image/svg+xml;base64,' + Buffer.from(read('src/icon.svg')).toString('base64'))
insert('@@STYLE@@', read('src/style.css'))
insert('@@NOTICE@@', escape(read('NOTICE')))
insert('@@TERMS@@', escape(read('LICENSE')))
insert('@@SCRIPT@@', script)
if (process.argv.includes('--check')) {
  if (read('index.html') !== html) throw Error('单文件页面和源码不一致，请运行 npm run build。')
  console.log('单文件页面、示例数据和许可一致')
} else {
  writeFileSync(path('index.html'), html)
  console.log('index.html  ' + Buffer.byteLength(html) + ' bytes')
}
