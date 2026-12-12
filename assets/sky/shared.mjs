export const zh = document.documentElement.lang.startsWith('zh'),
  t = (cn, en) => (zh ? cn : en)
export const base = document.body.dataset.root,
  $ = (q, root = document) => root.querySelector(q),
  all = (q, root = document) => Array.from(root.querySelectorAll(q))
export const motion = matchMedia('(prefers-reduced-motion: reduce)')
export function node(tag, text, attrs = {}) {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  return el
}
export function button(label, fn, attrs = {}) {
  const el = node('button', label, { type: 'button', ...attrs })
  el.addEventListener('click', fn)
  return el
}
export function near(el, fn, margin = '300px') {
  if (!el) return
  if (!window.IntersectionObserver) {
    fn()
    return
  }
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect()
        fn()
      }
    },
    { rootMargin: margin },
  )
  io.observe(el)
}
export function draw(canvas, fn) {
  const r = canvas.getBoundingClientRect(),
    d = Math.min(2, devicePixelRatio || 1)
  if (!r.width || !r.height) return
  canvas.width = Math.round(r.width * d)
  canvas.height = Math.round(r.height * d)
  const g = canvas.getContext('2d')
  if (!g) return
  const style = getComputedStyle(canvas)
  const colors = ['type', 'sub', 'accent', 'hot', 'divider', 'paper', 'panel'].map((k) =>
    style.getPropertyValue('--' + k).trim(),
  )
  g.scale(d, d)
  g.lineJoin = g.lineCap = 'round'
  const line = (points, c, width = 1, dashed = false) => {
    g.beginPath()
    g.strokeStyle = c
    g.lineWidth = width
    g.setLineDash(dashed ? [5, 4] : [])
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.stroke()
    g.setLineDash([])
  }
  const circle = (x, y, r, c, stroke) => {
    g.beginPath()
    g.arc(x, y, r, 0, 2 * Math.PI)
    g.fillStyle = c
    g.fill()
    if (stroke) {
      g.strokeStyle = stroke
      g.lineWidth = 1.4
      g.stroke()
    }
  }
  const label = (str, x, y, c = colors[0], size = 12, align = 'center') => {
    g.fillStyle = c
    g.font = '500 ' + size + 'px Menlo,monospace'
    g.textAlign = align
    g.textBaseline = 'middle'
    g.fillText(str, x, y)
  }
  fn({ g, w: r.width, h: r.height, colors, line, circle, label })
}
export function repaint(canvas, fn) {
  const ro = new ResizeObserver(fn)
  ro.observe(canvas)
  window.addEventListener('palette-change', fn)
  return () => {
    ro.disconnect()
    window.removeEventListener('palette-change', fn)
  }
}
let inventory
export function index() {
  return (inventory ||= fetch(base + 'index.json')
    .then((r) => {
      if (!r.ok) throw Error()
      return r.json()
    })
    .catch((e) => {
      inventory = null
      throw e
    }))
}
