import React, {useEffect, useRef} from 'react'

function readPalette() {
  const styles = getComputedStyle(document.documentElement)
  const isDark = document.documentElement.dataset.theme === 'dark'
  return {
    accent: styles.getPropertyValue('--color-accent').trim(),
    muted: styles.getPropertyValue('--color-muted').trim(),
    rule: styles.getPropertyValue('--color-rule').trim(),
    isDark
  }
}

function createParticles(width, height) {
  const count = Math.max(40, Math.min(92, Math.floor((width * height) / 14000)))
  const items = []
  for (let i = 0; i < count; i++) {
    const angle = (i * 2.399963) % (Math.PI * 2)
    const speed = 0.16 + (i % 5) * 0.05
    items.push({
      x: (((i * 197.3) % 1000) / 1000) * width,
      y: (((i * 353.7) % 1000) / 1000) * height,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      baseVx: Math.cos(angle) * speed,
      baseVy: Math.sin(angle) * speed,
      size: i % 4 === 0 ? 2.5 : 1.6,
      gold: i % 3 === 0,
      dash: i % 5 === 0
    })
  }
  return items
}

export default function HeroParticles({hostRef, paused}) {
  const canvasRef = useRef(null)
  const pausedRef = useRef(paused)
  const startRef = useRef(null)
  pausedRef.current = paused

  useEffect(() => {
    const canvas = canvasRef.current
    const host = hostRef.current
    if (!canvas || !host) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let palette = readPalette()
    let width = 0
    let height = 0
    let particles = []
    let frameId = 0
    let visible = true
    const pointer = {x: 0, y: 0, active: false}

    function resize() {
      const rect = host.getBoundingClientRect()
      width = Math.max(1, Math.round(rect.width))
      height = Math.max(1, Math.round(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      particles = createParticles(width, height)
      draw(false)
    }

    function draw(stepPhysics) {
      ctx.clearRect(0, 0, width, height)
      if (!palette.accent || !palette.muted) return
      const radius = 185
      const radiusSq = radius * radius
      const linkRadius = 120
      const linkRadiusSq = linkRadius * linkRadius

      for (const p of particles) {
        if (stepPhysics) {
          if (pointer.active) {
            const dx = p.x - pointer.x
            const dy = p.y - pointer.y
            const distSq = dx * dx + dy * dy
            if (distSq > 1 && distSq < radiusSq) {
              const dist = Math.sqrt(distSq)
              const force = (1 - dist / radius) * 0.45
              p.vx += (dx / dist) * force
              p.vy += (dy / dist) * force
            }
          }
          p.vx += (p.baseVx - p.vx) * 0.035
          p.vy += (p.baseVy - p.vy) * 0.035
          p.x += p.vx
          p.y += p.vy

          if (p.x < -12) p.x = width + 12
          else if (p.x > width + 12) p.x = -12
          if (p.y < -12) p.y = height + 12
          else if (p.y > height + 12) p.y = -12
        }

        let boost = 0
        if (pointer.active) {
          const dx = p.x - pointer.x
          const dy = p.y - pointer.y
          const distSq = dx * dx + dy * dy
          if (distSq < radiusSq) {
            boost = 1 - Math.sqrt(distSq) / radius
          }
        }

        const alpha = p.gold
          ? (palette.isDark ? 0.38 : 0.4) + boost * 0.48
          : (palette.isDark ? 0.28 : 0.3) + boost * 0.32

        ctx.save()
        ctx.globalAlpha = Math.min(0.9, alpha)
        ctx.fillStyle = p.gold ? palette.accent : palette.muted

        if (p.dash) {
          const angle = Math.atan2(p.vy, p.vx)
          ctx.translate(p.x, p.y)
          ctx.rotate(angle)
          ctx.fillRect(-5, -1, 10, 2)
        } else {
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size + boost * 1.0, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }

      if (pointer.active) {
        ctx.save()
        ctx.lineWidth = 1
        for (let i = 0; i < particles.length; i++) {
          const a = particles[i]
          const adx = a.x - pointer.x
          const ady = a.y - pointer.y
          const aDistSq = adx * adx + ady * ady
          if (aDistSq > radiusSq) continue
          const aBoost = 1 - Math.sqrt(aDistSq) / radius
          for (let j = i + 1; j < particles.length; j++) {
            const b = particles[j]
            const dx = a.x - b.x
            const dy = a.y - b.y
            const distSq = dx * dx + dy * dy
            if (distSq < linkRadiusSq) {
              const strength = (1 - Math.sqrt(distSq) / linkRadius) * aBoost
              ctx.globalAlpha = strength * (palette.isDark ? 0.36 : 0.32)
              ctx.strokeStyle = a.gold || b.gold ? palette.accent : palette.rule
              ctx.beginPath()
              ctx.moveTo(a.x, a.y)
              ctx.lineTo(b.x, b.y)
              ctx.stroke()
            }
          }
        }
        ctx.restore()
      }
    }

    function tick() {
      if (!visible || pausedRef.current || reducedMotion.matches) {
        frameId = 0
        return
      }
      draw(true)
      frameId = window.requestAnimationFrame(tick)
    }

    function start() {
      if (!frameId && visible && !pausedRef.current && !reducedMotion.matches) {
        frameId = window.requestAnimationFrame(tick)
      }
    }

    function stop() {
      if (frameId) {
        window.cancelAnimationFrame(frameId)
        frameId = 0
      }
    }

    startRef.current = start

    function onPointerMove(event) {
      const rect = host.getBoundingClientRect()
      pointer.x = event.clientX - rect.left
      pointer.y = event.clientY - rect.top
      pointer.active = true
      if (pausedRef.current || reducedMotion.matches) draw(false)
    }

    function onPointerLeave() {
      pointer.active = false
      if (pausedRef.current || reducedMotion.matches) draw(false)
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(host)

    const visibilityObserver = new IntersectionObserver(entries => {
      visible = Boolean(entries[0]?.isIntersecting)
      if (visible) start()
      else stop()
    })
    visibilityObserver.observe(host)

    const themeObserver = new MutationObserver(() => {
      palette = readPalette()
      draw(false)
    })
    themeObserver.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']})

    const onMotionChange = () => {
      if (reducedMotion.matches) {
        stop()
        draw(false)
      } else {
        start()
      }
    }

    host.addEventListener('pointermove', onPointerMove, {passive: true})
    host.addEventListener('pointerleave', onPointerLeave, {passive: true})
    reducedMotion.addEventListener('change', onMotionChange)

    resize()
    start()

    return () => {
      startRef.current = null
      stop()
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      themeObserver.disconnect()
      host.removeEventListener('pointermove', onPointerMove)
      host.removeEventListener('pointerleave', onPointerLeave)
      reducedMotion.removeEventListener('change', onMotionChange)
    }
  }, [hostRef])

  useEffect(() => {
    if (!paused) startRef.current?.()
  }, [paused])

  return <canvas ref={canvasRef} className="hero-particles" aria-hidden="true" data-paused={paused ? 'true' : 'false'} />
}
