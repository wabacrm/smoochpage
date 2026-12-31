type Bit = { x: number; y: number; vx: number; vy: number; turn: number; spin: number; w: number; hue: string; loose: boolean }
const hues = ['#FFD078', '#FF4F8B', '#FFFFFF', '#8D6BFF', '#3FD0B0']

/** Paper falling slowly over an area, plus bursts. Costs nothing while the area is off screen. */
export function startConfetti(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  let w = 1, h = 1, frame = 0, last = 0, seen = false, greeted = false
  let bits: Bit[] = []
  const drift = (y: number): Bit => ({
    x: Math.random() * w, y, vx: 0, vy: 26 + Math.random() * 30, turn: Math.random() * 6.3,
    spin: 0.8 + Math.random() * 1.6, w: 5 + Math.random() * 5, hue: hues[Math.floor(Math.random() * hues.length)], loose: false,
  })
  function draw(now: number) {
    frame = requestAnimationFrame(draw)
    if (!c) return
    const dt = Math.min(0.04, (now - last) / 1000)
    last = now
    c.clearRect(0, 0, w, h)
    bits = bits.filter((b) => {
      if (b.loose) {
        const drag = Math.exp(-1.9 * dt)
        b.vx *= drag
        b.vy = b.vy * drag + 420 * dt * (b.vy > 130 ? 0.2 : 1)
      }
      b.x += (b.vx + Math.sin(b.turn) * 14) * dt
      b.y += b.vy * dt
      b.turn += b.spin * dt * (b.loose ? 3 : 1)
      if (b.y > h + 12) {
        if (b.loose) return false
        Object.assign(b, drift(-12))
      }
      c.save()
      c.translate(b.x, b.y)
      c.rotate(b.turn)
      c.scale(1, Math.cos(b.turn * 1.7))
      c.fillStyle = b.hue
      c.fillRect(-b.w / 2, -b.w * 0.3, b.w, b.w * 0.6)
      c.restore()
      return true
    })
  }
  /** x and y are pixels from the canvas corner. */
  function burst(x: number, y: number, n = 60) {
    if (calm) return
    for (let i = 0; i < n && bits.length < 340; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 3.4, v = 160 + Math.random() * 480
      bits.push({ ...drift(y), x, vx: Math.cos(a) * v, vy: Math.sin(a) * v, spin: 2 + Math.random() * 3, loose: true })
    }
  }
  function run() {
    const go = seen && !document.hidden && !calm
    if (go && !frame) {
      last = performance.now()
      frame = requestAnimationFrame(draw)
      if (!greeted) {
        greeted = true
        burst(w * 0.08, h * 0.2, 55)
        burst(w * 0.92, h * 0.2, 55)
      }
    } else if (!go && frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }
  const size = new ResizeObserver(() => {
    const k = Math.min(1.5, devicePixelRatio || 1)
    w = canvas.clientWidth || 1
    h = canvas.clientHeight || 1
    canvas.width = w * k
    canvas.height = h * k
    c?.setTransform(k, 0, 0, k, 0, 0)
    if (!bits.length) bits = Array.from({ length: w < 600 ? 22 : 44 }, () => drift(Math.random() * h))
  })
  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting
    canvas.parentElement?.toggleAttribute('data-seen', seen)
    run()
  }, { threshold: 0.12 })
  // The moving pictures only download once the visitor is getting close.
  const near = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return
    canvas.parentElement?.setAttribute('data-near', '')
    // Browsers skip lazy pictures that are scrolled out sideways, so swiping would show blanks.
    canvas.parentElement?.querySelectorAll('img').forEach((i) => { i.loading = 'eager' })
    near.disconnect()
  }, { rootMargin: '700px' })
  near.observe(canvas)
  size.observe(canvas)
  watch.observe(canvas)
  document.addEventListener('visibilitychange', run)
  return {
    burst,
    stop() {
      cancelAnimationFrame(frame)
      size.disconnect()
      watch.disconnect()
      near.disconnect()
      document.removeEventListener('visibilitychange', run)
    },
  }
}
