import { build } from 'esbuild'
import { writeFile, access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import path from 'node:path'
const require = createRequire(import.meta.url)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
const assets = path.resolve('.build/app')
try {
  await access(path.join(assets, 'standalone.js'))
} catch {
  await import('./build.mjs')
}
const preview = path.resolve('.build/demo-render.cjs')
await build({
  entryPoints: ['src/core/export.ts'],
  outfile: preview,
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'cjs',
})
const { makeHTML } = require(preview)
const text = '我把 9 天的待办快照拼起来，一共 18 行，其中 9 行是慢单。看来新来的工单有一半都很慢。'
const demo = {
  title: '同一个月，两个占比',
  focus: '看来新来的工单有一半都很慢。',
  text,
  sample: 'paper-example',
  lab: { source: 'example', kind: 'tickets', days: 9, unique: false },
  created: Date.now(),
  revision:
    '慢单占这 9 天快照记录的一半。按工单编号去重后，慢单占出现过的工单的 10%。要算当月新工单中的慢单比例，还得补齐从未入镜的编号。',
  analysis: {
    mode: 'example',
    lens: 'sample',
    matches: [],
    parts: {
      question: '慢单占了半张屏，月报怎么才写 10%？',
      alternative:
        '每天早上，都有一张新来的快单和同一张等配件的慢单。9 天里，一共见过 10 个编号，慢单只有 1 张。把每天的记录摊开，它却占了 18 行里的 9 行。',
      check:
        '点「同一编号只算一次」，再把慢单出现天数从 9 拖到 1。再展开「用自己的表复算」，点「试用 9 天的模拟工单」。这次，完整清单里还多了两张当天就办完、一次也没被拍到的快单。',
      condition: '每张新工单都恰好出现了一次吗？',
      positive: '如果每张都出现且只出现一次，快照里的比例就和按编号算出的比例一致。',
      negative: '先按编号去重，再查当月新建清单，核对没有出现在任何快照里的编号。',
    },
  },
}
await writeFile(path.join(root, '.build/portable', '先试试看.html'), makeHTML(demo, assets, true, false), 'utf8')
console.log('Standalone exercise is ready.')
