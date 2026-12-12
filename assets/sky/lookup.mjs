const aliases = [
  ['检查点', 'checkpoint', '检查点恢复'],
  ['背压', 'backpressure'],
  ['死锁', 'deadlock'],
  ['流式计算', '实时计算', 'streaming'],
  ['异步', 'async'],
  ['并发', 'concurrency'],
  ['分布式', 'distributed'],
  ['去重', 'deduplication'],
  ['轨迹', 'trajectory', 'trajectories', 'geodata'],
  ['空间数据', 'geodata', 'spatial'],
  ['agent', '智能体'],
  ['字幕', 'captionfix', 'subtitle'],
  ['广告系统', 'advertising'],
  ['预测误差', 'forecast'],
  ['索引', 'index'],
  ['证据', 'evidence'],
  ['队列', 'queue'],
  ['线程池', 'thread pool'],
  ['地理', 'geojson'],
  ['实时', 'real-time'],
  ['计算器', 'calculator'],
  ['数据库', 'database'],
  ['实验室', 'lab'],
]
export const normalize = (s) => s.normalize('NFKC').trim().toLowerCase()
function close(word, term) {
  if (Math.abs(word.length - term.length) > 1) return false
  let i = 0,
    j = 0,
    miss = 0
  while (i < word.length && j < term.length) {
    if (word[i] === term[j]) {
      i++
      j++
      continue
    }
    if (++miss > 1) return false
    if (word.length === term.length && word[i] === term[j + 1] && word[i + 1] === term[j]) {
      i += 2
      j += 2
      continue
    }
    if (word.length >= term.length) i++
    if (word.length <= term.length) j++
  }
  return miss + word.length - i + term.length - j <= 1
}
const cache = new WeakMap()
function fields(p) {
  if (!cache.has(p)) {
    const name = normalize(p.title + ' ' + (p.id || ''))
    const about = normalize([p.description, p.topic, ...p.tags].join(' '))
    cache.set(p, [name, about, normalize(p.content), (name + ' ' + about).split(/\W+/)])
  }
  return cache.get(p)
}
export function lookup(items, q) {
  const terms = normalize(q)
    .slice(0, 150)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => [
      word,
      ...aliases
        .filter((a) => a.includes(word))
        .flat()
        .filter((v) => v !== word),
    ])
  if (!terms.length) return []
  const found = []
  for (const p of items) {
    const [name, about, body, words] = fields(p)
    let score = 0
    for (const group of terms) {
      let best = 0
      group.forEach((value, i) => {
        const quality = name.includes(value)
          ? 10
          : about.includes(value)
            ? 5
            : body.includes(value)
              ? 2
              : 0
        best = Math.max(best, quality * (i ? 0.85 : 1))
      })
      if (!best && /^[a-z]{4,24}$/.test(group[0]) && words.some((w) => close(w, group[0]))) best = 1
      if (!best) {
        score = 0
        break
      }
      score += best
    }
    if (score) found.push({ p, score })
  }
  return found.sort((a, b) => b.score - a.score).map((x) => x.p)
}
