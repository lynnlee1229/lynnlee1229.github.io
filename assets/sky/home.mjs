import { t, $, all, motion, button, near } from './shared.mjs'
import { planet } from './orbit.mjs'
const tape = $('.sequence'),
  sky = $('#sky'),
  list = $('.events'),
  detail = $('.inspector')
const rows = { base: JSON.parse(tape.dataset.base), fault: JSON.parse(tape.dataset.fault) }
const orders = Object.fromEntries(
  Object.entries(rows).map(([key, data]) => [key, data.map((row) => row[0])]),
)
const globe = planet(sky, orders)
let run = 'fault',
  playing = 0,
  selected = -1,
  animation
const faultText = $('#explanation').textContent
const pad = (n) => String(n).padStart(2, '0')
function paint(n) {
  const written = rows[run].slice(0, n),
    sum = written.reduce((s, r) => s + r[2], 0)
  const diff = written.reduce((s, [id, , v], i) => s + (orders[run].indexOf(id) === i ? 0 : v), 0)
  $('.sum b').textContent = sum
  $('.sum div span').textContent = diff ? '+' + diff : ''
  const complete = n === rows[run].length
  $('.telemetry').textContent = complete
    ? pad(rows.base.length) + ' IN / ' + pad(n) + ' WRITES'
    : n === 6 && run === 'fault'
      ? 'FAILURE / RESTORE'
      : n === 4 && run === 'fault'
        ? 'CHECKPOINT 01'
        : 'WRITE / ' + pad(n)
  Array.from(list.children).forEach((el, i) => {
    el.classList.toggle('pending', i >= n)
    el.classList.toggle('current', !complete && n === i + 1)
    el.setAttribute('aria-pressed', i === selected)
  })
}
function inspect(i) {
  if (i < 0) return
  cancelAnimationFrame(animation)
  selected = i === selected ? -1 : i
  const [id, key, amount, sub, attempt] = rows[run][i]
  const duplicate = orders[run].indexOf(id) !== i
  detail.hidden = selected < 0
  detail.textContent = t(
    '第 ' +
      (i + 1) +
      ' 次写入 · 序号 ' +
      id +
      ' · 金额 ' +
      amount +
      ' · ' +
      key +
      ' 组累计 ' +
      sub +
      ' · ' +
      (duplicate ? '重复追加，文件多计 ' + amount : attempt ? '恢复后首次写入' : '初次写入'),
    'Write ' +
      (i + 1) +
      ' · Event ' +
      id +
      ' · Amount ' +
      amount +
      ' · ' +
      key +
      ' subtotal ' +
      sub +
      ' · ' +
      (duplicate
        ? 'Repeated, file overcounts by ' + amount
        : attempt
          ? 'First write after recovery'
          : 'First write'),
  )
  paint(rows[run].length)
  globe.render(run, rows[run].length, selected)
}
function render(animate) {
  cancelAnimationFrame(animation)
  selected = -1
  detail.hidden = true
  const fault = run === 'fault',
    data = rows[run]
  all('[data-run]').forEach((el) => el.setAttribute('aria-pressed', el.dataset.run === run))
  $('#explanation').textContent = fault
    ? faultText
    : t(
        '没有故障时，8 条事件各写入一次。A 组金额 56，B 组金额 68，合计 124。',
        'Without a failure each event is written once. Group A contributes 56 and group B adds 68 for a total of 124.',
      )
  $('.dup').textContent = fault
    ? t('橙色为重复写入', 'Repeats in orange')
    : t('每条只写一次', 'No repeats')
  list.replaceChildren(
    ...data.map(([id, , amount], i) => {
      const repeat = orders[run].indexOf(id) !== i
      return button(id, () => inspect(i), {
        class: repeat ? 'repeated' : '',
        'aria-label': t(
          '写入 ' + (i + 1) + '，事件 ' + id + '，金额 ' + amount + (repeat ? '，重复' : ''),
          'Write ' + (i + 1) + ', event ' + id + ', amount ' + amount + (repeat ? ', repeated' : ''),
        ),
      })
    }),
  )
  if (!animate || motion.matches) {
    paint(data.length)
    globe.render(run, data.length)
    return
  }
  const start = performance.now()
  playing = -1
  function tick(now) {
    let p = Math.max(0, (now - start) / 275)
    if (fault && p > 6) p = Math.max(6, p - 2)
    p = Math.min(data.length, p)
    if (Math.floor(p) !== playing) {
      playing = Math.floor(p)
      paint(playing)
    }
    globe.render(run, p)
    if (p < data.length) animation = requestAnimationFrame(tick)
  }
  animation = requestAnimationFrame(tick)
}
$('.orbit-controls').hidden = false
all('[data-run]').forEach(
  (b) =>
    (b.onclick = () => {
      run = b.dataset.run
      render(true)
    }),
)
$('.replay').onclick = () => render(true)
motion.addEventListener('change', () => render(false))
sky.onclick = (e) => inspect(globe.hit(e.offsetX, e.offsetY))
sky.onpointermove = (e) => {
  sky.style.cursor = globe.hit(e.offsetX, e.offsetY) < 0 ? 'default' : 'pointer'
}
render(false)
if (!motion.matches && !navigator.connection?.saveData) {
  let pending
  const orbit = $('.orbital')
  orbit.addEventListener('pointermove', (e) => {
    if (
      e.pointerType !== 'mouse' ||
      motion.matches ||
      $('.pause').getAttribute('aria-pressed') === 'true'
    )
      return
    const box = orbit.getBoundingClientRect()
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame(() => {
      sky.style.translate =
        ((e.clientX - box.left) / box.width - 0.5) * 13 +
        'px ' +
        ((e.clientY - box.top) / box.height - 0.5) * 9 +
        'px'
    })
  })
  const reset = () => {
    cancelAnimationFrame(pending)
    sky.style.translate = ''
  }
  orbit.addEventListener('pointerleave', reset)
  motion.addEventListener('change', reset)
  if (navigator.gpu)
    (window.requestIdleCallback || setTimeout)(() =>
      import('./nebula.mjs').then((m) => m.nebula($('#nebula'))).catch(() => {}),
    )
}
near($('.bench'), () => import('./bench.mjs').then((m) => m.setup(rows)).catch(() => {}))
near($('#atlas'), () => import('./atlas.mjs').then((m) => m.setup()).catch(() => {}), '160px')
