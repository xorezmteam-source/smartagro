'use client'

import React, { useRef, useState, useEffect } from 'react'

interface GyroCard3DProps {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
  intensity?: number
  enableAutoFloat?: boolean
  onClick?: () => void
}

export default function GyroCard3D({
  children,
  className = '',
  style,
  intensity = 12,
  enableAutoFloat = false,
  onClick,
}: GyroCard3DProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })

  useEffect(() => {
    if (typeof window === 'undefined') return

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return
      const rx = Math.max(-intensity, Math.min(intensity, ((e.beta - 35) / 45) * intensity))
      const ry = Math.max(-intensity, Math.min(intensity, (e.gamma / 45) * intensity))
      const gx = 50 + (ry / intensity) * 35
      const gy = 50 + (rx / intensity) * 35
      setTilt({ rx: -rx, ry, gx, gy, active: true })
    }

    window.addEventListener('deviceorientation', onOrientation, true)
    return () => window.removeEventListener('deviceorientation', onOrientation, true)
  }, [intensity])

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    const ry = (px - 0.5) * intensity * 2
    const rx = (0.5 - py) * intensity * 2
    setTilt({
      rx,
      ry,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    })
  }

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })
  }

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`gyro-3d-wrap ${enableAutoFloat ? 'gyro-auto-float' : ''} ${className}`}
      style={{
        transform: `perspective(1100px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale3d(${tilt.active ? 1.018 : 1}, ${tilt.active ? 1.018 : 1}, 1)`,
        transformStyle: 'preserve-3d',
        transition: tilt.active ? 'transform 0.08s ease-out' : 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
        position: 'relative',
        ...style,
      }}
    >
      {/* Dynamic holographic specular glare synced to pointer/gyro */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          pointerEvents: 'none',
          zIndex: 3,
          opacity: tilt.active ? 0.65 : 0.15,
          background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(110, 231, 183, 0.28), transparent 58%)`,
          transition: 'opacity 0.35s ease',
        }}
      />
      <div style={{ transform: 'translateZ(18px)', transformStyle: 'preserve-3d', position: 'relative', zIndex: 2, height: '100%' }}>
        {children}
      </div>
    </div>
  )
}
