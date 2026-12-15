export default function FermerchiLogo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="fmcLeaf" x1="16" y1="10" x2="48" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#bef264" />
          <stop offset="55%" stopColor="#4ade80" />
          <stop offset="100%" stopColor="#10b981" />
        </linearGradient>
      </defs>
      <path d="M12 21 C20 9, 44 9, 52 21" stroke="#6ee7b7" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="3 3" />
      <path d="M32 9 C43.5 15.5, 48 26.5, 46 37 C44 45.5, 38 50.5, 32 52 C26 50.5, 20 45.5, 18 37 C16 26.5, 20.5 15.5, 32 9 Z" fill="url(#fmcLeaf)" />
      <path d="M32 17 V52" stroke="#052e16" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M32 52 V58" stroke="#bef264" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M32 28 L40 22" stroke="#052e16" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M32 34 L23 28" stroke="#052e16" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M32 40 L40 35" stroke="#052e16" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M32 45 L24 41" stroke="#052e16" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="41" cy="21" r="2.8" fill="#052e16" stroke="#ecfccb" strokeWidth="1.4" />
      <circle cx="22" cy="27" r="2.8" fill="#052e16" stroke="#ecfccb" strokeWidth="1.4" />
      <circle cx="41" cy="34.5" r="2.8" fill="#052e16" stroke="#ecfccb" strokeWidth="1.4" />
      <circle cx="23" cy="40.5" r="2.8" fill="#052e16" stroke="#ecfccb" strokeWidth="1.4" />
      <circle cx="32" cy="31" r="3.4" fill="#fbbf24" stroke="#052e16" strokeWidth="1.4" />
    </svg>
  )
}
