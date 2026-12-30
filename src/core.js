// 旁证社区版 · 表格解析、分母复核与未回应者情景试算。许可见 LICENSE。
export const nice = (n, d = 1) =>
  Number(n.toFixed(d)).toLocaleString('zh-CN', { maximumFractionDigits: d })
const MAX_ROWS = 50000
export function parseTable(raw) {
  if (raw.length > 4 * 1024 * 1024 || new TextEncoder().encode(raw).length > 4 * 1024 * 1024)
    throw Error('表格超过 4 MB，请只保留编号列和分类列。')
  const text = raw
    .replace(/^\uFEFF/, '')
    .trimEnd()
    .replace(/\r\n?/g, '\n')
  if (!text) throw Error('请先粘贴带表头的表格，或打开 CSV 文件。')
  const first = text.split('\n', 1)[0]
  const sep = first.includes('\t') ? '\t' : first.includes(',') ? ',' : first.includes('，') ? '，' : ';'
  const table = []
  let quoted = false,
    part = '',
    row = [],
    cells = 0
  // Work with strings to preserve leading zeroes and long order numbers. Cells are never evaluated.
  for (let i = 0; i <= text.length; i++) {
    const ch = i === text.length ? '\n' : text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          part += '"'
          i++
        } else quoted = false
      } else part += ch
    } else if (ch === '"' && !part) quoted = true
    else if (ch === sep || ch === '\n') {
      row.push(part.trim())
      part = ''
      cells++
      if (cells > 500000 || row.length > 220) throw Error('表格列太多，请只保留编号列和分类列。')
      if (ch === '\n') {
        if (row.some((x) => x)) table.push(row)
        if (table.length > MAX_ROWS + 1) throw Error('每张表最多 5 万行，请缩小日期范围。')
        row = []
      }
    } else part += ch
  }
  if (quoted) throw Error('有一处双引号没有合上。可直接从 Excel 复制单元格再试。')
  const headers = table.shift() || []
  if (headers.length < 2) throw Error('请提供至少两列。第一行放列名，下方放编号和固定分类。')
  if (!table.length) throw Error('只有表头，还需要至少一行数据。')
  if (table.some((r) => r.length > headers.length))
    throw Error('有数据行比表头多出几列，请检查分隔符或引号。')
  const id = Math.max(
    0,
    headers.findIndex((h) =>
      /(?:编号|单号|流水号|工单号|^id$|_id$|标识|订单号|编码|工单id|单据号|活动id|车牌)/i.test(h),
    ),
  )
  let group = headers.findIndex(
    (h, k) =>
      k !== id &&
      /(?:类别|分类|类型|是否|标记|分组|快慢|标签|类目|等级|状态|属性|归类|时长档|^group$|^class$|^type$)/i.test(
        h,
      ),
  )
  if (group < 0) group = id === 0 ? 1 : 0
  return {
    headers: headers.map((h, i) => h.slice(0, 64) || '第 ' + (i + 1) + ' 列'),
    rows: table,
    id,
    group,
  }
}
export function targetValues(t) {
  const values = Array.from(new Set(t.rows.map((r) => r[t.group]).filter(Boolean)))
  return values.sort(
    (a, b) =>
      Number(/^(慢单|超期|逾期|长活动|超时|是|长|慢|长单|1|true|yes)$/i.test(b)) -
      Number(/^(慢单|超期|逾期|长活动|超时|是|长|慢|长单|1|true|yes)$/i.test(a)),
  )
}
function groupById(table, master = false) {
  if (table.group === table.id) throw Error('编号和分类不能选同一列。')
  const name = master ? '完整清单' : '快照'
  const classes = new Map()
  for (const row of table.rows) {
    const id = row[table.id],
      group = row[table.group]
    if (!id || !group) throw Error(name + '里有空编号或空分类。请补全后再试，避免把多行当成同一个对象。')
    if (classes.has(id) && classes.get(id) !== group)
      throw Error(name + '里同一个编号有不同分类。请用事后确定的固定分类，例如结案后的总耗时分组。')
    if (master && classes.has(id)) throw Error('完整清单中有重复编号。清单应当每个对象只列一行。')
    classes.set(id, group)
  }
  return classes
}
export function recount(t, target, master) {
  if (!target) throw Error('请选择要检查的分类。')
  const snapshot = groupById(t)
  const whole = master ? groupById(master, true) : snapshot
  if (master)
    for (const [id, group] of snapshot) {
      if (!whole.has(id))
        throw Error('快照里有编号不在完整清单。请确认时段和纳入范围相同，并检查前导零。')
      if (whole.get(id) !== group) throw Error('两张表中有同一编号的分类不一致，请统一分类后再试。')
    }
  const count = (m) => Array.from(m.values()).filter((v) => v === target).length
  return {
    rows: t.rows.length,
    targetRows: t.rows.filter((r) => r[t.group] === target).length,
    seen: snapshot.size,
    targetSeen: count(snapshot),
    all: whole.size,
    targetAll: count(whole),
    complete: !!master,
  }
}
export function describeCount(c) {
  const share = (a, b) => nice(a) + ' / ' + nice(b) + '（' + percent((100 * a) / b) + '）'
  return (
    '目标类别按快照行数占 ' +
    share(c.targetRows, c.rows) +
    '，按出现过的唯一编号占 ' +
    share(c.targetSeen, c.seen) +
    '。' +
    (c.complete
      ? '清单中另有 ' +
        nice(c.all - c.seen) +
        ' 个编号从未出现在快照里。按完整清单计，目标类别占 ' +
        share(c.targetAll, c.all) +
        '。'
      : '这张表看不到从未出现的编号，无法单凭它推断全部新增对象中的占比。')
  )
}
export function selection(known, approval, missing) {
  const lo = (known * approval) / 100,
    hi = lo + 100 - known
  return { lo, hi, total: lo + ((100 - known) * missing) / 100 }
}

// 只在展示时取整。避免把接近 0 或 100 的非极端值写成绝对判断。
export function percent(value) {
  if (value === null) return '暂无回复'
  if (value > 0 && value < 0.005) return '<0.01%'
  if (value < 100 && value >= 99.995) return '>99.99%'
  return nice(value, 2) + '%'
}

export function survey(invited, replies, positive, assumed) {
  if (
    ![invited, replies, positive].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9) ||
    !invited
  )
    throw Error('请输入 0 到 10 亿之间的整数，受邀人数至少为 1。')
  if (replies > invited) throw Error('有效回复人数不能多于受邀人数。')
  if (positive > replies) throw Error('满意人数不能多于有效回复人数。')
  if (!Number.isFinite(assumed) || assumed < 0 || assumed > 100)
    throw Error('假设比例须在 0% 到 100% 之间。')
  const approval = replies ? (100 * positive) / replies : null
  const missing = invited - replies
  const lo = (100 * positive) / invited
  const hi = (100 * (positive + missing)) / invited
  const scenario = selection((100 * replies) / invited, approval ?? 0, assumed)
  return { approval, missing, lo, hi, total: Math.max(lo, Math.min(hi, scenario.total)) }
}
