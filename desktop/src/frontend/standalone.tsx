import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Printer } from 'lucide-react'
import { Brand } from './Art'
import { Lab, Fork } from './Labs'
import { Audit } from './Audit'
import { lenses } from '../shared/lenses'
import type { Portable } from '../core/export'
import type { LabValues } from '../shared/types'
import './standalone.css'
import './labs.css'
const d: Portable = JSON.parse(document.getElementById('data')!.textContent!)
function Sheet() {
  const [lab, update] = useState(d.lab)
  const change = (v: LabValues) => update((prev) => ({ ...prev, ...v }))
  const idx = d.text.indexOf(d.focus)
  return (
    <>
      <header>
        <Brand />
        <button className="print" onClick={() => window.print()}>
          <Printer size={15} />
          打印或存为 PDF
        </button>
      </header>
      <div className="meta">
        {d.date}　/　
        {d.lab.kind === 'trial'
          ? '对照试读'
          : d.lab.kind === 'capacity'
            ? '全量负载'
            : d.lab.kind === 'story'
              ? '角色知情边界'
              : lenses[d.lens].name}
        　/　{d.mode === 'ai' ? '本机 AI 推演' : d.mode === 'guide' ? '引导提纲' : '内置示例'}
      </div>
      <h1>{d.parts.question}</h1>
      <blockquote>
        {idx >= 0 ? (
          <>
            {d.text.slice(0, idx)}
            <mark>{d.focus}</mark>
            {d.text.slice(idx + d.focus.length)}
          </>
        ) : (
          d.text
        )}
      </blockquote>
      <h2>{d.lens === 'cost' ? '把时间算清楚' : '另一种解释'}</h2>
      <p>{d.parts.alternative}</p>
      <h2>换个条件试试</h2>
      <Lab lens={d.lens} v={lab} change={change} reset={() => update(d.lab)} />
      {d.lens === 'sample' && <Audit value={lab.audit} retain={(s) => change({ audit: s })} portable />}
      <Fork parts={d.parts} v={lab} change={change} />
      <div className="on-paper">
        <p>如果是，{d.parts.positive}</p>
        <p>如果否，{d.parts.negative}</p>
      </div>
      {lab.fork && lab.fork !== 'unknown' && (
        <div className="verify-steps">
          <h2>验证办法</h2>
          <p>{d.parts.check}</p>
        </div>
      )}
      <h2>{d.mode === 'guide' ? '改写思路' : '修订稿'}</h2>
      <div className="revision">{d.parts.rewrite}</div>
      {!!d.refs.length && (
        <>
          <h2>关联资料</h2>
          {d.refs.map((r, i) => (
            <div key={i} className="ref">
              <b>{r.title}</b>
              <p>{r.snippet}</p>
              <small>{r.caption}</small>
            </div>
          ))}
        </>
      )}
      <footer>旁证　·　这是一份离线推演。参数可调，假设与模型建议需要核实。刷新会还原导出时的条件。</footer>
    </>
  )
}
createRoot(document.getElementById('paper')!).render(<Sheet />)
