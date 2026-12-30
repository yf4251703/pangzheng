// 此文件由构建脚本和 core.js、两份模拟表拼入同一个 ES 模块。
const $ = (id) => document.getElementById(id)
const all = (selector) => [...document.querySelectorAll(selector)]
const put = (id, text) => {
  $(id).textContent = text
}
const sayError = (id, message = '') => {
  $(id).hidden = !message
  put(id, message)
}
const demoCount = recount(parseTable(samples.snapshots), '慢单', parseTable(samples.tickets))
const stages = [
  ['按快照行数', demoCount.targetRows, demoCount.rows, '行'],
  ['按出现过的工单', demoCount.targetSeen, demoCount.seen, '张'],
  ['按完整新建清单', demoCount.targetAll, demoCount.all, '张'],
]

for (let i = 1; i <= 9; i++) {
  const day = document.createElement('div')
  day.className = 'day'
  const date = document.createElement('small')
  date.textContent = 'D' + i
  const fast = document.createElement('span')
  fast.textContent = 'F0' + i
  const slow = document.createElement('span')
  slow.className = 'slow'
  slow.textContent = 'X'
  day.append(date, fast, slow)
  $('grid').append(day)
}

function showMode(mode) {
  const [, num, den] = stages[mode]
  const share = percent((100 * num) / den)
  $('grid').classList.toggle('dedup', mode !== 0)
  $('unseen').classList.toggle('counted', mode === 2)
  put(
    'grid-note',
    [
      '同一张慢单 X，出现了 9 次',
      '同一编号只计 1 次，划去 8 次重复记录',
      '慢单 X 只计 1 次，再补上两张快单',
    ][mode],
  )
  put(
    'hidden-note',
    mode === 2
      ? '补入清单中的 F10、F11，共 12 张新建工单。'
      : '两张快单在两次快照之间办完了，始终没出现在快照里。',
  )
  put(
    'ticket-wording',
    [
      '9 天的待办快照共有 18 行记录，慢单占 ' + share + '。这 9 行慢单记录来自同一张工单。',
      '快照里出现过 10 张不同的工单，其中 1 张是慢单，占 ' + share + '。快照没有覆盖全部新建工单。',
      '本月共新建 12 张工单。按结案总耗时分类，其中 1 张为慢单，占 ' + share + '。',
    ][mode],
  )
  for (const button of all('[data-mode]')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.mode) === mode))
  }
}
all('[data-mode]').forEach((button, i) => {
  const [label, a, b, unit] = stages[i]
  button.querySelector('strong').textContent = label
  button.querySelector('small').textContent = a + ' / ' + b + ' ' + unit
  button.querySelector('b').textContent = percent((100 * a) / b)
  button.addEventListener('click', () => showMode(i))
})
showMode(0)

function showSurvey() {
  const [n, r, y, assumption] = ['invited', 'replied', 'positive', 'assume'].map(
    (id) => $(id).valueAsNumber,
  )
  try {
    const v = survey(n, r, y, assumption)
    sayError('survey-error')
    put('survey-title', r ? percent(v.approval) + ' 的满意度，说的是谁？' : '没人回复，能算满意度吗？')
    const tail = v.missing ? '其余 ' + nice(v.missing) + ' 人怎么想？' : '所有受邀者都回复了。'
    put(
      'survey-intro',
      '发出 ' + nice(n) + ' 份问卷，收到 ' + nice(r) + ' 份，' + nice(y) + ' 人满意。' + tail,
    )
    $('survey-bottom').hidden = $('survey-stats').hidden = false
    put('approval', percent(v.approval))
    put('bounds', v.missing ? percent(v.lo) + ' – ' + percent(v.hi) : percent(v.lo))
    put('yes', '满意 ' + nice(y))
    put('no', '未选满意 ' + nice(r - y))
    put('unknown', '未回应 ' + nice(v.missing))
    const counts = [y, r - y, v.missing]
    all('#population i').forEach((el, i) => {
      el.style.width = (100 * counts[i]) / n + '%'
    })
    $('population').setAttribute(
      'aria-label',
      ['yes', 'no', 'unknown'].map((id) => $(id).textContent).join('，'),
    )
    $('scenario').hidden = !v.missing
    put('assume-value', percent(assumption))
    put('estimate', percent(v.total))
    put(
      'bounds-note',
      v.missing
        ? '范围两端对应未回应者全部不满意和全部满意。这是逻辑范围，不代表抽样置信区间。'
        : '全体受邀者都已回复，无需假设未回应者的态度。',
    )
    let wording = '共邀请 ' + nice(n) + ' 人，收到 ' + nice(r) + ' 份有效回复'
    if (!r) wording += '。目前无法判断受邀者的满意度。'
    else {
      wording += '，其中 ' + nice(y) + ' 人表示满意，占有效回复的 ' + percent(v.approval) + '。'
      if (v.missing) wording += '另有 ' + nice(v.missing) + ' 人未回应，态度未知。'
    }
    put('survey-wording', wording)
  } catch (error) {
    $('survey-bottom').hidden = $('survey-stats').hidden = true
    put('survey-title', '满意度，说的是谁？')
    put('survey-intro', '请核对人数，再查看满意度和可能的范围。')
    sayError('survey-error', error.message)
  }
}
for (const input of all('#survey-view input')) input.addEventListener('input', showSurvey)
$('reset-survey').addEventListener('click', () => {
  for (const input of all('#survey-view input')) input.value = input.defaultValue
  showSurvey()
})
showSurvey()

