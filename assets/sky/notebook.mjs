import { t, base, $, all, button, node, index } from './shared.mjs'
import { lookup, normalize } from './lookup.mjs'
const get = (key) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}
function pixel() {
  const enabled = document.documentElement.classList.toggle('pixel')
  save('lynn-pixel', enabled ? '1' : '0')
}
if (get('lynn-pixel') === '1') document.documentElement.classList.add('pixel')
const scheme = $('.scheme')
const dark = matchMedia('(prefers-color-scheme:dark)')
function palette() {
  const active = getComputedStyle(document.documentElement).colorScheme
  scheme.title = active === 'dark' ? t('切换浅色', 'Use light theme') : t('切换深色', 'Use dark theme')
  window.dispatchEvent(new Event('palette-change'))
}
function toggle() {
  const next = getComputedStyle(document.documentElement).colorScheme === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = next
  save('lynn-theme', next)
  palette()
}
scheme.hidden = false
scheme.onclick = toggle
dark.addEventListener('change', palette)
palette()
const key = 'lynn-recent-' + base
function history() {
  try {
    const rows = JSON.parse(get(key))
    return Array.isArray(rows) ? rows.filter((x) => typeof x === 'string').slice(0, 5) : []
  } catch {
    return []
  }
}
if ($('.article-main'))
  save(
    key,
    JSON.stringify([location.pathname, ...history().filter((x) => x !== location.pathname)].slice(0, 5)),
  )
const kind = (p) =>
  p.topic === 'lab' ? t('实验', 'Lab') : p.topic === 'tool' ? t('工具', 'Tool') : t('笔记', 'Note')
const form = $('#search-form')
if (form) {
  const field = $('#search-input'),
    out = $('#search-results'),
    status = $('#search-status'),
    lang = form.dataset
  let timer
  async function search() {
    const query = field.value.trim()
    out.replaceChildren()
    if (!query) {
      status.textContent = lang.prompt
      return
    }
    status.textContent = lang.loading
    try {
      const items = await index()
      if (query !== field.value.trim()) return
      const hits = lookup(items, query)
      status.textContent = hits.length ? hits.length + ' ' + lang.found : lang.none
      for (const p of hits) {
        const row = node('article', null, { class: 'article-row' })
        const h = node('h3')
        h.append(node('a', p.title, { href: p.url }))
        row.append(node('span', kind(p), { class: 'eyebrow' }), h, node('p', p.description))
        out.append(row)
      }
    } catch {
      status.textContent = lang.error
    }
  }
  field.addEventListener('input', () => {
    clearTimeout(timer)
    timer = setTimeout(search, 120)
  })
  form.addEventListener('submit', (e) => {
    e.preventDefault()
    clearTimeout(timer)
    search()
  })
}
const dialog = node('dialog', null, {
  class: 'finder',
  'aria-label': t('搜索与命令', 'Search and commands'),
})
const input = node('input', null, {
  type: 'text',
  autocomplete: 'off',
  spellcheck: 'false',
  'aria-label': t('搜索', 'Search'),
  maxlength: '150',
})
const bar = node('div'),
  list = node('div', null, { class: 'list' }),
  status = node('p', null, { class: 'finder-status', 'aria-live': 'polite' })
const esc = button('Esc', () => dialog.close(), { 'aria-label': t('关闭', 'Close') })
bar.append(input, esc)
dialog.append(bar, status, list)
document.body.append(dialog)
let cursor = 0,
  version = 0
