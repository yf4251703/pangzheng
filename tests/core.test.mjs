import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseTable, targetValues, recount, describeCount, survey, percent } from '../src/core.js'

const csv = (name) =>
  parseTable(readFileSync(new URL('../examples/' + name + '.csv', import.meta.url), 'utf8'))
const sample = () => recount(csv('snapshots'), '慢单', csv('tickets'))
const table = (rows) => parseTable('编号,分类\n' + rows)

test('示例的三个分母和摘要一致', () => {
  const stats = sample()
  assert.deepEqual(stats, {
    rows: 18,
    targetRows: 9,
    seen: 10,
    targetSeen: 1,
    all: 12,
    targetAll: 1,
    complete: true,
  })
  assert.match(describeCount(stats), /50%.*10%.*另有 2 .*8\.33%/)
})
test('只有快照时不推断清单占比', () => {
  const stats = recount(csv('snapshots'), '慢单')
  assert.equal(stats.complete, false)
  assert.match(describeCount(stats), /无法/)
})
test('带引号、换行和逗号的字段与 BOM', () => {
  const t = parseTable('\uFEFF备注,工单号,结案分类\r\n"a,b""c\r\nd",001,慢单\r\nx,1,快单')
  assert.deepEqual(t.rows[0], ['a,b"c\nd', '001', '慢单'])
  assert.equal(t.id, 1)
  assert.equal(t.group, 2)
  assert.equal(recount(t, '慢单').seen, 2)
})
test('Excel 文本保留前导零和长编号', () => {
  const t = parseTable('id\tgroup\n001\t快单\n1\t慢单\n9007199254740992\t快单\n9007199254740993\t快单')
  assert.equal(recount(t, '慢单').seen, 4)
  assert.deepEqual(targetValues(t), ['慢单', '快单'])
})
test('快照内分组变动必须人工核对', () => {
  assert.throws(() => recount(table('X,慢单\nX,快单'), '慢单'), /不同分类/)
})
test('拒绝清单重复、遗漏和相互矛盾的分组', () => {
  const t = table('X,慢单')
  for (const [rows, why] of [
    ['X,慢单\nX,慢单', /重复/],
    ['Y,慢单', /不在完整清单/],
    ['X,快单', /分类不一致/],
  ]) {
    assert.throws(() => recount(t, '慢单', table(rows)), why)
  }
})
test('允许清单中出现快照没见过的分类', () => {
  const out = recount(table('X,快单'), '慢单', table('X,快单\nY,慢单'))
  assert.equal(out.targetSeen, 0)
  assert.equal(out.targetAll, 1)
})
test('空值、选错列和错误格式', () => {
  for (const bad of ['', '编号\n1', '编号,分类', '编号,分类\nA,"慢', '编号,分类\nA,B,C']) {
    assert.throws(() => parseTable(bad))
  }
  assert.throws(() => recount(table(',快单'), '快单'), /空编号/)
  assert.throws(() => recount(table('X,'), '快单'), /空分类/)
  assert.throws(() => recount({ ...table('X,慢单'), id: 1 }, '慢单'), /同一列/)
})
test('公式文本和 HTML 只作为普通字符串', () => {
  const t = table('=SUM(A1),<b>慢单</b>\n__proto__,快单')
  assert.equal(t.rows[0][0], '=SUM(A1)')
  assert.equal(recount(t, '<b>慢单</b>').targetRows, 1)
})
test('大小与行数边界', () => {
  const full = 'X,慢单\n'.repeat(50000)
  assert.equal(table(full).rows.length, 50000)
  assert.throws(() => table(full + 'Y,快单'), /5 万/)
  assert.throws(() => table('字'.repeat(1400000) + ',慢单'), /4 MB/)
})
test('问卷的已知人数、极端情景和示例值', () => {
  assert.deepEqual(survey(800, 200, 190, 50), {
    approval: 95,
    missing: 600,
    lo: 23.75,
    hi: 98.75,
    total: 61.25,
  })
  assert.equal(survey(800, 200, 190, 0).total, 23.75)
  assert.equal(survey(800, 200, 190, 100).total, 98.75)
})
test('无回复与全回复', () => {
  assert.deepEqual(survey(12, 0, 0, 60), { approval: null, missing: 12, lo: 0, hi: 100, total: 60 })
  assert.deepEqual(survey(8, 8, 7, 70), { approval: 87.5, missing: 0, lo: 87.5, hi: 87.5, total: 87.5 })
})
test('不接受矛盾人数、小数人数、非数和非法假设', () => {
  for (const args of [
    [0, 0, 0, 50],
    [10, 11, 2, 5],
    [4, 2, 3, 5],
    [1.3, 1, 1, 3],
    [2, 1, NaN, 50],
    [2, -1, 1, 0],
    [3, 1, 0, 105],
  ]) {
    assert.throws(() => survey(...args))
  }
})
test('小样本穷举验证问卷加权与上下界', () => {
  for (let n = 1; n <= 20; n++)
    for (let r = 0; r <= n; r++)
      for (let y = 0; y <= r; y++)
        for (const a of [0, 10, 33, 50, 100]) {
          const s = survey(n, r, y, a)
          assert.ok(s.lo <= s.total && s.total <= s.hi)
          assert.ok(Math.abs(s.total - (y * 100 + (n - r) * a) / n) < 1e-10)
        }
})
test('极小比例不会被错误表示为 0 或 100', () => {
  assert.equal(percent(0.001), '<0.01%')
  assert.equal(percent(99.999), '>99.99%')
  assert.equal(percent(100), '100%')
  assert.equal(percent(0), '0%')
})

test('许可版本、署名、原文和声明随离线页面一同发布', () => {
  const load = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  const html = load('index.html')
  assert.equal(JSON.parse(load('package.json')).license, 'LicenseRef-MITNA-1.2')
  for (const s of ['LicenseRef-MITNA-1.2', 'Copyright (c) 2026 yf4251703', 'This project involves LLM research.', 'Qxw', 'MITNC-1.0']) {
    assert.ok(load('LICENSE').includes(s))
    assert.ok(load('NOTICE').includes(s))
  }
  for (const name of ['LICENSE', 'NOTICE']) {
    const escaped = load(name).replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('>', '&gt;')
    assert.ok(html.includes('<pre>' + escaped + '</pre>'))
  }
})