// 文件和粘贴文本只进入当前页面。异步读文件时，清空或改动输入会使旧读取失效。
function menu(select, labels, selected) {
  select.replaceChildren(...labels.map((label, i) => new Option(label, String(i))))
  select.selectedIndex = selected
}
function editor(id, heading, note) {
  const container = $(id)
  container.append($('editor').content.cloneNode(true))
  const el = (selector) => container.querySelector(selector)
  const area = el('textarea')
  const file = el('input')
  const selects = [...container.querySelectorAll('select')]
  const state = el('.file-state')
  el('h3').textContent = heading
  el('p').textContent = note
  area.setAttribute('aria-label', heading + '数据')
  file.setAttribute('aria-label', heading + '文件')
  selects[0].setAttribute('aria-label', heading + '编号列')
  selects[1].setAttribute('aria-label', heading + '分类列')
  let table
  let generation = 0
  let loading = false
  const reset = () => {
    generation++
    loading = false
    table = undefined
    el('.columns').hidden = true
    for (const select of selects) select.replaceChildren()
    state.textContent = ''
    file.value = ''
    invalidate()
  }
  area.addEventListener('input', reset)
  for (const select of selects)
    select.addEventListener('change', () => {
      if (!table) return
      table.id = selects[0].selectedIndex
      table.group = selects[1].selectedIndex
      calculate(false)
    })
  const parse = () => {
    if (loading) throw Error('正在读取' + heading + '，请稍候。')
    if (!area.value.trim()) return
    if (!table) {
      try {
        table = parseTable(area.value)
      } catch (error) {
        throw Error(heading + ' · ' + error.message)
      }
      el('.columns').hidden = false
      const labels = table.headers.map((s, i) => i + 1 + ' · ' + s)
      menu(selects[0], labels, table.id)
      menu(selects[1], labels, table.group)
      state.textContent =
        nice(table.rows.length) + ' 行数据，' + table.headers.length + ' 列。请核对上方列名。'
    }
    return table
  }
  file.addEventListener('change', async () => {
    const picked = file.files?.[0]
    if (!picked) return
    reset()
    const token = generation
    area.value = ''
    loading = true
    try {
      if (picked.size > 4 * 1024 * 1024) throw Error('文件超过 4 MiB，请仅保留编号和固定分类。')
      const bytes = await picked.arrayBuffer()
      if (token !== generation) return
      let content
      try {
        content = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      } catch {
        content = new TextDecoder('gb18030', { fatal: true }).decode(bytes)
      }
      if (!content.trim()) throw Error('文件没有内容。')
      area.value = content
      loading = false
      parse()
    } catch (error) {
      if (token === generation) sayError('table-error', error.message)
    } finally {
      if (token === generation) loading = false
    }
  })
  return {
    parse,
    fill(text) {
      reset()
      area.value = text
    },
  }
}
const snap = editor('snap-editor', '待办快照', '必填 · 同一编号可以出现多次。')
const master = editor('all-editor', '完整清单', '选填 · 同一批对象，每个编号一行。')
function invalidate() {
  $('table-result').hidden = $('target-label').hidden = true
  $('target').replaceChildren()
  $('results').replaceChildren()
  put('table-wording', '')
  sayError('table-error')
}
function calculate(scroll = false) {
  const previous = $('target').value
  invalidate()
  try {
    const table = snap.parse()
    if (!table) throw Error('请先放入带表头的待办快照。')
    const complete = master.parse()
    const values = [...new Set([...targetValues(table), ...(complete ? targetValues(complete) : [])])]
    if (values.length > 250) throw Error('分类超过 250 种，请检查是否选成了编号、日期或描述列。')
    if (values.some((s) => s.length > 128)) throw Error('分类名超过 128 个字符。请检查分类列。')
    if (!values.length) throw Error('读不到分类，请核对分类列。')
    $('target').replaceChildren(...values.map((value) => new Option(value, value)))
    if (values.includes(previous)) $('target').value = previous
    else if (values.includes('慢单')) $('target').value = '慢单'
    $('target-label').hidden = false
    const data = recount(table, $('target').value, complete)
    const rows = [
      ['按快照行数', data.targetRows, data.rows],
      ['按出现过的编号', data.targetSeen, data.seen],
    ]
    if (data.complete) rows.push(['按完整清单', data.targetAll, data.all])
    for (const [label, part, den] of rows) {
      const el = document.createElement('article')
      for (const [tag, txt] of [
        ['span', label],
        ['strong', percent((100 * part) / den)],
        ['small', nice(part) + ' / ' + nice(den)],
      ]) {
        const item = document.createElement(tag)
        item.textContent = txt
        el.append(item)
      }
      $('results').append(el)
    }
    put('table-wording', '「' + $('target').value + '」' + describeCount(data).replace(/^目标类别/, ''))
    $('table-result').hidden = false
  } catch (error) {
    sayError('table-error', error.message)
  }
  if (scroll)
    ($('table-result').hidden ? $('table-error') : $('table-result')).scrollIntoView({ block: 'nearest' })
}
$('target').addEventListener('change', () => calculate(false))
$('run').addEventListener('click', () => calculate(true))
$('load-demo').addEventListener('click', () => {
  snap.fill(samples.snapshots)
  master.fill(samples.tickets)
  calculate(true)
})
$('clear').addEventListener('click', () => {
  snap.fill('')
  master.fill('')
  notify('表格与计算结果已清空')
})

