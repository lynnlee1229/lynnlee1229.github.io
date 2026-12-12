import { t, $, node, button, draw, repaint, motion } from './shared.mjs'
// City-scale reference points only. Work milestones intentionally have no location.
// https://ungegn.un.org/dashboard/cities/details?id=2260 and https://simplemaps.com/data/cn-cities
const cities = [
  [118.78, 32.06],
  [114.3, 30.59],
]
const chapters = [
  [
    '2017',
    t('东南大学', 'Southeast University'),
    t('从南京出发，学习地理信息科学。', 'I studied geographic information science in Nanjing.'),
  ],
  [
    '2021',
    t('武汉大学', 'Wuhan University'),
    t(
      '从地图制图学走向时空大数据计算，研究轨迹处理与空间连接。',
      'In Wuhan I worked on spatiotemporal computing, trajectory processing and spatial joins.',
    ),
  ],
  [
    '2023',
    t('阿里云', 'Alibaba Cloud'),
    t(
      '实习期间用 Flink 做多源数据同步，把批量计算延伸到持续变化的数据流。',
      'I worked on continuous data synchronization with Flink during my internship.',
    ),
  ],
  [
    '2024',
    t('腾讯广告', 'Tencent Ads'),
    t(
      '把实时计算用在广告行为数据上，关注对账、数据质量和故障恢复。',
      'I work on advertising event streams, reconciliation, data quality and recovery at Tencent Ads.',
    ),
  ],
  [
    t('现在', 'Now'),
    t('数据与 Agent', 'Data and agents'),
    t(
      '把数据查询、证据检索与执行回放串成可核查的工作流。',
      'I connect queries, evidence retrieval and replay so that each step can be checked.',
    ),
  ],
]
const host = $('#journey'),
  canvas = node('canvas', null, {
    role: 'img',
    'aria-label': t('求学城市，南京和武汉', 'University cities, Nanjing and Wuhan'),
  })
const card = node('div'),
  years = node('div', null, { class: 'years' }),
  name = node('h2'),
  text = node('p'),
  meta = node('small')
let selected = 1,
  arcs = [],
  angle = 0,
  zoom = 1,
  raf
const buttons = chapters.map(([year], i) => button(year, () => select(i)))
years.append(...buttons)
card.append(meta, name, text, years)
host.append(canvas, card)
host.hidden = false
const rad = Math.PI / 180
function render() {
  draw(canvas, ({ g, w, h, line, circle, label }) => {
    const r = Math.min(w, h) * 0.46,
      x = w / 2,
      y = h / 2,
      lat = 31 * rad,
      lon = 116 + angle
    function project([u, v]) {
      const a = (u - lon) * rad,
        b = v * rad,
        c = Math.cos(b),
        s = Math.sin(b),
        e = c * Math.cos(a)
      return [
        x + r * zoom * c * Math.sin(a),
        y - r * zoom * (Math.cos(lat) * s - Math.sin(lat) * e),
        Math.sin(lat) * s + Math.cos(lat) * e,
      ]
    }
    const path = (pts, c, weight) => {
      g.beginPath()
      let seen = false
      for (const point of pts) {
        const [a, b, z] = project(point)
        if (z > 0) {
          if (seen) g.lineTo(a, b)
          else g.moveTo(a, b)
        }
        seen = z > 0
      }
      g.strokeStyle = c
      g.lineWidth = weight
      g.stroke()
    }
    const shade = g.createRadialGradient(x - r * 0.36, y - r * 0.55, 1, x, y, r * 1.26)
    shade.addColorStop(0, '#145b66')
    shade.addColorStop(1, '#061524')
    circle(x, y, r, shade, '#56b4ba')
    g.save()
    g.clip()
    for (let j = -180; j < 180; j += 10)
      path(
        Array.from({ length: 91 }, (_, k) => [j, k * 2 - 90]),
        '#96e2da35',
        0.75,
      )
    for (let j = -80; j <= 80; j += 10)
      path(
        Array.from({ length: 181 }, (_, k) => [k * 2 - 180, j]),
        '#96e2da35',
        0.75,
      )
    arcs.forEach((pts) => path(pts, '#77dfcfab', 1.1))
    g.restore()
    const points = cities.map(project)
    if (selected !== 0) {
      g.strokeStyle = '#ffb578'
      g.lineWidth = 1.6
      g.beginPath()
      g.moveTo(points[0][0], points[0][1])
      g.quadraticCurveTo(x, y - r * 0.23, points[1][0], points[1][1])
      g.stroke()
    }
    points.forEach(([u, v], i) => {
      const primary = i === selected || selected > 1
      const c = primary ? '#ffbd7d' : '#9adaca'
      const dx = i ? -1 : 1,
        dy = i ? 1 : -1
      circle(u, v, primary ? 4 : 2.8, c, '#14242b')
      const end = [x + dx * r * 0.44, y + dy * r * 0.38]
      line([[u, v], [u + dx * r * 0.2, end[1]], end], c)
      label(i ? t('武汉', 'Wuhan') : t('南京', 'Nanjing'), x + dx * r * 0.49, end[1] - 11, c, 12)
    })
  })
}
function select(i) {
  selected = i
  const [year, title, desc] = chapters[i]
  name.textContent = title
  text.textContent = desc
  meta.textContent =
    year +
    '   /   ' +
    (i < 2
      ? t('求学城市', 'EDUCATION')
      : t('职业经历 · 地图仅标注求学城市', 'WORK · MAP SHOWS STUDY CITIES'))
  buttons.forEach((b, k) => b.setAttribute('aria-pressed', i === k))
  const start = performance.now(),
    a = angle,
    z = zoom,
    target = [4, -4, 0, 2, 0][i],
    scale = [2.6, 2.6, 1.5, 1.25, 1][i]
  cancelAnimationFrame(raf)
  function tick(now) {
    const p = motion.matches ? 1 : 1 - Math.pow(1 - Math.min(1, (now - start) / 620), 3)
    angle = a + (target - a) * p
    zoom = z + (scale - z) * p
    render()
    if (p < 1) raf = requestAnimationFrame(tick)
  }
  tick(start)
}
repaint(canvas, render)
fetch('/assets/vendor/land.json')
  .then((r) => r.json())
  .then(({ arcs: paths, transform: { scale, translate } }) => {
    arcs = paths.map((path) => {
      let a = 0,
        b = 0
      return path.map(([dx, dy]) => [
        (a += dx) * scale[0] + translate[0],
        (b += dy) * scale[1] + translate[1],
      ])
    })
    render()
  })
  .catch(() => {
    canvas.hidden = true
    host.style.gridTemplateColumns = '1fr'
  })
select(1)
