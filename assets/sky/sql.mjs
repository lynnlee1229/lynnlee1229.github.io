import { t, node, button } from './shared.mjs'
const sample =
  'SELECT event_id, count(*) AS writes, sum(amount) AS total\nFROM writes\nGROUP BY event_id\nHAVING count(*) > 1\nORDER BY event_id'
const reconcile =
  'SELECT sum(amount) AS appended,\n  sum(amount) FILTER (WHERE delivery = 1) AS baseline\nFROM (SELECT *, row_number() OVER (PARTITION BY event_id ORDER BY attempt) AS delivery FROM writes) as ranked'
export function editor(panel) {
  const field = node('textarea', sample, {
    rows: 6,
    spellcheck: false,
    'aria-label': 'SQL',
    maxlength: 5000,
  })
  const buttons = node('div'),
    status = node('p', null, { 'aria-live': 'polite' }),
    out = node('div', null, { class: 'query-output' })
  const run = button(t('运行', 'Run'), () => execute(false)),
    plan = button('EXPLAIN', () => execute(true))
  const reset = button(t('查重复', 'Duplicates'), () => (field.value = sample)),
    sum = button(t('对账', 'Totals'), () => (field.value = reconcile))
  const stop = button(t('停止', 'Stop'), () => shutdown(t('已停止', 'Stopped')))
  stop.hidden = true
  buttons.append(run, plan, reset, sum, stop)
  panel.append(
    node('code', 'writes(event_id, grp, amount, subtotal, attempt)'),
    field,
    buttons,
    status,
    out,
  )
  let worker,
    db,
    conn,
    timer,
    abort,
    blobUrl,
    generation = 0
  function ready(busy) {
    run.disabled = plan.disabled = busy
    stop.hidden = !busy
  }
  function shutdown(msg) {
    generation++
    clearTimeout(timer)
    abort?.abort()
    worker?.terminate()
    if (blobUrl) URL.revokeObjectURL(blobUrl)
    worker = db = conn = abort = blobUrl = null
    ready(false)
    status.textContent = msg
  }
  window.addEventListener('pagehide', () => shutdown(''))
  async function execute(explain) {
    const sql = field.value.trim().replace(/;\s*$/, '')
    if (!/^(SELECT|WITH)\s/i.test(sql) || sql.includes(';')) {
      status.textContent = t('请输入单条 SELECT 或 WITH 查询。', 'Enter a single SELECT or WITH query.')
      return
    }
    const ticket = ++generation
    ready(true)
    out.replaceChildren()
    const timeout = () =>
      shutdown(t('运行超时，已关闭工作线程。', 'Timed out. The worker has been closed.'))
    try {
      if (!conn) {
        status.textContent = t('正在载入 DuckDB…', 'Loading DuckDB…')
        timer = setTimeout(timeout, 120000)
        if (!window.DecompressionStream || !window.WebAssembly?.Exception)
          throw Error(
            t(
              '请使用支持 WebAssembly 异常处理和解压流的浏览器。',
              'WebAssembly exceptions and decompression streams are required.',
            ),
          )
        abort = new AbortController()
        const [lib, res, engine] = await Promise.all([
          import('../vendor/analytics.mjs'),
          fetch('/stream-batch-lab/evidence/checkpoint-recovery.json', { signal: abort.signal }).then(
            (r) => r.json(),
          ),
          fetch('/assets/vendor/duckdb-eh.bin', { signal: abort.signal }).then((r) => {
            if (!r.ok) throw Error('DuckDB ' + r.status)
            return new Response(r.body.pipeThrough(new DecompressionStream('gzip')), {
              headers: { 'Content-Type': 'application/wasm' },
            }).blob()
          }),
        ])
        if (ticket !== generation) return
        const rows = res.runs.fault.append
        if (
          !rows.every(
            ([i, key, v, total, n]) => /^[AB]$/.test(key) && [i, v, total, n].every(Number.isInteger),
          )
        )
          throw Error('Unexpected fixture')
        worker = new Worker('/assets/vendor/duckdb-browser-eh.worker.js')
        db = new lib.AsyncDuckDB(new lib.VoidLogger(), worker)
        blobUrl = URL.createObjectURL(engine)
        await db.instantiate(blobUrl)
        if (ticket !== generation) return
        const c = await db.connect()
        if (ticket !== generation) return
        await c.query(
          "SET enable_external_access=false; SET autoinstall_known_extensions=false; SET autoload_known_extensions=false; SET memory_limit='96MB';",
        )
        const tuples = rows.map(
          ([i, k, v, s, n]) => '(' + i + ",'" + k + "'," + v + ',' + s + ',' + n + ')',
        )
        await c.query(
          'CREATE TABLE writes(event_id INTEGER,grp VARCHAR,amount INTEGER,subtotal INTEGER,attempt INTEGER); INSERT INTO writes VALUES ' +
            tuples.join(','),
        )
        if (ticket !== generation) return
        conn = c
        clearTimeout(timer)
      }
      status.textContent = t('查询中…', 'Running…')
      timer = setTimeout(timeout, 8000)
      const table = await conn.query(
        explain ? 'EXPLAIN ' + sql : 'SELECT * FROM (' + sql + '\n) AS result LIMIT 101',
      )
      if (ticket !== generation) return
      const cols = table.schema.fields,
        rows = table.toArray()
      if (explain) {
        out.append(node('pre', rows.map((r) => r.explain_value).join('\n')))
      } else {
        const grid = node('table'),
          header = node('tr')
        cols.forEach((c) => header.append(node('th', c.name)))
        grid.append(header)
        for (const row of rows.slice(0, 100)) {
          const tr = node('tr')
          cols.forEach((c) => tr.append(node('td', String(row[c.name] ?? 'NULL').slice(0, 1000))))
          grid.append(tr)
        }
        out.append(grid)
      }
      status.textContent = explain
        ? t('DuckDB 执行计划', 'DuckDB query plan')
        : rows.length > 100
          ? t('显示前 100 行', 'First 100 rows')
          : rows.length + t(' 行', ' rows')
    } catch (e) {
      if (ticket === generation)
        shutdown(t('无法运行。', 'Could not run. ') + String(e.message || e).slice(0, 260))
    } finally {
      if (ticket === generation) {
        clearTimeout(timer)
        ready(false)
      }
    }
  }
}