let timer
function notify(message) {
  clearTimeout(timer)
  put('toast', message)
  timer = setTimeout(() => put('toast', ''), 2700)
}
for (const button of all('[data-copy]'))
  button.addEventListener('click', async () => {
    const source = $(button.dataset.copy)
    try {
      await navigator.clipboard.writeText(source.textContent)
      notify('已复制到剪贴板')
    } catch {
      const range = document.createRange()
      range.selectNodeContents(source)
      const active = window.getSelection()
      active.removeAllRanges()
      active.addRange(range)
      let copied = false
      try {
        copied = document.execCommand('copy')
      } catch {}
      if (copied) active.removeAllRanges()
      notify(copied ? '已复制到剪贴板' : '文字已选中，请手动复制')
    }
  })
$('license').addEventListener('click', () => $('terms').showModal())
$('print').addEventListener('click', () => window.print())

function route() {
  const tab = location.hash === '#survey' ? 'survey' : 'tickets'
  $('survey-view').hidden = tab !== 'survey'
  $('ticket-view').hidden = tab === 'survey'
  $('nav-tickets').removeAttribute('aria-current')
  $('nav-survey').removeAttribute('aria-current')
  $('nav-' + tab).setAttribute('aria-current', 'page')
  if (location.hash === '#tables') {
    $('data-tools').open = true
    $('data-tools').scrollIntoView({ block: 'start' })
  } else window.scrollTo(0, 0)
}
$('data-tools').addEventListener('toggle', () => {
  if (!$('data-tools').open && location.hash === '#tables') history.replaceState(null, '', '#tickets')
})
document.querySelector('.start').addEventListener('click', () => {
  $('data-tools').open = true
  if (location.hash === '#tables') route()
})
window.addEventListener('hashchange', route)
route()
