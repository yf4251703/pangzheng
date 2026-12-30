import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { mkdir } from 'node:fs/promises'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(root)
const temp = path.join(root, '.build', 'tests')
await mkdir(temp, { recursive: true })
const suites = process.argv.includes('--core') ? ['logic'] : ['logic', 'recall', 'holdout', 'new-cases']
for (const name of suites) {
  const out = path.join(temp, name + '.cjs')
  await build({
    entryPoints: [path.join('test', name + '.ts')],
    outfile: out,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    external: ['onnxruntime-node'],
  })
  execFileSync(process.execPath, ['--no-warnings', out], { windowsHide: true, stdio: 'inherit' })
}
if (process.argv.includes('--desktop')) {
  for (const file of [
    'flow',
    'audit',
    'edge',
    'trial',
    'demo',
    ...(process.argv.includes('--inference') ? ['live'] : []),
  ]) {
    execFileSync(process.execPath, ['test/' + file + '.mjs', '--release'], { windowsHide: true, stdio: 'inherit' })
  }
}
