import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
delete env.NODE_OPTIONS
const exe = (await import('electron')).default
if (!fs.existsSync(path.join(root, '.build', 'app', 'main.cjs'))) await import('./build.mjs')
const client = spawn(exe, [path.join(root, '.build/app')], { stdio: 'inherit', cwd: root, env })
client.on('exit', (code) => (process.exitCode = code ?? 1))
