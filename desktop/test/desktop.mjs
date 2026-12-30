import { _electron as electron } from 'playwright-core'
import path from 'node:path'
import fs from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
export const root = process.cwd()
export const work = path.join(root, '.build', 'ui-test')
await fs.mkdir(work, { recursive: true })
export async function desktop({ release = false, profile = randomUUID() } = {}) {
  const env = { ...process.env, PZ_TEST_HOME: path.join(work, 'profile-' + profile), PZ_TEST_READING: path.join(root, 'fixtures/reading') }
  delete env.ELECTRON_RUN_AS_NODE
  delete env.NODE_OPTIONS
  const app = await electron.launch({
    executablePath: release
      ? path.resolve(process.env.PZ_RELEASE_ROOT || path.resolve(root, '.build/portable'), 'runtime', '旁证.exe')
      : (await import('electron')).default,
    args: release ? [] : [path.resolve('.build/app')],
    env,
    timeout: 20000,
  })
  const notes = [],
    errors = []
  const proc = app.process()
  proc.stdout?.on('data', (buf) => notes.push(buf.toString()))
  proc.stderr?.on('data', (buf) => notes.push(buf.toString()))
  const w = await app.firstWindow({ timeout: 12000 })
  w.setDefaultTimeout(9000)
  w.on('pageerror', (e) => {
    errors.push(String(e))
    console.log('ERROR', String(e))
  })
  w.on('console', (m) => {
    if (['error', 'warning'].includes(m.type)) {
      errors.push(m.text())
      console.log('Renderer:', m.text().slice(0, 510))
    }
  })
  const capture = async (name, full = false) => {
    await w.evaluate(() => document.fonts.ready)
    await w.waitForTimeout(450)
    await w.screenshot({ path: path.join(work, name + '.png'), animations: 'disabled', fullPage: full })
  }
  const size = async (width, height) => {
    await app.evaluate(
      ({ BrowserWindow }, options) => {
        const window = BrowserWindow.getAllWindows()[0]
        window.setContentSize(...options)
      },
      [width, height],
    )
    await w.waitForTimeout(270)
  }
  const button = (name, exact = true) => w.getByRole('button', { name, exact })
  const click = async (name, exact = true) => button(name, exact).first().click()
  const text = () => w.locator('body').innerText()
  const stop = async () => {
    await app.close().catch(() => proc.kill())
    if (notes.length) await fs.writeFile(path.join(work, 'log-' + profile + '.txt'), notes.join('').slice(0, 8000))
  }
  return { app, w, capture, size, notes, errors, stop, click, button, text }
}
