import { nice } from './labMath'

export type Table = { headers: string[]; rows: string[][]; id: number; group: number }
const MAX_ROWS = 50000
export function parseTable(raw: string): Table {
  if (raw.length > 4 * 1024 * 1024) throw Error('表格超过 4 MB，请只保留编号列和分类列。')
  const text = raw
    .replace(/^\uFEFF/, '')
    .trimEnd()
    .replace(/\r\n?/g, '\n')
  if (!text) throw Error('请先粘贴带表头的表格，或打开 CSV 文件。')
  const first = text.split('\n', 1)[0]
  const sep = first.includes('\t') ? '\t' : first.includes(',') ? ',' : first.includes('，') ? '，' : ';'
  const table: string[][] = []
  let quoted = false,
    part = '',
    row: string[] = [],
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
  if (table.some((r) => r.length > headers.length)) throw Error('有数据行比表头多出几列，请检查分隔符或引号。')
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
  return { headers: headers.map((h, i) => h.slice(0, 64) || '第 ' + (i + 1) + ' 列'), rows: table, id, group }
}
export function targetValues(t: Table) {
  const values = Array.from(new Set(t.rows.map((r) => r[t.group]).filter(Boolean)))
  return values.sort(
    (a, b) =>
      Number(/^(慢单|超期|逾期|长活动|超时|是|长|慢|长单|1|true|yes)$/i.test(b)) -
      Number(/^(慢单|超期|逾期|长活动|超时|是|长|慢|长单|1|true|yes)$/i.test(a)),
  )
}
export interface RowCount {
  rows: number
  targetRows: number
  seen: number
  targetSeen: number
  all: number
  targetAll: number
  complete: boolean
}
function groupById(table: Table, master = false) {
  if (table.group === table.id) throw Error('编号和分类不能选同一列。')
  const name = master ? '完整清单' : '快照'
  const classes = new Map<string, string>()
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
export function recount(t: Table, target: string, master?: Table): RowCount {
  if (!target) throw Error('请选择要检查的分类。')
  const snapshot = groupById(t)
  const whole = master ? groupById(master, true) : snapshot
  if (master)
    for (const [id, group] of snapshot) {
      if (!whole.has(id)) throw Error('快照里有编号不在完整清单。请确认时段和纳入范围相同，并检查前导零。')
      if (whole.get(id) !== group) throw Error('两张表中有同一编号的分类不一致，请统一分类后再试。')
    }
  const count = (m: Map<string, string>) => Array.from(m.values()).filter((v) => v === target).length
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
export function describeCount(c: RowCount) {
  const share = (a: number, b: number) => nice(a) + ' / ' + nice(b) + '（' + nice((100 * a) / b, 2) + '%）'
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
export function readAudit(raw: unknown) {
  if (!raw || typeof raw !== 'string' || raw.length > 220) return
  try {
    const result = JSON.parse(raw) as RowCount
    if (!result || typeof result.complete !== 'boolean') return
    for (const [a, b] of [
      [result.targetRows, result.rows],
      [result.targetSeen, result.seen],
      [result.targetAll, result.all],
    ]) {
      if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || b <= 0 || b > MAX_ROWS || a < 0 || a > b) return
    }
    return result
  } catch {
    return
  }
}
