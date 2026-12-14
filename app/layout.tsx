import type { Metadata, Viewport } from 'next'
import { Plus_Jakarta_Sans, Space_Grotesk, JetBrains_Mono } from 'next/font/google'
import { LanguageProvider } from '@/lib/i18n'
import './globals.css'

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
})

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space',
  display: 'swap',
})

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
})

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://smartagro-zeta.vercel.app'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Fermerchi.uz · Smart Agro AI — O'zbekistondagi zamonaviy AI agronom",
  description:
    "Sun'iy intellekt bilan ekin kasalliklarini rasm orqali aniqlash, hosildorlikni +35% oshirish, FAO-56 sug'orish, Carbon kredit va agro-bozor platformasi.",
  manifest: '/manifest.json',
  alternates: { canonical: '/' },
}

export const viewport: Viewport = {
  themeColor: '#061b12',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="uz" className={`${jakarta.variable} ${spaceGrotesk.variable} ${jetbrains.variable}`}>
      <body>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  )
}
