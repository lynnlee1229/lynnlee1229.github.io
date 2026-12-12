import { t, $, all, node, button, draw, repaint, motion } from './shared.mjs'

const article = $('.article-main'),
  slug = $('.article-shell').dataset.slug
const prose = $('.prose'),
  meter = $('.reading-progress'),
  side = $('.article-toc'),
  toc = $('details', side)
const links = all('#TableOfContents a'),
  sections = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))))
const headings = all('h2', prose)
const narrow = matchMedia('(max-width:790px)')
const diagram = $('#diagram')
const steps = {
  'flink-backpressure-checkpoints': [
    ['Source', 'Process', 'Slow sink'],
    ['Input', 'Fixed response', 'Compare'],
    ['Barrier', 'Alignment', 'Snapshot'],
    ['Barrier', 'In-flight data', 'Snapshot'],
    ['Burst', 'Recovery', 'Reconcile'],
  ],
  'mysql-index-explain': [
    ['account_id', 'event_type', 'event_time'],
    ['EXPLAIN', 'Index range', 'Rows read'],
    ['Distribution', 'Sort', 'Read cost'],
    ['Before', 'After', 'Write cost'],
  ],
  'flink-deduplication-tradeoffs': [
    ['Source + ID', 'TTL', 'State size'],
    ['Source offset', 'Keyed state', 'Sink'],
    ['Check ID', 'Redis', 'Write'],
    ['Event ID', 'Integer', 'Bit offset'],
    ['Replay', 'Duplicates', 'Verify'],
  ],
  'java-threadpool-backpressure': [
    ['Arrival', 'Queue', 'Workers'],
    ['16 workers', '256 queued', 'Reject'],
    ['Deadline', 'Reject', 'Caller'],
    ['Queue time', 'Run time', 'End to end'],
    ['Burst', 'Peak', 'Drain'],
  ],
  'agent-evaluation-replay': [
    ['Request', 'Evidence', 'Claim'],
    ['Rules', 'Model', 'Review'],
    ['Fixture', 'Simulation', 'Live'],
    ['Baseline', 'Candidate', 'Delta'],
    ['Regressions', 'Review', 'Release'],
  ],
}[slug]
const canvas = node('canvas', null, { 'aria-hidden': 'true' }),
  caption = node('p')
let section = -1,
  link = -1,
  frame = 0
function flow() {
  const track = steps?.[section]
  diagram.hidden = !track
  if (!track) return
  caption.textContent = track.join(' → ')
  draw(canvas, ({ w, h, line, circle, label, colors }) => {
    const [ink, sub, accent, hot, rule, bg] = colors
    const barrier = slug === 'flink-backpressure-checkpoints' && [2, 3].includes(section)
    if (barrier) {
      for (const [i, y] of [35, 70].entries()) {
        line(
          [
            [8, y],
            [w - 14, y],
          ],
          sub,
        )
        const x = section === 2 && i === 0 ? w * 0.3 : w * 0.7
        for (let k = 0; k < 7; k++) circle(16 + (k * (w - 40)) / 7, y, 4, k < 4 ? accent : rule)
        line(
          [
            [x, y - 11],
            [x, y + 11],
          ],
          hot,
          4,
        )
      }
      label(section === 2 ? 'ALIGN' : 'IN-FLIGHT', w / 2, 102, ink)
    } else {
      track.forEach((s, i) => {
        const y = 19 + i * 37
        if (i < 2)
          line(
            [
              [19, y],
              [19, y + 37],
            ],
            sub,
            1.2,
          )
        circle(19, y, 7, bg, i === 2 ? hot : accent)
        circle(19, y, 3, i === 2 ? hot : accent)
        label(s, 39, y, ink, 12, 'left')
      })
    }
  })
  if (!motion.matches && canvas.animate)
    canvas.animate(
      [
        { transform: 'translateY(5px)', opacity: 0.5 },
        { transform: 'translateY(0)', opacity: 1 },
      ],
      { duration: 240 },
    )
}
if (steps) {
  diagram.append(canvas, caption)
  repaint(canvas, flow)
}
function layout() {
  toc.open = !narrow.matches
  if (steps) {
    if (narrow.matches) toc.append(diagram)
    else side.append(diagram)
  }
  side.hidden = !links.length
}
layout()
narrow.addEventListener('change', layout)
toc.addEventListener('toggle', () => {
  if (steps && toc.open) flow()
})
links.forEach((a) =>
  a.addEventListener('click', () => {
    if (narrow.matches) toc.open = false
  }),
)
function progress() {
  frame = 0
  const box = article.getBoundingClientRect(),
    r = Math.max(0, Math.min(1, (80 - box.top) / Math.max(1, box.height - innerHeight + 80)))
  meter.style.transform = 'scaleX(' + r + ')'
  const current = (items) =>
    items.reduce(
      (found, x, i) =>
        x && x.getBoundingClientRect().top <= Math.min(190, innerHeight * 0.27) ? i : found,
      0,
    )
  const k = current(sections)
  if (k !== link) {
    links[link]?.removeAttribute('aria-current')
    links[k]?.setAttribute('aria-current', 'location')
    link = k
  }
  if (steps) {
    const next = current(headings)
    if (section !== next) {
      section = next
      flow()
    }
  }
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(progress)
}
window.addEventListener('scroll', schedule, { passive: true })
window.addEventListener('resize', schedule)
new ResizeObserver(schedule).observe(article)
progress()

