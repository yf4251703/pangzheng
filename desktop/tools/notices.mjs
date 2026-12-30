import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const product = path.join(root, '.build/portable')
const target = path.join(product, 'docs', '第三方许可')
await fs.mkdir(target, { recursive: true })
const names = [
  'react',
  'react-dom',
  'scheduler',
  'fflate',
  'lucide-react',
  'pdfjs-dist',
  '@fontsource-variable/noto-serif-sc',
  '@fontsource/ibm-plex-mono',
]
let text = '旁证桌面端第三方组件及其许可\n\n'
for (const name of names) {
  const dir = path.join(root, 'node_modules', name)
  const p = JSON.parse(await fs.readFile(path.join(dir, 'package.json'), 'utf8'))
  const license = await fs.readFile(path.join(dir, 'LICENSE'), 'utf8')
  text +=
    '='.repeat(64) +
    '\n' +
    name +
    '  ' +
    p.version +
    '  (' +
    p.license +
    ')\n' +
    (p.homepage || 'https://www.npmjs.com/package/' + name) +
    '\n\n' +
    license.trim() +
    '\n\n'
}
await fs.writeFile(path.join(target, '桌面组件及字体.txt'), text)
let exported = ''
for (const name of ['NOTICE', 'LICENSE']) {
  const src = path.join(root, '..', name)
  await fs.copyFile(src, path.join(product, name))
  exported += (await fs.readFile(src, 'utf8')) + '\n\n'
}
exported += 'JavaScript library notices for standalone files\n'
for (const n of ['react', 'react-dom', 'scheduler', 'lucide-react']) {
  exported +=
    '\n' + n + '\n' + (await fs.readFile(path.join(root, 'node_modules', n, 'LICENSE'), 'utf8')).trim() + '\n'
}
await fs.mkdir(path.join(root, '.build', 'app'), { recursive: true })
await fs.writeFile(path.join(root, '.build', 'app', 'portable-notices.txt'), exported)
for (const file of ['ONNXRuntime-LICENSE.txt', 'ONNXRuntime-ThirdPartyNotices.txt', '说明.md'])
  await fs.copyFile(path.join(root, 'licenses', file), path.join(target, file))
for (const file of ['LICENSE-BGE.txt', 'LICENSE-Qwen.txt', 'LICENSE-LLVM-OpenMP', 'LICENSE-llama.cpp.txt']) {
  const folder = path.join(product, /BGE|Qwen/.test(file) ? 'models' : 'engine')
  await fs.mkdir(folder, { recursive: true })
  await fs.copyFile(path.join(root, 'licenses', file), path.join(folder, file))
}
await fs.cp(path.join(root, 'fixtures/reading'), path.join(product, '示例阅读'), { recursive: true })
await fs.copyFile(path.join(root, '使用说明.txt'), path.join(product, '使用说明.txt'))
await fs.copyFile(path.join(root, 'tools/install-model.cmd'), path.join(product, '安装本机模型.cmd'))
