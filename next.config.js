/** @type {import('next').NextConfig} */
const securityHeaders = [
  // XSS himoyasi
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block',
  },
  // Clickjacking himoyasi
  {
    key: 'X-Frame-Options',
    value: 'SAMEORIGIN',
  },
  // MIME-type sniffing oldini olish
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  // Referrer policy
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  // Permissions policy — kerakli funksiyalarni cheklash
  {
    key: 'Permissions-Policy',
    value: 'camera=(self), microphone=(self), geolocation=(self), payment=()',
  },
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'off',
  },
  // HSTS — HTTPS majburiy
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  // Content Security Policy — XSS himoyasi
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://vercel.live https://telegram.org",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://images.unsplash.com https://*.supabase.co https://telegram.org",
      "media-src 'self' blob: https://upload.wikimedia.org",
      "connect-src 'self' https://*.supabase.co https://api.open-meteo.com https://catalogue.dataspace.copernicus.eu wss://*.supabase.co",
      "frame-src 'self' https://oauth.telegram.org",
      "frame-ancestors 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      'upgrade-insecure-requests',
    ].join('; '),
  },
]

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false, // X-Powered-By header'ni o'chirish (texnologiya oshkor qilmaslik)
  
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'https', hostname: 'images.unsplash.com' }
    ]
  },

  async headers() {
    return [
      {
        // Barcha route'larga
        source: '/:path*',
        headers: securityHeaders,
      },
    ]
  },

  async redirects() {
    return [
      // /home → / (eski URL'larni qayta yo'naltirish)
      {
        source: '/home',
        destination: '/',
        permanent: true,
      },
    ]
  },
}

module.exports = nextConfig
