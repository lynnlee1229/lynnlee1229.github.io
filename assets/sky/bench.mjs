import { t, $, all, node, button, draw, repaint } from './shared.mjs'
import { haversine } from '/geodata-lab/assets/engine.mjs'

export function setup(rows) {
  const ui = $('#experiment')
  const menu = all('[data-lab]')
  const tabs = menu.map((a, i) => {
    const b = button('', () => choose(i), { 'aria-controls': 'experiment' })
    b.append(...a.childNodes)
    b.lastChild.textContent = '→'
    a.replaceWith(b)
    return b
  })
  let cleanup
  function choose(i) {
    cleanup?.()
    tabs.forEach((b, j) => b.setAttribute('aria-pressed', i === j))
    const copy = node('div'),
      box = node('div', null, { class: 'demo-plot' }),
      canvas = node('canvas', null, { 'aria-hidden': 'true' })
    const heading = node('h3'),
      desc = node('p'),
      actions = node('div', null, { class: 'demo-actions' }),
      result = node('output', null, { 'aria-live': 'polite' })
    copy.append(
      node('span', i === 5 ? t('实测回放', 'RECORDED RUN') : t('交互模型', 'MODEL'), {
        class: 'eyebrow',
      }),
      heading,
      desc,
      actions,
      result,
      node('a', menu[i].dataset.name + ' ↗', { href: menu[i].getAttribute('href') }),
    )
    box.append(canvas)
    ui.replaceChildren(copy, box)
    function plot() {
      draw(canvas, ({ g, w, h, colors, line, circle, label }) => {
        const [ink, sub, accent, hot, rule, paper, panel] = colors
        const X = w / 2,
          Y = h / 2,
          R = Math.min(w * 0.38, h * 0.36)
        function ring(x, y, r, c) {
          circle(x, y, r, paper, c)
          circle(x, y, r * 0.48, c)
        }
        function arc(radius, c) {
          g.beginPath()
          g.arc(X, Y, radius, 0, Math.PI * 2)
          g.strokeStyle = c
          g.lineWidth = 0.8
          g.stroke()
        }
        function msg(s) {
          result.textContent = s
        }
        if (i === 0) {
          const points = [
            [114.29, 30.59],
            [114.2925 + (0.0475 * offset) / 100, 30.5925 + (0.0425 * offset) / 100],
            [114.295, 30.595],
          ]
          const a = haversine(points[0], points[1]) * 0.06,
            b = haversine(points[1], points[2]) * 0.06,
            bridge = haversine(points[0], points[2]) * 0.03
          const flag = a > 120 && b > 120 && bridge <= 120,
            color = flag ? hot : accent
          msg(
            t(
              '两段时速 ' +
                Math.round(a) +
                ' 和 ' +
                Math.round(b) +
                ' 公里，直连 ' +
                Math.round(bridge) +
                '。',
              'Legs ' +
                Math.round(a) +
                ' and ' +
                Math.round(b) +
                ' km/h, direct ' +
                Math.round(bridge) +
                '. ',
            ) + (flag ? t('标为孤立跳点。', 'Isolated spike.') : t('保留中间点。', 'Keep the point.')),
          )
          for (let j = 1; j <= 6; j++) arc((j * R) / 6, rule)
          for (let j = 0; j < 72; j++) {
            const angle = (j * Math.PI) / 36,
              x = Math.cos(angle) * R,
              y = Math.sin(angle) * R,
              k = j % 6 ? 1.01 : 1.065
            line(
              [
                [X + 0.96 * x, Y + 0.96 * y],
                [X + k * x, Y + k * y],
              ],
              sub,
              0.7,
            )
          }
          const p = [X - R * 0.93, Y + R * 0.45],
            q = [X, Y + R * (0.35 - offset * 0.012)],
            r = [X + R * 0.93, Y + R * 0.45]
          line([p, r], accent, 1.4, true)
          line([p, q, r], color, 2)
          ring(...p, 7, accent)
          ring(...r, 7, accent)
          ring(...q, 10, color)
          label(Math.round(a), X - R * 0.67, q[1] * 0.55 + p[1] * 0.45 - 15, color, 15)
          label(Math.round(b), X + R * 0.67, q[1] * 0.55 + r[1] * 0.45 - 15, color, 15)
          label('22 km/h', X, Y + R * 0.73, accent)
          label('03', X + 23, q[1], ink)
        } else if (i === 1) {
          const points = [
            [X - R, Y - R * 0.45],
            [X + R, Y - R * 0.45],
            [X + R, Y + R * 0.45],
            [X - R, Y + R * 0.45],
          ]
          const pairs = [
            [0, 3],
            [1, 2],
            [0, 2],
            [1, 3],
          ]
          pairs.forEach(([a, b], j) => {
            if (j < locks) line([points[a], points[b]], j >= 2 ? hot : accent, 2, j >= 2)
          })
          points.forEach(([x, y], j) => {
            circle(x, y, 22, paper, j < 2 ? accent : sub)
            label(['T1', 'T2', 'B', 'A'][j], x, y)
          })
          label(
            locks === 4 ? 'DEADLOCK' : locks === 3 ? 'T1 WAITS' : 'LOCKS',
            X,
            Y - R * 0.88,
            locks >= 3 ? hot : sub,
          )
          msg(
            [
              t('两笔事务都未加锁。', 'No locks held.'),
              t('T1 持有 A。', 'T1 holds A.'),
              t('T1 持有 A，T2 持有 B。', 'T1 holds A and T2 holds B.'),
              t('T1 请求 B，等待 T2。', 'T1 requests B and waits for T2.'),
              t(
                'T2 请求 A，形成环路。回滚一笔事务可解除死锁。',
                'T2 waits for A. Rolling back one transaction breaks the cycle.',
              ),
            ][locks],
          )
        } else if (i === 2) {
          const ps = [
              [X, Y - R * 0.8],
              [X - R * 0.91, Y + R * 0.53],
              [X + R * 0.91, Y + R * 0.53],
            ],
            n = online.filter(Boolean).length
          ps.forEach((p, j) =>
            line(
              [p, ps[(j + 1) % 3]],
              online[j] && online[(j + 1) % 3] ? accent : rule,
              1.7,
              !online[j] || !online[(j + 1) % 3],
            ),
          )
          ps.forEach(([x, y], j) => {
            circle(x, y, 20, paper, online[j] ? accent : hot)
            label('ABC'[j], x, y)
            label(online[j] ? 'ON' : 'OFF', x, y + 32, online[j] ? accent : hot)
          })
          label(n + ' / 3', X, Y, n >= 2 ? accent : hot, 15)
          msg(
            t('在线 ' + n + ' 个，', 'Online ' + n + '. ') +
              (n >= 2
                ? t('可凑齐 2 票。', 'A majority is possible.')
                : t('达不到 2 票，无法选主。', 'No majority for a new leader.')),
          )
        } else if (i === 3) {
          let active = Math.min(load, 8),
            queued = Math.min(8, Math.max(0, load - 8)),
            rejected = Math.max(0, load - 16)
          for (let j = 0; j < 24; j++) {
            let x = X + ((j % 8) - 3.5) * R * 0.31,
              y = Y + (Math.floor(j / 8) - 1) * R * 0.65
            circle(
              x,
              y,
              R * 0.108,
              j >= load ? panel : j < 8 ? accent : j < 16 ? sub : hot,
              j >= load ? rule : paper,
            )
            if (j % 8 === 0) label(['RUN', 'QUEUE', 'REJECT'][j / 8], X, y - R * 0.25, sub)
          }
          msg(
            t(
              '运行 ' + active + '，排队 ' + queued + '，拒绝 ' + rejected + '。',
              'Running ' + active + ' · Queued ' + queued + ' · Rejected ' + rejected,
            ),
          )
        } else if (i === 4) {
          const chain = ['clicks', 'impressions = 1200', guard ? 'ABSTAIN' : 'clicks = 1200']
          line(
            [
              [X, Y - R * 0.78],
              [X, Y + R * 0.78],
            ],
            sub,
            1,
            true,
          )
          chain.forEach((s, j) => {
            let y = Y + (j - 1) * R * 0.77
            g.fillStyle = paper
            g.fillRect(X - 92, y - 17, 184, 34)
            g.strokeStyle = j === 1 || (!guard && j === 2) ? hot : accent
            g.strokeRect(X - 92, y - 17, 184, 34)
            label(s, X, y, g.strokeStyle, 13)
          })
          msg(
            guard
              ? t(
                  '指标不匹配。拒绝报数，请求正确的证据。',
                  'Wrong metric. Abstain and request the correct evidence.',
                )
              : t('误把 1,200 次曝光当作点击。', 'The answer reports 1,200 impressions as clicks.'),
          )
        } else {
          const data = rows.fault,
            map = new Map()
          data.forEach((r, k) => {
            map.set(r[1], r[3])
            const x = X + ((k % 5) - 2) * R * 0.53,
              y = Y + (Math.floor(k / 5) - 0.5) * R * 0.78,
              c = k === 6 || k === 7 ? hot : accent
            circle(x, y, Math.min(19, R * 0.21), paper, c)
            label(r[0], x, y, c, 14)
          })
          const total = overwrite
            ? [...map.values()].reduce((n, v) => n + v, 0)
            : data.reduce((n, r) => n + r[2], 0)
          label(overwrite ? 'A 56 + B 68' : '10 WRITES', X, Y - R * 0.91, sub)
          label('SUM  ' + total, X, Y + R * 0.98, overwrite ? accent : hot, 15)
          msg(
            overwrite
              ? t('按键保留最后的累计值，56 + 68 = 124。', 'Latest subtotals by key give 56 + 68 = 124.')
              : t(
                  '追加明细相加为 160，重复计入 17 和 19。',
                  'Append sum is 160. It includes 17 and 19 twice.',
                ),
          )
        }
      })
    }
    let locks = 2,
      online = [true, true, false],
      offset = 100,
      load = 18,
      guard = false,
      overwrite = false
    const titles = [
      t('这个轨迹点跳得太远了吗？', 'Is this a GPS jump?'),
      t('两笔事务怎样互相卡住？', 'Can two transactions block each other?'),
      t('还有足够的选票吗？', 'Can the cluster elect a leader?'),
      t('第几个请求会被拒绝？', 'Which request gets rejected first?'),
      t('数值正确，回答就可信吗？', 'Can the right number still be wrong?'),
      t('重放后，金额还能对上吗？', 'Does the total survive a replay?'),
    ]
    const explanations = [
      t(
        '相邻采样间隔一分钟。拖动橙点或调节偏移，检查两侧时速是否都超过 120 公里。',
        'Samples are one minute apart. Drag point 03 to test a 120 km/h speed limit.',
      ),
      t(
        'T1 与 T2 按相反顺序请求 A 和 B 的排他锁。虚线表示等待。',
        'T1 and T2 request exclusive locks in opposite orders. A dashed line means a wait.',
      ),
      t(
        '切换三个投票节点的在线状态，假设在线节点互通。',
        'Toggle voters in a three-member group. All active voters can reach one another.',
      ),
      t(
        '8 个工作线程，8 个排队位。假设任务同时到达，尚无任务完成。',
        'Eight workers and eight queue slots. A burst arrives before any task finishes.',
      ),
      t(
        '用户问点击数，工具返回曝光量。比较两种策略的处理结果。',
        'The question asks for clicks. The tool returns impressions. Compare two policies.',
      ),
      t(
        '这次本地实验只有一个写入者，按固定顺序重放。比较追加和按键覆盖。',
        'One writer replays events in order. Compare appending amounts with replacing subtotals by key.',
      ),
    ]
    heading.textContent = titles[i]
    desc.textContent = explanations[i]
    if (i === 0 || i === 3) {
      const field = node('label'),
        title = node('span'),
        range = node('input', null, {
          type: 'range',
          min: 0,
          max: i === 0 ? 100 : 24,
          value: i === 0 ? offset : load,
        })
      field.append(title, range)
      actions.append(field)
      const update = () => {
        if (i === 0) {
          offset = +range.value
          title.textContent = t('偏移 ', 'Offset ') + offset + '%'
        } else {
          load = +range.value
          title.textContent = t('突发请求 ', 'Burst ') + load
        }
        plot()
      }
      range.oninput = update
      update()
      if (i === 0) {
        canvas.style.cssText = 'touch-action:pan-x;cursor:ns-resize'
        const drag = (e) => {
          const r = canvas.getBoundingClientRect(),
            R = Math.min(r.width * 0.38, r.height * 0.36)
          range.value = Math.round((0.35 - (e.clientY - r.y - r.height / 2) / R) / 0.012)
          update()
        }
        canvas.onpointerdown = (e) => {
          canvas.setPointerCapture(e.pointerId)
          drag(e)
        }
        canvas.onpointermove = (e) => {
          if (canvas.hasPointerCapture(e.pointerId)) drag(e)
        }
      }
    } else if (i === 1) {
      const next = button('', () => {
        locks = (locks + 1) % 5
        sync()
      })
      function sync() {
        next.textContent = [
          t('T1 锁 A', 'T1 locks A'),
          t('T2 锁 B', 'T2 locks B'),
          t('T1 请求 B', 'T1 requests B'),
          t('T2 请求 A', 'T2 requests A'),
          t('回滚并重置', 'Reset'),
        ][locks]
        plot()
      }
      actions.append(next)
      sync()
    } else if (i === 2) {
      online.forEach((v, j) => {
        const b = button(
          'ABC'[j],
          () => {
            online[j] = !online[j]
            b.setAttribute('aria-pressed', online[j])
            plot()
          },
          { 'aria-pressed': v },
        )
        actions.append(b)
      })
    } else {
      const opts =
        i === 4
          ? [t('直接回答', 'Direct'), t('核对指标', 'Verify')]
          : [t('追加', 'Append'), t('按键覆盖', 'Replace')]
      opts.forEach((s, j) =>
        actions.append(
          button(
            s,
            () => {
              guard = overwrite = !!j
              all('button', actions).forEach((b, k) => b.setAttribute('aria-pressed', k === j))
              plot()
            },
            { 'aria-pressed': j === 0 },
          ),
        ),
      )
    }
    cleanup = repaint(canvas, plot)
    plot()
  }
  choose(0)
}
