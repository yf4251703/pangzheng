import { useMemo, useRef, useState } from 'react'
import { ChevronDown, Table2, Upload, Trash2, Check } from 'lucide-react'
import {
  type Table,
  parseTable,
  targetValues,
  recount,
  describeCount,
  readAudit,
  type RowCount,
} from '../shared/audit'
import { nice } from '../shared/labMath'
import { Bar } from './Labs'

const errorText = (err: unknown) => (err instanceof Error ? err.message : '表格没有读完，请再试一次。')
function Editor({ label, table, set }: { label: string; table?: Table; set: (s?: Table) => void }) {
  const [paste, write] = useState('')
  const [error, fail] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const load = (source: string) => {
    try {
      const next = parseTable(source)
      set(next)
      write('')
      fail('')
    } catch (e) {
      fail(errorText(e))
    }
  }
  const upload = async (file?: File) => {
    if (!file) return
    if (file.size > 4 * 1024 * 1024) {
      fail('表格超过 4 MB，请只保留编号和分类两列。')
      return
    }
    try {
      const bytes = await file.arrayBuffer()
      let src = ''
      try {
        src = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      } catch {
        src = new TextDecoder('gb18030').decode(bytes)
      }
      load(src)
    } catch {
      fail('文件读取失败。可直接从表格软件中复制两列。')
    }
  }
  const selection = (table: Table, key: 'id' | 'group', name: string) => (
    <label>
      {name}
      <select
        value={table[key]}
        aria-label={label + name}
        onChange={(e) => set({ ...table, [key]: Number(e.target.value) })}
      >
        {table.headers.map((h, i) => (
          <option key={i} value={i}>
            {h}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <div className="audit-file">
      <div className="audit-top">
        <b>{label}</b>
        {table ? (
          <button className="lab-reset" onClick={() => set()}>
            <Trash2 size={13} />
            清空{label}
          </button>
        ) : (
          <>
            <input
              type="file"
              ref={picker}
              onChange={(e) => {
                void upload(e.target.files?.[0])
                e.target.value = ''
              }}
              accept=".csv,.tsv,.txt"
              hidden
              aria-label={label + '文件'}
            />
            <button className="lab-reset" onClick={() => picker.current?.click()}>
              <Upload size={14} />
              打开 CSV
            </button>
          </>
        )}
      </div>
      {table ? (
        <>
          <div className="audit-columns">
            {selection(table, 'id', '编号列')}
            {selection(table, 'group', '分类列')}
          </div>
          <p className="lab-note">
            读到 {nice(table.rows.length)} 行，{table.headers.length} 列。请确认列名。
          </p>
        </>
      ) : (
        <>
          <textarea
            rows={3}
            aria-label={'粘贴' + label}
            value={paste}
            onChange={(e) => write(e.target.value)}
            placeholder={'从 Excel 复制包含表头的区域。\n工单号\t结案分类\nA001\t慢单'}
          />
          <div className="audit-top">
            <span className="lab-note">最多 5 万行 · CSV 或制表符</span>
            <button className="lab-button" disabled={!paste.trim()} onClick={() => load(paste)}>
              读取{label}
            </button>
          </div>
        </>
      )}
      {error && (
        <div role="alert" className="audit-error">
          {error}
        </div>
      )}
    </div>
  )
}
function Output({ data }: { data: RowCount }) {
  const display = (title: string, a: number, b: number, alt = false) => (
    <Bar name={title} p={(a / b) * 100} caption={nice((a / b) * 100, 2) + '%'} alt={alt} />
  )
  return (
    <div className="audit-count">
      {display('快照行数', data.targetRows, data.rows, true)}
      {display('出现过的编号', data.targetSeen, data.seen)}
      {data.complete && display('完整清单', data.targetAll, data.all)}
      <p>{describeCount(data)}</p>
    </div>
  )
}
export function Audit({
  value,
  retain,
  portable = false,
}: {
  value?: unknown
  retain: (s: string) => void
  portable?: boolean
}) {
  const [open, expand] = useState(false)
  const [table, setTable] = useState<Table>()
  const [master, setMaster] = useState<Table>()
  const [secondary, include] = useState(false)
  const [picked, select] = useState('')
  const saved = useMemo(() => readAudit(value), [value])
  const values = useMemo(
    () => (table ? Array.from(new Set([...targetValues(table), ...(master ? targetValues(master) : [])])) : []),
    [table, master],
  )
  const target = values.includes(picked) ? picked : values[0]
  const result = useMemo(() => {
    if (!table || (secondary && !master)) return {}
    if (values.length > 250) return { error: '分类超过 250 种。请检查是否选成了编号、时间或描述列。' }
    try {
      return { data: recount(table, target, secondary ? master : undefined) }
    } catch (e) {
      return { error: errorText(e) }
    }
  }, [table, master, secondary, target, values])
  const reset = () => {
    setTable(undefined)
    setMaster(undefined)
    include(false)
    select('')
    expand(false)
  }
  const demo = () => {
    const ids = Array.from({ length: 9 }, (_, i) => 'F0' + (i + 1))
    const header = '编号,结案分类\n'
    setTable(parseTable(header + ids.map((id) => id + ',快单\nX,慢单').join('\n')))
    setMaster(parseTable(header + 'X,慢单\n' + ids.map((id) => id + ',快单').join('\n') + '\nF10,快单\nF11,快单'))
    select('慢单')
    include(true)
  }
  return (
    <section className={'audit-panel ' + (open ? 'unfold' : '')}>
      <button className="audit-trigger" aria-expanded={open} onClick={() => expand(!open)}>
        <Table2 size={17} />
        {saved ? '用新表复算' : '用自己的表复算'}
        <ChevronDown size={16} />
      </button>
      {saved && (
        <div className="audit-saved">
          <div className="audit-top">
            <b>已保留的复算摘要</b>
            <button className="lab-reset" onClick={() => retain('')}>
              移除摘要
            </button>
          </div>
          <Output data={saved} />
        </div>
      )}
      {open && (
        <div className="audit-form">
          <p>每次入镜算一行，同一编号可以反复出现。分类要固定，例如按结案总耗时划分快慢。</p>
          <p className="lab-note">只在当前页面计算。表格原文不会进入模型、推演记录或导出文件。</p>
          {!table && (
            <button className="lab-reset audit-example" onClick={demo}>
              试用 9 天的模拟工单
            </button>
          )}
          <Editor
            label="快照"
            table={table}
            set={(t) => {
              setTable(t)
              select('')
            }}
          />
          {table && (
            <>
              <label className="audit-add">
                <input
                  type="checkbox"
                  checked={secondary}
                  onChange={(e) => {
                    include(e.target.checked)
                    if (!e.target.checked) setMaster(undefined)
                  }}
                />
                另有完整清单，每个编号一行
              </label>
              {secondary && <Editor label="完整清单" table={master} set={setMaster} />}
              {values.length <= 250 && (
                <label className="audit-target">
                  目标分类
                  <select value={target || ''} aria-label="目标分类" onChange={(e) => select(e.target.value)}>
                    {values.map((v) => (
                      <option key={v} value={v}>
                        {v.slice(0, 80)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {result.error && (
                <p className="audit-error" role="alert">
                  {result.error}
                </p>
              )}
              {result.data && (
                <>
                  <Output data={result.data} />
                  <p className="lab-note">
                    请确认两张表覆盖同一批对象。这里对比的是记录次数与对象个数，无法单凭差异判断原因。
                  </p>
                </>
              )}
            </>
          )}
          <div className="audit-actions">
            <button className="lab-reset" onClick={reset}>
              清空并关闭
            </button>
            {result.data && (
              <button
                className="lab-button"
                onClick={() => {
                  retain(JSON.stringify(result.data))
                  reset()
                }}
              >
                <Check size={14} />
                {portable ? '在本页保留摘要' : '只保留计数摘要'}
              </button>
            )}
          </div>
          {result.data && (
            <p className="lab-note">
              {portable
                ? '刷新后会还原导出时的结果。'
                : '摘要只含计数，不含编号、分类名或表头。保留后会随本次推演保存和导出。'}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