const commands = [
  ['home', t('首页', 'Home'), base],
  ['labs', t('实验室', 'Learning labs'), base + 'websites/#learning-labs'],
  ['projects', t('实验与工具', 'Projects and tools'), base + 'websites/'],
  ['map', t('技术图谱', 'Knowledge graph'), base + '#atlas'],
  ['notes', t('全部文章', 'All articles'), base + 'archive/'],
  ['about', t('关于我', 'About'), base + 'about/'],
  ['offline', t('离线工具', 'Offline tools'), base + 'offline-tools/'],
  ['theme', t('切换配色', 'Switch theme'), toggle],
  ['pixel', t('切换像素模式', 'Toggle pixel mode'), pixel],
  ['clear', t('清除阅读记录', 'Clear recent articles'), () => save(key, '[]')],
]
function add(label, tag, target) {
  const el =
    typeof target === 'function'
      ? button(label, () => {
          dialog.close()
          target()
        })
      : node('a', label, { href: target })
  if (el.tagName === 'A') el.addEventListener('click', () => dialog.close())
  el.append(node('small', tag))
  list.append(el)
}
function pick(i) {
  const count = list.children.length
  if (!count) return
  cursor = (i + count) % count
  Array.from(list.children).forEach((e, j) => e.classList.toggle('picked', j === cursor))
  if (dialog.open) list.children[cursor].scrollIntoView({ block: 'nearest' })
}
function shortcuts() {
  for (const [cmd, label, target] of commands.slice(1, 8)) add(label, '>' + cmd, target)
  add(t('打开终端', 'Open terminal'), '>_', () => open('>'))
}
async function suggest() {
  const ticket = ++version,
    text = input.value.trim(),
    terminal = text.startsWith('>'),
    query = normalize(terminal ? text.slice(1) : text)
  dialog.classList.toggle('terminal', terminal)
  list.replaceChildren()
  if (terminal) {
    status.textContent = t(
      '本地命令 · help 查看全部 · search 关键词',
      'Local commands · help for all · search keywords',
    )
    if (query === 'search') {
      status.textContent = t('输入 search 和关键词', 'Type search followed by keywords')
      return
    }
    if (!query.startsWith('search ')) {
      for (const [cmd, label, target] of commands)
        if (!query || query === 'help' || cmd.startsWith(query)) add(cmd, label, target)
      if (!list.children.length)
        status.textContent = t(
          '未知命令，输入 help 查看列表。',
          'Unknown command. Type help for the list.',
        )
      pick(0)
      return
    }
  }
  status.textContent = t('搜索中…', 'Searching…')
  const q = terminal ? query.slice(7) : query
  if (!q) {
    shortcuts()
    pick(0)
  }
  try {
    const data = await index()
    if (ticket !== version || !dialog.open) return
    const hits = q
      ? lookup(data, q)
      : history()
          .map((u) => data.find((p) => p.url === u))
          .filter(Boolean)
    if (!q) list.replaceChildren()
    hits.slice(0, 24).forEach((p) => add(p.title, q ? kind(p) : t('最近', 'Recent'), p.url))
    if (!q) {
      shortcuts()
    }
    status.textContent = q
      ? hits.length
        ? Math.min(hits.length, 24) + ' / ' + hits.length + '　↑ ↓　Enter'
        : t('无结果，试试检查点、GeoData 或 Java。', 'No results. Try checkpoint, GeoData or Java.')
      : t(
          '最近阅读与快捷入口　·　输入 > 查看命令',
          'Recent reading and shortcuts  ·  Type > for commands',
        )
    pick(0)
  } catch {
    if (ticket !== version) return
    status.textContent = t('索引暂时不可用，仍可浏览专题。', 'Index unavailable. Browse topics instead.')
    add(t('专题', 'Topics'), '→', base + 'topics/')
  }
}
function open(value = '') {
  input.value = value
  input.placeholder = t('查笔记、实验和工具，或输入 >', 'Find notes, labs and tools, or type >')
  if (!dialog.open) dialog.showModal()
  input.focus()
  suggest()
}
if (dialog.showModal) {
  const hot = $('.find')
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) $('kbd', hot).textContent = 'Ctrl K'
  hot.onclick = (e) => {
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      e.preventDefault()
      open()
    }
  }
  const trigger = $('.console-trigger')
  trigger.hidden = false
  trigger.onclick = () => open('>')
  dialog.addEventListener('close', () => {
    if (!dialog.open) {
      version++
      input.value = ''
    }
  })
  document.addEventListener('keydown', (e) => {
    if (e.isComposing) return
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      dialog.open ? dialog.close() : open()
      return
    }
    if (
      !dialog.open &&
      e.key === '/' &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.target.closest('input,textarea,select,[contenteditable]')
    ) {
      e.preventDefault()
      open()
    }
  })
  input.oninput = suggest
  input.onkeydown = (e) => {
    if (e.isComposing) return
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault()
      pick(cursor + (e.key === 'ArrowDown' ? 1 : -1))
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (/^>\s*help$/i.test(input.value.trim())) {
        input.value = '>'
        suggest()
        return
      }
      list.children[cursor]?.click()
    }
  }
  dialog.addEventListener('click', (e) => {
    const r = dialog.getBoundingClientRect()
    if (
      e.target === dialog &&
      (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    )
      dialog.close()
  })
}
