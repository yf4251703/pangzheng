import { Resvg } from '@resvg/resvg-js'
import { rcedit } from 'rcedit'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
const svg = await fs.readFile('src/frontend/icon.svg', 'utf8')
const sizes = [16, 24, 32, 48, 64, 96, 128, 256]
const blocks = sizes.map((width) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng())
const dir = Buffer.alloc(6 + 16 * blocks.length)
dir.writeUInt16LE(1, 2)
dir.writeUInt16LE(blocks.length, 4)
let offset = dir.length
for (let i = 0; i < blocks.length; i++) {
  const p = i * 16 + 6
  dir[p] = dir[p + 1] = sizes[i] % 256
  dir.writeUInt16LE(1, p + 4)
  dir.writeUInt16LE(32, p + 6)
  dir.writeUInt32LE(blocks[i].byteLength, p + 8)
  dir.writeUInt32LE(offset, p + 12)
  offset += blocks[i].byteLength
}
await fs.mkdir('.build', { recursive: true })
const icon = path.resolve('.build/旁证.ico')
await fs.writeFile(icon, Buffer.concat([dir, ...blocks]))
const csc = path.join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
const compile = (args) =>
  execFileSync(csc, ['/nologo', '/codepage:65001', '/optimize+', '/platform:x64', '/win32icon:' + icon, ...args], {
    stdio: 'inherit',
    windowsHide: true,
  })
const product = path.resolve(root, '.build/portable')
await fs.mkdir(path.join(product, 'engine'), { recursive: true })
if (!process.argv.includes('--runner-only')) compile([
  '/target:winexe',
  '/r:System.Windows.Forms.dll',
  '/out:' + path.join(product, '旁证.exe'),
  path.resolve('native/Launcher.cs'),
])
if (!process.argv.includes('--skip-runner'))
  compile(['/target:exe', '/out:' + path.join(product, 'engine', 'runner.exe'), path.resolve('native/Runner.cs')])
if (process.argv.includes('--runner-only')) process.exit(0)
const electronSource = path.dirname((await import('electron')).default)
const exe = path.join(product, 'runtime', '旁证.exe')
await fs.mkdir(path.dirname(exe), { recursive: true })
await fs.cp(electronSource, path.dirname(exe), {
  recursive: true,
  filter: (src) => !['default_app.asar', 'electron.exe'].includes(path.basename(src)),
})
await fs.copyFile(path.join(electronSource, 'electron.exe'), exe)
await rcedit(exe, {
  'version-string': {
    ProductName: '旁证',
    FileDescription: '旁证',
    CompanyName: '旁证',
    InternalName: 'Pangzheng',
    OriginalFilename: '旁证.exe',
  },
  'file-version': '1.1.0',
  'product-version': '1.1.0',
  icon,
})
console.log('Native client ready.')
