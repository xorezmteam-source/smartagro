'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useLanguage } from '@/lib/i18n'

export default function BotNav() {
  const pathname = usePathname()
  const router = useRouter()
  const { t } = useLanguage()

  const items = [
    { id: 'home', icon: '🏠', label: t.nav.home.split(' ')[0], href: '/' },
    { id: 'diagnose', icon: '🔬', label: t.nav.diagnose.split(' ').slice(-1)[0], href: '/diagnose' },
    { id: 'agronom', icon: '🌱', label: t.nav.agronom, href: '/agronom' },
    { id: 'community', icon: '👥', label: t.nav.community, href: '/community' },
    { id: 'market', icon: '🛒', label: t.nav.market, href: '/market' },
  ]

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
