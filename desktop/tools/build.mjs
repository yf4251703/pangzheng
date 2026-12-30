import { build } from 'esbuild'
import { mkdir, copyFile, writeFile, stat, cp, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createPackage } from '@electron/asar'
import path from 'node:path'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
const release = process.argv.includes('--release')
const onlyUI = process.argv.includes('--ui')
const out = path.resolve('.build/app')
await mkdir(out, { recursive: true })
await import('./notices.mjs')
const common = { bundle: true, logLevel: 'warning', minify: release, legalComments: 'none', charset: 'utf8' }
const web = {
  ...common,
  platform: 'browser',
  target: 'chrome134',
  define: { 'process.env.NODE_ENV': '"production"' },
  jsx: 'automatic',
  loader: { '.woff2': 'file', '.woff': 'file' },
  assetNames: 'fonts/[name]-[hash]',
}
const node = {
  ...common,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  external: ['electron', 'onnxruntime-node'],
}
const jobs = [
  build({ ...web, entryPoints: ['src/frontend/app.tsx'], outfile: path.join(out, 'app.js') }),
  copyFile('src/frontend/index.html', path.join(out, 'index.html')),
  copyFile('src/frontend/icon.svg', path.join(out, 'icon.svg')),
  writeFile(
    path.join(out, 'package.json'),
    JSON.stringify({ name: 'pangzheng', productName: '旁证', version: '1.1.0', license: 'LicenseRef-MITNA-1.2', main: 'main.cjs' }),
  ),
]
if (!onlyUI) {
  jobs.push(
    build({ ...node, entryPoints: ['src/desktop/main.ts'], outfile: path.join(out, 'main.cjs') }),
    build({ ...node, entryPoints: ['src/desktop/preload.ts'], outfile: path.join(out, 'preload.cjs') }),
    build({
      ...web,
      minify: true,
      entryPoints: ['src/frontend/standalone.tsx'],
      outfile: path.join(out, 'standalone.js'),
    }),
    copyFile('node_modules/pdfjs-dist/build/pdf.worker.min.mjs', path.join(out, 'pdf.worker.mjs')),
  )
}
await Promise.all(jobs)
if (release) {
  // Ship only the required Windows native binding. Keep the model and native
  // runtime outside the archive so the application remains relocatable.
  const resources = path.join(root, '.build/portable', 'runtime', 'resources')
  for (const name of ['onnxruntime-node', 'onnxruntime-common']) {
    const lib = path.join(root, 'node_modules', name),
      target = path.join(resources, 'node_modules', name)
    await mkdir(target, { recursive: true })
    await copyFile(path.join(lib, 'package.json'), path.join(target, 'package.json'))
    await cp(path.join(lib, 'dist'), path.join(target, 'dist'), {
      recursive: true,
      filter: (p) => !p.endsWith('.map') && !p.endsWith('.ts'),
    })
    if (name === 'onnxruntime-node') {
      const d = path.join('bin', 'napi-v6', 'win32', 'x64')
      await cp(path.join(lib, d), path.join(target, d), { recursive: true })
    }
  }
  const filename = path.join(resources, 'app.asar')
  await createPackage(out, filename)
  const stock = path.join(resources, 'default_app.asar')
  await rm(stock, { force: true })
  console.log('Packaged', filename, (await stat(filename)).size)
}
console.log('Application built in', out)