// Native fragment links remain usable for readers sharing a highlighted line.
const blocks = all('pre', prose)
blocks.forEach((pre, i) => {
  const code = $('code', pre)
  if (!code) return
  const text = code.innerText
  const tools = node('div', null, { class: 'code-tools' })
  const copy = button(t('复制代码', 'Copy'), async () => {
    try {
      await navigator.clipboard.writeText(text)
      copy.textContent = t('已复制', 'Copied')
    } catch {
      const r = document.createRange()
      r.selectNodeContents(code)
      const s = window.getSelection()
      s.removeAllRanges()
      s.addRange(r)
      copy.textContent = t('已选中', 'Selected')
    }
    setTimeout(() => (copy.textContent = t('复制代码', 'Copy')), 1500)
  })
  tools.append(node('small', code.dataset.lang || 'CODE'), copy)
  pre.before(tools)
  Array.from(code.children)
    .filter((x) => x.style.display === 'flex')
    .forEach((line, j) => {
      line.id = 'block-' + (i + 1) + '-L' + (j + 1)
      const link = node('a', '', {
        'aria-label': t('定位第 ' + (j + 1) + ' 行', 'Go to line ' + (j + 1)),
        href: '#' + line.id,
        'data-no': j + 1,
        class: 'lineno',
      })
      line.prepend(link)
    })
})
if (/^#block-\d+-L\d+$/.test(location.hash))
  document.getElementById(location.hash.slice(1))?.scrollIntoView()
if (
  [
    'mysql-index-explain',
    'flink-deduplication-tradeoffs',
    'ads-event-contract',
    'flink-backpressure-checkpoints',
  ].includes(slug)
) {
  const last = headings.at(-1) || null
  const panel = node('section', null, { class: 'query-box', id: 'sql-lab' })
  const title = node('h3', t('试着查出哪两条事件写了两次', 'Find the two replayed events'))
  const desc = node(
    'p',
    t(
      '用 DuckDB 查询 Flink 实验保存的 10 行追加记录。首次运行按需载入约 7 MiB 的压缩引擎，计算在本机完成。',
      'Use DuckDB to query the ten recorded writes from the Flink run. The first query loads a compressed 7 MiB engine on demand. Computation stays in your browser.',
    ),
  )
  const start = button(t('打开 SQL 实验', 'Open SQL lab'), async () => {
    try {
      const m = await import('./sql.mjs')
      m.editor(panel)
      start.remove()
    } catch {
      start.textContent = t('重新打开', 'Try again')
    }
  })
  panel.append(node('span', 'DUCKDB / WASM', { class: 'eyebrow' }), title, desc, start)
  prose.insertBefore(panel, last)
  const shortcut = node('a', t('运行 SQL ↓', 'Run SQL ↓'), { href: '#sql-lab' })
  $('.article-meta').append(shortcut)
  if (location.hash === '#sql-lab') panel.scrollIntoView()
}
