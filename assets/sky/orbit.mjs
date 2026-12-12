// Fixed-seed orbital layer. Cache the expensive geometry across replay frames.
export function planet(sky, orders) {
  const pi = Math.PI,
    tau = pi * 2,
    qStyle = { light: 1, angle: -21 }
  let pic,
    spots = [],
    selected = -1,
    step = 0,
    run = 'fault'
  const random = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function fit(c) {
    const b = c.getBoundingClientRect(),
      d = Math.min(2, devicePixelRatio || 1)
    if (!b.width || !b.height) return
    const w = b.width,
      h = b.height
    c.width = Math.round(w * d)
    c.height = Math.round(h * d)
    let g = c.getContext('2d')
    g.setTransform(d, 0, 0, d, 0, 0)
    return { w, h, g, d }
  }
  function dot(g, x, y, r, color) {
    g.fillStyle = color
    g.beginPath()
    g.arc(x, y, r, 0, tau)
    g.fill()
  }
  function glow(g, x, y, r, col, amount = 1) {
    let grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, col)
    grad.addColorStop(1, col.slice(0, 7) + '00')
    g.save()
    g.globalAlpha *= amount
    g.fillStyle = grad
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
    g.restore()
  }
  function line(g, x, y, u, v, color, size = 1) {
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(u, v)
    g.lineWidth = size
    g.strokeStyle = color
    g.stroke()
  }
  function star(g, x, y, size, color) {
    glow(g, x, y, size * 5, color, 0.24)
    glow(g, x, y, size * 1.8, color, 0.65)
    g.save()
    g.translate(x, y)
    g.fillStyle = color
    g.beginPath()
    g.moveTo(-size * 2.55, 0)
    g.lineTo(-0.45, -0.4)
    g.lineTo(0, -size * 3.4)
    g.lineTo(0.45, -0.4)
    g.lineTo(size * 2.55, 0)
    g.lineTo(0.45, 0.4)
    g.lineTo(0, size * 3.4)
    g.lineTo(-0.45, 0.4)
    g.closePath()
    g.fill()
    dot(g, 0, 0, size * 0.62, '#fffde8')
    g.restore()
  }
  function buildSpace() {
    const env = fit(sky)
    if (!env || !env.g) return
    const { w, h, d } = env,
      rand = random(1209)
    const layer = document.createElement('canvas')
    layer.width = sky.width
    layer.height = sky.height
    const g = layer.getContext('2d')
    g.scale(d, d)
    const cx = w * 0.51,
      cy = h * 0.49,
      s = Math.min(w * 0.447, h * 0.667),
      theta = (qStyle.angle * pi) / 180
    const ct = Math.cos(theta),
      st = Math.sin(theta)
    const proj = (a, r = 1, z = 0, tilt = 0.32) => [
      cx + s * r * (Math.cos(a) * ct - Math.sin(a) * tilt * st),
      cy + s * (r * (Math.cos(a) * st + Math.sin(a) * tilt * ct) + z),
    ]
    const orbit = (rx, ry, rot, col, width = 0.6, from = 0, to = tau) => {
      g.beginPath()
      g.ellipse(cx, cy, rx * s, ry * s, rot, from, to)
      g.strokeStyle = col
      g.lineWidth = width
      g.stroke()
    }
    for (let i = 0; i < 1100; i++) {
      let x = rand() * w,
        y = rand() * h
      g.globalAlpha = rand() ** 3 * 0.8
      dot(g, x, y, 0.2 + rand() ** 5 * 0.95, i % 3 ? '#a2d9fc' : '#efffee')
    }
    g.globalAlpha = 1
    for (const [x, y, r] of [
      [0.21, 0.31, 1.8],
      [0.81, 0.71, 2],
      [0.31, 0.15, 1.5],
      [0.76, 0.21, 1.1],
      [0.9, 0.44, 1.2],
      [0.13, 0.61, 1.15],
      [0.65, 0.86, 1.4],
    ])
      star(g, x * w, y * h, r, '#adfaff')
    glow(g, cx, cy, s * 0.95, '#008a9d', 0.25)
    for (let k = 0; k < 3; k++)
      orbit([1.05, 0.85, 0.72][k], [0.48, 0.61, 0.7][k], theta + 0.15 * k, '#96d4ea30')
    for (let i = 0; i < 240; i++) {
      const a = (i * tau) / 240,
        r = 0.696,
        l = i % 20 === 0 ? 0.047 : i % 5 === 0 ? 0.023 : 0.011
      const x = Math.cos(a) * s,
        y = Math.sin(a) * s
      line(
        g,
        cx + r * x,
        cy + r * y,
        cx + (r + l) * x,
        cy + (r + l) * y,
        i % 5 ? '#6cbed63f' : '#afe6e787',
        0.55,
      )
    }
    const disk = (front) => {
      const start = front ? 0 : pi
      g.save()
      g.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 155; i++) {
        const f = rand(),
          r = 0.52 + f * 0.55,
          adj = (rand() - 0.5) * 0.04
        g.globalAlpha = qStyle.light * (0.03 + 0.24 * Math.pow(Math.sin(f * pi), 4)) * rand()
        orbit(
          r,
          r * (0.28 + adj),
          theta + adj,
          f > 0.67 ? '#009cae' : '#38e6d1',
          0.4 + rand() * 0.9,
          start,
          start + pi,
        )
      }
      for (let i = 0; i < 7600; i++) {
        let a = start + rand() * pi,
          r = 0.5 + rand() * 0.59
        const v = Math.sin(r * 17 + 1.6 * a)
        const [x, y] = proj(a, r, (rand() - 0.5) * 0.045, 0.28 + v * 0.02)
        g.globalAlpha = Math.min(1, (0.1 + rand() * 0.74) * qStyle.light * (0.46 + v * 0.24))
        dot(g, x, y, 0.17 + rand() ** 6 * 0.93, i % 5 ? '#22c6b7' : '#9deba4')
      }
      g.globalAlpha = 0.88
      orbit(1, 0.32, theta, '#8dfbec', 0.9, start, start + pi)
      g.globalAlpha = 0.41
      orbit(1.1, 0.352, theta, '#82bfcf', 0.55, start, start + pi)
      g.restore()
    }
    disk(false)
    let radius = s * 0.538
    glow(g, cx - 0.13 * s, cy - 0.11 * s, s * 0.83, '#4aeecb', 0.48)
    g.save()
    g.beginPath()
    g.arc(cx, cy, radius, 0, tau)
    g.clip()
    const globe = g.createRadialGradient(cx, cy, 0, cx, cy, radius)
    ;[
      [0, '#04121e'],
      [0.55, '#082435'],
      [0.85, '#0a4956'],
      [0.952, '#107172'],
      [0.987, '#5be9d0'],
      [1, '#caffde'],
    ].forEach((a) => globe.addColorStop(...a))
    g.fillStyle = globe
    g.fillRect(cx - radius, cy - radius, radius * 2, radius * 2)
    g.save()
    g.translate(cx, cy)
    g.rotate(theta)
    for (let j = -21; j < 22; j++) {
      const u = j / 22,
        v = Math.sqrt(1 - u * u)
      g.strokeStyle = j % 4 ? '#81e6d128' : '#adffdb50'
      g.lineWidth = 0.6
      g.beginPath()
      g.ellipse(0, u * radius * 0.957, v * radius, v * radius * 0.29, 0, 0, pi)
      g.stroke()
      g.beginPath()
      g.ellipse(0, 0, Math.abs(u) * radius, radius, 0, 0, tau)
      g.stroke()
    }
    for (let i = 0; i < 15000; i++) {
      const x = rand() * 2 - 1,
        y = rand() * 2 - 1,
        z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
      const v =
        Math.sin(x * 9 + y * 8 + z * 4 + Math.sin(y * 19 + z * 6) * 2) +
        Math.sin(x * 5 - y * 14 + Math.cos(x * 16 + z * 7) * 1.6)
      if (v < 0.35) continue
      g.globalAlpha = rand() * 0.52
      dot(g, x * radius, y * radius, 0.23 + rand() * 0.52, '#80ffdc')
    }
    g.restore()
    let shade = g.createRadialGradient(
      cx + radius * 0.41,
      cy + radius * 0.45,
      0,
      cx + radius * 0.41,
      cy + radius * 0.45,
      radius * 1.63,
    )
    shade.addColorStop(0, '#020c17')
    shade.addColorStop(0.48, '#030e1df5')
    shade.addColorStop(0.94, '#02233e00')
    g.fillStyle = shade
    g.fillRect(cx - radius, cy - radius, 2 * radius, 2 * radius)
    g.restore()
    glow(g, cx - radius * 0.8, cy - radius * 0.6, s * 0.45, '#84ffd5', 0.26)
    star(g, cx - radius * 0.8, cy - radius * 0.6, 4.4, '#d6ffe3')
    disk(true)
    pic = { env, layer, proj, s, theta, cx, cy }
    showSky()
    sky.parentElement.classList.add('ready')
  }
  function showSky(progress = step) {
    if (!pic) return
    const {
      env: { g, w, h },
      layer,
      proj,
      cx,
      cy,
      s,
      theta,
    } = pic
    g.clearRect(0, 0, w, h)
    g.drawImage(layer, 0, 0, w, h)
    const ids = orders[run],
      n = ids.length
    const at = (i) => pi - 0.15 - (i * (pi - 0.3)) / (n - 1)
    const pt = (i) => proj(at(i), 1)
    if (run === 'fault') {
      const a = pt(4),
        b = pt(5),
        c = pt(6),
        d = pt(7)
      for (const [p, q, drop] of [
        [a, c, 0.42],
        [b, d, 0.34],
      ]) {
        g.save()
        g.beginPath()
        g.moveTo(...p)
        g.bezierCurveTo(p[0] + s * 0.02, p[1] + s * drop, q[0] + s * 0.045, q[1] + s * drop, ...q)
        g.strokeStyle = '#ffb071'
        g.globalAlpha = progress >= 6 ? 0.92 : 0.28
        g.setLineDash([3, 3])
        g.lineWidth = 1
        g.stroke()
        g.restore()
      }
    }
    if (progress > 1) {
      g.save()
      g.beginPath()
      g.ellipse(cx, cy, s, s * 0.32, theta, at(0), at(progress - 1), true)
      g.strokeStyle = '#a1ffed'
      g.shadowColor = '#70fcdc'
      g.shadowBlur = 9
      g.lineWidth = 1.35
      g.stroke()
      g.restore()
    }
    spots = []
    ids.forEach((id, i) => {
      const [x, y] = pt(i),
        again = ids.indexOf(id) !== i,
        accent = again ? '#ffab61' : '#83ffe5'
      spots.push([x, y])
      if (i === selected) {
        g.beginPath()
        g.arc(x, y, 13, 0, tau)
        g.strokeStyle = '#fff'
        g.lineWidth = 1.6
        g.stroke()
      }
      g.save()
      g.globalAlpha = progress >= i + 1 ? 1 : 0.28
      glow(g, x, y, again ? 21 : 14, accent, 0.6)
      dot(g, x, y, again ? 5 : 3.2, accent)
      dot(g, x, y, 2, '#fffced')
      if (again) {
        g.strokeStyle = accent
        g.lineWidth = 0.9
        g.beginPath()
        g.arc(x, y, 8, 0, tau)
        g.stroke()
      }
      g.restore()
    })
    if (progress < ids.length && progress >= 1) {
      const [x, y] = pt(progress - 1)
      star(g, x, y, 5.7, '#fff5cb')
    }
  }

  new ResizeObserver(buildSpace).observe(sky)
  return {
    render(mode, position, active = -1) {
      run = mode
      step = position
      selected = active
      showSky(position)
    },
    hit(x, y) {
      return spots.findIndex(([a, b]) => Math.hypot(a - x, b - y) < 14)
    },
  }
}
