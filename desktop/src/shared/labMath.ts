export const nice = (n: number, d = 1) =>
  Number(n.toFixed(d)).toLocaleString('zh-CN', { maximumFractionDigits: d })
export function cost(hours: number, before: number, after: number, weekly: number) {
  const saving = Number((before - after).toFixed(5))
  const times = saving > 0 ? Math.ceil((60 * hours) / saving - 1e-9) : Infinity
  return { times, weeks: Math.ceil(times / weekly), saving }
}
export function compareReaders(aGo: number, aStop: number, bGo: number, bStop: number) {
  const aTotal = aGo + aStop,
    bTotal = bGo + bStop
  const a = aTotal > 0 ? (aGo / aTotal) * 100 : null,
    b = bTotal > 0 ? (bGo / bTotal) * 100 : null
  const delta = a === null || b === null ? null : b - a
  return {
    a,
    b,
    aTotal,
    bTotal,
    delta,
    description:
      delta === null
        ? '两版都有人试读后，才可以比较。'
        : Math.abs(delta) < 1e-7
          ? '这一轮两组的续读比例相同。'
          : '这一轮改版组的续读比例比原版组' +
            (delta > 0 ? '高 ' : '低 ') +
            nice(Math.abs(delta), 2) +
            ' 个百分点。',
  }
}
