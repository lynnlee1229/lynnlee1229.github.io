import { t, $, all, node, button, index } from './shared.mjs'

export async function setup() {
  const root = $('#network'),
    anchors = all('[data-subject]'),
    group = $('.atlas-topics')
  const edges = JSON.parse(group.dataset.connections)
  const home = location.origin
  const data = await index()
  const groups = anchors.map((a) => ({ id: a.dataset.subject, name: a.textContent, url: a.href }))
  const title = node('a'),
    list = node('div'),
    copy = node('div'),
    stage = node('div', null, { class: 'graphs' }),
    tools = node('div')
  const topics = groups.map((x) => ({ ...x, kind: 'topic', key: x.id }))
  const nodes = topics.slice(),
    pairs = []
  for (const topic of topics) {
    const entries = data.filter(
      (x) => x.topic === topic.id || (x.topic === 'lab' && edges[topic.id].includes(x.id)),
    )
    if (topic.id === 'flink')
      entries.push(
        { title: 'Glink', url: 'https://github.com/glink-incubator/glink', topic: 'source' },
        { title: 'TrajSpark', url: 'https://github.com/lynnlee1229/TrajSpark', topic: 'source' },
      )
    for (const entry of entries) {
      let n = nodes.find((x) => x.key === entry.url)
      if (!n) {
        n = {
          name: entry.title,
          key: entry.url,
          url: entry.url,
          kind: ['lab', 'source'].includes(entry.topic) ? entry.topic : 'note',
        }
        nodes.push(n)
      }
      pairs.push([topic, n])
    }
  }
  let current = 1,
    update = () => {},
    active = -1
  const controls = anchors.map((a, i) => {
    const b = button(a.textContent, () => select(i))
    a.replaceWith(b)
    return b
  })
  function select(i) {
    current = i
    active = -1
    const topic = topics[i]
    title.textContent = topic.name + ' ↗'
    title.href = topic.url
    controls.forEach((el, j) => el.setAttribute('aria-pressed', i === j))
    list.replaceChildren()
    for (const [from, n] of pairs)
      if (from === topic) {
        const a = node('a', null, { href: n.url })
        a.append(
          node('small', { lab: 'LAB', source: 'GIT', note: t('笔记', 'NOTE') }[n.kind]),
          node('span', n.name),
        )
        list.append(a)
      }
    update()
  }
  copy.className = 'reading-path'
  copy.append(title, list)
  root.append(stage, copy)
  root.hidden = false
  select(current)
  const cv = node('canvas', null, { 'aria-hidden': true }),
    hint = node('span', t('拖动旋转 · 点击节点', 'Drag to rotate · Select a node'))
  const labels = node('div'),
    tip = node('p'),
    zoom = button('+', () => scale(1.18), { 'aria-label': t('放大', 'Zoom in') }),
    out = button('−', () => scale(0.85), { 'aria-label': t('缩小', 'Zoom out') })
  tools.append(out, zoom)
  stage.append(cv, labels, tools, hint, tip)
  const groupLabels = topics.map((n, i) => {
    const b = button(['Ads', 'Flink', 'MySQL', 'Java', 'Agent', 'CSV'][i], () => select(i))
    labels.append(b)
    return b
  })
  // Start each topic on a spoke, then relax article and lab nodes against the actual links.
  nodes.forEach((n, i) => {
    let a = i < 6 ? ((i - 1) * Math.PI) / 3 + 0.3 : i * 2.39996,
      r = i < 6 ? 1.62 : 2.6
    n.x = Math.cos(a) * r * 1.18
    n.y = Math.sin(a) * r * 0.88
    n.z = Math.sin(4.2 * i) * 0.87
  })
  for (let k = 0; k < 145; k++) {
    const gain = 0.09 * (1 - k / 160)
    for (const [a, b] of pairs) {
      const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
      for (let v of ['x', 'y', 'z']) b[v] += ((a[v] - b[v]) * (d - 0.7) * gain) / (d + 0.01)
    }
    for (const a of nodes.slice(6)) {
      for (const b of nodes) {
        if (a === b) continue
        const d = Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * 0.35)
        if (d < 1.15)
          for (const v of ['x', 'y']) a[v] += ((a[v] - b[v]) * (1.15 - d) * gain) / (d + 0.05)
      }
    }
  }
  let turn = 0,
    pitch = 0,
    ratio = 1,
    renderer,
    scene,
    points,
    lines,
    camera,
    three,
    canvas2,
    positions = []
  function scale(f) {
    ratio = Math.min(1.65, Math.max(0.72, ratio * f))
    update()
  }
  let gl
  try {
    if (!navigator.connection?.saveData) gl = cv.getContext('webgl2', { alpha: true, antialias: true })
  } catch {}
  if (gl) {
    try {
      const M = (three = await import('../vendor/geometry.mjs'))
      renderer = new M.WebGLRenderer({ canvas: cv, context: gl, alpha: true, antialias: true })
      renderer.setPixelRatio(Math.min(2, devicePixelRatio))
      scene = new M.Scene()
      camera = new M.PerspectiveCamera(41, 1, 0.1, 50)
      points = new M.InstancedMesh(
        new M.SphereGeometry(1, 14, 10),
        new M.MeshBasicMaterial(),
        nodes.length,
      )
      points.frustumCulled = false
      lines = new M.LineSegments(
        new M.BufferGeometry(),
        new M.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.66 }),
      )
      lines.frustumCulled = false
      scene.add(lines, points)
    } catch {
      renderer = null
    }
  }
  if (!renderer) {
    canvas2 = node('canvas', null, { 'aria-hidden': true })
    cv.replaceWith(canvas2)
  }
  const surface = renderer ? cv : canvas2
  surface.dataset.renderer = renderer ? 'three' : 'canvas'
  update = () => {
    const w = stage.clientWidth,
      h = stage.clientHeight,
      aspect = w / h,
      dist = 9 / Math.min(1, aspect) / ratio
    if (!w || !h) return
    const style = getComputedStyle(stage),
      color = (key) => style.getPropertyValue('--' + key).trim()
    const on = new Set(pairs.filter(([topic]) => topic === topics[current]).flat())
    const xyz = nodes.map((n) => {
      const x = n.x * Math.cos(turn) + n.z * Math.sin(turn),
        z = n.z * Math.cos(turn) - n.x * Math.sin(turn)
      return [
        x,
        n.y * Math.cos(pitch) - z * Math.sin(pitch),
        n.y * Math.sin(pitch) + z * Math.cos(pitch),
      ]
    })
    const focus = Math.max(0, ratio - 1) * 0.85
    for (const p of xyz) {
      // Focus the chosen subject when the reader zooms in.
      p[0] -= nodes[current].x * Math.cos(turn) * focus + nodes[current].z * Math.sin(turn) * focus
      p[1] -=
        (nodes[current].y * Math.cos(pitch) -
          (nodes[current].z * Math.cos(turn) - nodes[current].x * Math.sin(turn)) * Math.sin(pitch)) *
        focus
    }
    const edges3 = [],
      colors = []
    let g
    if (renderer) {
      if (
        cv.width !== Math.floor(w * renderer.getPixelRatio()) ||
        cv.height !== Math.floor(h * renderer.getPixelRatio())
      )
        renderer.setSize(w, h, false)
      camera.position.z = dist
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    } else {
      surface.width = w * 2
      surface.height = h * 2
      g = surface.getContext('2d')
      g.scale(2, 2)
    }
    positions = xyz.map(([x, y, z]) => {
      const size = h / (2 * Math.tan((41 * Math.PI) / 360) * (dist - z))
      return [w / 2 + x * size, h / 2 - y * size, size]
    })
    for (const [a, b] of pairs) {
      const i = nodes.indexOf(a),
        j = nodes.indexOf(b),
        c = color(a === topics[current] ? 'accent' : 'divider')
      if (renderer) {
        edges3.push(...xyz[i], ...xyz[j])
        const cc = new three.Color(c)
        colors.push(cc, cc)
      } else {
        g.beginPath()
        g.moveTo(...positions[i].slice(0, 2))
        g.lineTo(...positions[j].slice(0, 2))
        g.strokeStyle = c
        g.stroke()
      }
    }
    nodes.forEach((n, i) => {
      const [x, y, s] = positions[i],
        r = (i < 6 ? 0.135 : n.kind === 'lab' ? 0.1 : 0.069) * (i === active ? 1.6 : 1)
      const c = color(
        i === active
          ? 'type'
          : !on.has(n)
            ? 'sub'
            : n.kind === 'lab' || n.kind === 'source'
              ? 'hot'
              : 'accent',
      )
      if (renderer) {
        points.setMatrixAt(i, new three.Matrix4().makeScale(r, r, r).setPosition(...xyz[i]))
        points.setColorAt(i, new three.Color(c))
      } else {
        g.beginPath()
        g.arc(x, y, s * r, 0, Math.PI * 2)
        g.fillStyle = c
        g.fill()
      }
      if (i < 6) {
        const tag = groupLabels[i]
        tag.style.left = Math.max(35, Math.min(w - 35, x)) + 'px'
        tag.style.top = Math.max(24, Math.min(h - 16, y - 21)) + 'px'
        tag.hidden = x < 0 || x > w || y < 0 || y > h || (ratio > 1.25 && i !== current)
        tag.setAttribute('aria-pressed', i === current)
      }
    })
    if (renderer) {
      points.instanceMatrix.needsUpdate = true
      points.instanceColor.needsUpdate = true
      const geometry = lines.geometry
      geometry.setFromPoints(
        Array.from(
          { length: edges3.length / 3 },
          (_, i) => new three.Vector3(...edges3.slice(i * 3, i * 3 + 3)),
        ),
      )
      if (!geometry.getAttribute('color'))
        geometry.setAttribute('color', geometry.getAttribute('position').clone())
      const attr = geometry.getAttribute('color')
      colors.forEach((c, i) => attr.setXYZ(i, c.r, c.g, c.b))
      attr.needsUpdate = true
      renderer.render(scene, camera)
    }
    tip.textContent =
      active >= 0
        ? nodes[active].name
        : ratio > 1.25
          ? topics[current].name + ' · ' + (on.size - 1) + t(' 个关联条目', ' connections')
          : ''
  }
  let drag
  const hit = (e) => {
    let best = 13,
      id = -1
    positions.forEach(([x, y], i) => {
      const d = Math.hypot(x - e.offsetX, y - e.offsetY)
      if (d < best) {
        best = d
        id = i
      }
    })
    return id
  }
  surface.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY, turn, pitch]
    surface.setPointerCapture(e.pointerId)
  }
  surface.onpointermove = (e) => {
    if (drag) {
      turn = drag[2] + (e.clientX - drag[0]) * 0.01
      pitch = drag[3] + (e.clientY - drag[1]) * 0.01
      active = -1
      update()
    } else {
      const id = hit(e)
      if (id !== active) {
        active = id
        surface.style.cursor = id < 0 ? 'grab' : 'pointer'
        update()
      }
    }
  }
  surface.onpointerleave = () => {
    active = -1
    update()
  }
  surface.onpointercancel = () => {
    drag = null
  }
  surface.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 5) {
      const i = hit(e)
      if (i >= 0 && i < 6) select(i)
      else if (i >= 0) {
        const target = nodes[i],
          parents = pairs.filter(([, b]) => b === target).map(([a]) => topics.indexOf(a))
        select(parents.includes(current) ? current : parents[0])
        active = i
        update()
        for (const a of all('a', list))
          a.classList.toggle('target', a.href === new URL(target.url, home).href)
      }
    }
    drag = null
  }
  window.addEventListener('palette-change', update)
  new ResizeObserver(update).observe(stage)
  update()
}
