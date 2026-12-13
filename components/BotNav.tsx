'use client'

import { usePathname, useRouter } from 'next/navigation'

const items = [
  { id: 'home', icon: '🏠', label: 'Bosh', href: '/' },
  { id: 'diagnose', icon: '🔬', label: 'Tashxis', href: '/diagnose' },
  { id: 'agronom', icon: '🌱', label: 'Agronom', href: '/agronom' },
  { id: 'community', icon: '👥', label: 'Radar', href: '/community' },
  { id: 'market', icon: '🛒', label: 'Bozor', href: '/market' },
]

export default function BotNav() {
  const pathname = usePathname()
  const router = useRouter()

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/'
    return pathname.startsWith(href)
  }

  return (
    <nav className="botnav" aria-label="Mobil navigatsiya">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className={'bn-item' + (isActive(it.href) ? ' active' : '')}
          onClick={() => router.push(it.href)}
        >
          <div className="bn-icon">{it.icon}</div>
          <div className="bn-label">{it.label}</div>
        </button>
      ))}
    </nav>
  )
}
