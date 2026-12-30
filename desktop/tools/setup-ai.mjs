// User-initiated setup only. The app itself never downloads model assets.
import fs from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { unzipSync } from 'fflate'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
const out = path.join(root, '.build/portable')
const cache = path.join(root, '.build/downloads')
const args = process.argv.slice(2)
const local = []
let offline = false, skipLLM = false
for (let i = 0; i < args.length; i++) {
  const a = args[i]
  if (a === '--offline') offline = true
  else if (a === '--no-llm') skipLLM = true
  else if (a === '--from' && args[i + 1] && !args[i + 1].startsWith('--')) local.push(path.resolve(args[++i]))
  else throw Error('不支持的参数 ' + a)
}

if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('本机引擎需要 Windows x64。')
const bge = 'https://huggingface.co/Xenova/bge-small-zh-v1.5/resolve/75c43b069aac4d136ba6bc1122f995fedcfd2781/'
const items = [
  ['https://github.com/ggml-org/llama.cpp/releases/download/b13797/llama-b13797-bin-win-cpu-x64.zip', 27819939, 'aa54c2605ba60148f8060e4cbfd9b2ecdb9592dc1c93f844d154358f718cd7a2'],
  [bge + 'onnx/model_quantized.onnx', 24010842, '15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc'],
  [bge + 'vocab.txt', 109540, '45bbac6b341c319adc98a532532882e91a9cefc0329aa57bac9ae761c27b291c'],
]
if (!skipLLM) items.push(['https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf', 2740937888, '00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4'])
const engine = path.join(out, 'engine')
const models = path.join(out, 'models')
for (const dir of [engine, models, cache]) await fs.mkdir(dir, { recursive: true })
const valid = async (src, size, sha) => {
  try {
    const meta = await fs.lstat(src)
    if (!meta.isFile() || meta.size !== size) return false
    const h = createHash('sha256')
    for await (const chunk of createReadStream(src)) h.update(chunk)
    return h.digest('hex') === sha
  } catch (e) {
    if (e.code === 'ENOENT') return false
    throw e
  }
}
for (const [url, size, sha] of items) {
  const name = url.split('/').pop()
  const archive = name.endsWith('.zip')
  const dest = path.join(archive ? cache : models, name)
  const part = dest + '.part'
  console.log('检查', name)
  if (!(await valid(dest, size, sha))) {
    let hit
    for (const dir of local) {
      const src = path.join(dir, name)
      if (await valid(src, size, sha)) { hit = src; break }
    }
    if (hit) {
      await fs.copyFile(hit, part)
    } else if (!(await valid(part, size, sha))) {
      if (offline) throw Error('缺少已验证的本地文件 ' + name)
      if ((await fs.stat(part).catch(() => null))?.size >= size) await fs.unlink(part)
      console.log('下载', name, '，预计', Math.ceil(size / 1000000), 'MB')
      execFileSync('curl.exe', ['--disable', '--proto', '=https', '--proto-redir', '=https', '--fail', '--location',
        '--retry', '4', '--connect-timeout', '25', '--speed-limit', '1024', '--speed-time', '75',
        '--continue-at', '-', '--output', part, url], { stdio: 'inherit', windowsHide: true })
    }
    if (!(await valid(part, size, sha))) throw Error('文件校验失败，没有启用 ' + name + '。请检查下载源后重试。')
    await fs.rename(part, dest)
  }
  if (archive) {
    const selected = unzipSync(await fs.readFile(dest), {
      filter: ({ name }) => /^(?:llama-server\.exe|(?:ggml(?:-base|-cpu-[a-z0-9_-]+)?|llama|llama-common|llama-server-impl|libomp|mtmd)\.dll)$/i.test(name),
    })
    for (const key of ['llama-server.exe', 'llama-server-impl.dll', 'llama.dll', 'ggml.dll']) {
      if (!selected[key]) throw Error('引擎缺少 ' + key)
    }
    for (const [key, bytes] of Object.entries(selected)) await fs.writeFile(path.join(engine, key), bytes)
  }
}
for (const name of ['LICENSE-BGE.txt', 'LICENSE-Qwen.txt', 'LICENSE-LLVM-OpenMP', 'LICENSE-llama.cpp.txt'])
  await fs.copyFile(path.join('licenses', name), path.join(/BGE|Qwen/.test(name) ? models : engine, name))
execFileSync(process.execPath, ['tools/native.mjs', '--runner-only'], { stdio: 'inherit', windowsHide: true })
console.log('本地组件已校验。' + (skipLLM ? '本次未安装 Qwen。' : '可使用本机生成与语义检索。'))
