'use client'

import { useEffect, useRef } from 'react'

export default function FieldParticles3D({ opacity = 0.65 }: { opacity?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId = 0
    let w = (canvas.width = canvas.offsetWidth || window.innerWidth)
    let h = (canvas.height = canvas.offsetHeight || window.innerHeight)

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 }

    const onMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2
    }

    const onGyro = (e: DeviceOrientationEvent) => {
      if (e.gamma !== null && e.beta !== null) {
        pointer.tx = Math.max(-1, Math.min(1, e.gamma / 35))
        pointer.ty = Math.max(-1, Math.min(1, (e.beta - 35) / 35))
      }
    }

    const onResize = () => {
      if (!canvas) return
      w = canvas.width = canvas.offsetWidth || window.innerWidth
      h = canvas.height = canvas.offsetHeight || window.innerHeight
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('deviceorientation', onGyro, true)
    window.addEventListener('resize', onResize)

    const particles = Array.from({ length: 68 }).map((_, i) => ({
      x: (Math.random() - 0.5) * 2.2,
      y: (Math.random() - 0.5) * 2.2,
      z: Math.random() * 1.8 + 0.2,
      r: (i % 3) + 1.2,
      speed: 0.0012 + Math.random() * 0.0022,
      hue: i % 5 === 0 ? '#fbbf24' : '#6ee7b7',
    }))

    let t = 0
    const render = () => {
      t += 0.014
      pointer.x += (pointer.tx - pointer.x) * 0.06
      pointer.y += (pointer.ty - pointer.y) * 0.06

      ctx.clearRect(0, 0, w, h)

      // 3D Perspective Botanical Wave Grid (Bottom terrain mesh)
      const cols = 18
      const rows = 10
      ctx.lineWidth = 0.8
      for (let r = 0; r < rows; r++) {
        ctx.beginPath()
        for (let c = 0; c <= cols; c++) {
          const nx = (c / cols - 0.5) * 2.4
          const nz = 0.4 + (r / rows) * 1.8
          const wave = Math.sin(nx * 2.5 + t + pointer.x * 1.6) * Math.cos(nz * 2.2 - t * 0.8) * 0.14
          const ny = 0.58 + wave + pointer.y * 0.12
          const scale = 1 / nz
          const sx = w * 0.5 + (nx + pointer.x * 0.28) * scale * w * 0.48
          const sy = h * 0.52 + ny * scale * h * 0.52
          if (c === 0) ctx.moveTo(sx, sy)
          else ctx.lineTo(sx, sy)
        }
        ctx.strokeStyle = `rgba(110, 231, 183, ${0.14 - r * 0.01})`
        ctx.stroke()
      }

      // Floating 3D depth spores
      for (const p of particles) {
        p.z -= p.speed
        if (p.z <= 0.15) {
          p.z = 2.0
          p.x = (Math.random() - 0.5) * 2.2
          p.y = (Math.random() - 0.5) * 1.8
        }
        const scale = 1 / p.z
        const sx = w * 0.5 + (p.x + pointer.x * 0.4) * scale * w * 0.42
        const sy = h * 0.5 + (p.y + pointer.y * 0.3) * scale * h * 0.42
        const rad = Math.max(0.6, p.r * scale * 0.9)
        const alpha = Math.min(0.9, (2.0 - p.z) * 0.55)

        ctx.beginPath()
        ctx.arc(sx, sy, rad, 0, Math.PI * 2)
        ctx.fillStyle = p.hue
        ctx.globalAlpha = alpha
        ctx.fill()
      }
      ctx.globalAlpha = 1

      animId = requestAnimationFrame(render)
    }

    render()
    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('deviceorientation', onGyro, true)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        opacity,
        zIndex: 1,
      }}
    />
  )
}
