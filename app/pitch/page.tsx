'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  calculateCarbonCredits,
  calculateCropInsuranceQuote,
  AGRI_ACADEMY_MODULES,
} from '@/lib/agro-features'
import { LanguageSwitcher } from '@/lib/i18n'

const SOURCES = [
  "Research & Markets (2025): AI in Agriculture Market — $2.17B (2026) → $4.75B (2032), Research Nester $3.7B → $30.2B (2035, 26% CAGR).",
  'GM Insights (2025): Precision Farming Market — 26.3% CAGR 2025–2034 (gminsights.com).',
  'Mordor Intelligence (2025): Asia-Pacific AI Agriculture — 24.4% CAGR, eng tez o‘suvchi mintaqa.',
  "Startupbase & Uzdaily (2025): O‘zbekistonda venchur investitsiya $69.5M (2024) dan $329M (2025) ga 4x o‘sdi; IT Park Ventures 70 ta startupga $7.1M sarmoya kiritdi.",
  'IT Park Uzbekistan (2025–2026): IT Park Ventures $10M fond (2026 da 25–35 yangi AI/GreenTech investitsiya) + 1+1 Co-investment ($100K gacha) + $23,500 garovsiz kredit.',
  'FAO World Food Forum & MassChallenge Switzerland (2026): WFF Startup Innovation Awards 2026.',
  'CGIAR + IT Park + UNDP + FAO (2026): AgriTech4Uzbekistan Challenge ($30K equity-free grant).',
  'PlantVillage Dataset (Hughes & Salathé): 54,306 rasm · 38 kasallik sinfi + EfficientNetB0 TFLite offline eksport.',
  "Stat.uz (2025): O‘zbekiston YaIMda qishloq xo‘jaligi ulushi 28%, 4.5M+ fermer va dehqon xo‘jaliklari.",
  'Verra Carbon Standard (VCS) & EOS Data Analytics: Sentinel-2 NDVI + Verra agro-karbon sertifikatsiyasi.',
]

export default function Pitch2026Page() {
  const [areaHa, setAreaHa] = useState(5)
  const [drip, setDrip] = useState(true)
  const [organic, setOrganic] = useState(true)
  const [smartSpray, setSmartSpray] = useState(true)

  const [insCrop, setInsCrop] = useState('Pomidor')
  const [insNdvi, setInsNdvi] = useState(0.72)
  const [insEc, setInsEc] = useState(3.2)

  const carbon = calculateCarbonCredits({
    areaHa,
    dripIrrigation: drip,
    noTillOrOrganic: organic,
    smartSpray,
  })

  const insurance = calculateCropInsuranceQuote({
    crop: insCrop,
    areaHa,
    ndviMean: insNdvi,
    soilEc: insEc,
  })

  return (
    <div style={{ minHeight: '100vh', background: '#fafaf7', color: '#1a1208' }}>
      {/* Sticky Header */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: '#1a1208',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          padding: '0 20px',
          height: 60,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <Link href="/" style={{ textDecoration: 'none', fontWeight: 800, fontSize: 18, color: '#86efac' }}>
          Smart <span style={{ color: '#f59e0b', fontStyle: 'italic' }}>Agro</span> AI{' '}
          <span style={{ fontSize: 11, opacity: 0.65, color: '#fff', fontWeight: 500 }}>· 2026</span>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <LanguageSwitcher dark />
          <Link
            href="/"
            style={{
              padding: '7px 14px',
              borderRadius: 10,
              background: 'rgba(255,255,255,0.1)',
              color: '#fff',
              fontSize: 12.5,
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            ← Ilovaga qaytish
          </Link>
        </div>
      </header>

      {/* Dark Hero */}
      <section
        style={{
          background:
            'radial-gradient(ellipse at 70% 25%, rgba(45,106,47,0.32), transparent 58%), radial-gradient(ellipse at 15% 85%, rgba(200,150,42,0.16), transparent 50%), #1a1208',
          color: '#fff',
          padding: '64px 20px',
        }}
      >
        <div style={{ maxWidth: 1080, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 36, alignItems: 'center' }}>
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: 'rgba(245,158,11,0.15)',
                border: '1px solid rgba(245,158,11,0.35)',
                color: '#f59e0b',
                fontSize: 11,
                fontWeight: 700,
                padding: '5px 14px',
                borderRadius: 999,
                marginBottom: 18,
              }}
            >
              🇺🇿 O‘ZBEKISTON · AGRITECH &amp; FINTECH · 2026
            </div>
            <h1 style={{ fontFamily: 'var(--serif)', fontSize: 'clamp(34px, 5vw, 54px)', lineHeight: 1.08, margin: '0 0 16px' }}>
              Smart <em style={{ color: '#86efac' }}>Agro AI</em> — To‘liq 2026 Startap Strategiyasi
            </h1>
            <p style={{ color: 'rgba(255,255,255,0.72)', fontSize: 15, lineHeight: 1.75, marginBottom: 22 }}>
              PlantVillage (54,306 rasm · 38 sinf) EfficientNetB0 + TFLite offline Vision AI, FastAPI, Sentinel-2
              sun’iy yo‘ldosh, ikki tomonlama Fermer &amp; Iste’molchi bozori, Agro-Kredit Skoring, Sug‘urta va Verra Carbon Kredit ekotizimi.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link href="/diagnose" className="btn btn-primary" style={{ textDecoration: 'none' }}>
                🔬 Jonli Vision AI
              </Link>
              <Link
                href="/market"
                className="btn"
                style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', textDecoration: 'none' }}
              >
                🛒 Iste’molchi &amp; Fermer Bozori
              </Link>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[
              { val: '$3.7B', lbl: 'Global AI Agro bozor 2026 (2035 → $30.2B)' },
              { val: '$329M', lbl: 'UZ venchur investitsiya 2025 (+4x)' },
              { val: '4.5M', lbl: 'O‘zbekistondagi fermerlar (YaIM 28%)' },
              { val: '$0', lbl: 'MVP boshlang‘ich xarajat · 10 oy reja' },
            ].map((k) => (
              <div
                key={k.val}
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 16,
                  padding: 18,
                }}
              >
                <div style={{ fontFamily: 'var(--serif)', fontSize: 32, fontWeight: 800, color: '#86efac' }}>{k.val}</div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)', marginTop: 4 }}>{k.lbl}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div style={{ maxWidth: 1080, margin: '0 auto', padding: '44px 20px', display: 'flex', flexDirection: 'column', gap: 44 }}>
        {/* Interaktiv Carbon Kredit & Sug'urta Kalkulyatori */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 18 }}>
          <div style={{ background: '#142416', color: '#fff', borderRadius: 20, padding: 24, border: '1px solid rgba(134,239,172,0.22)' }}>
            <div style={{ fontSize: 11, color: '#86efac', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>
              🌿 CARBON KREDIT &amp; ESG KALKULYATORI (VERRA VCS)
            </div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: 22, margin: '8px 0 14px', color: '#fff' }}>
              Ekologik dehqonchilik daromadi
            </h2>

            <label style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', display: 'block', marginBottom: 6 }}>
              Dala maydoni: <b>{areaHa} gektar</b>
            </label>
            <input
              type="range"
              min={1}
              max={50}
              value={areaHa}
              onChange={(e) => setAreaHa(Number(e.target.value))}
              style={{ width: '100%', accentColor: '#86efac', marginBottom: 14 }}
            />

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              {[
                { label: '💧 Tomchilatib (-40% suv)', val: drip, set: setDrip },
                { label: '🌱 Organik/No-Till (+60% tuproq)', val: organic, set: setOrganic },
                { label: '🧪 Aqlli purkash (-35% kimyo)', val: smartSpray, set: setSmartSpray },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => opt.set(!opt.val)}
                  style={{
                    padding: '6px 11px',
                    borderRadius: 10,
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: '1px solid rgba(134,239,172,0.35)',
                    background: opt.val ? 'rgba(134,239,172,0.2)' : 'rgba(255,255,255,0.05)',
                    color: opt.val ? '#86efac' : 'rgba(255,255,255,0.6)',
                  }}
                >
                  {opt.val ? '✅ ' : '⬜ '}
                  {opt.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, background: 'rgba(0,0,0,0.28)', borderRadius: 14, padding: 14 }}>
              <div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>Yillik CO₂ tejash</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#86efac' }}>{carbon.co2TonsPerYear} tCO₂e</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>Fermer sof daromadi</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#fbbf24' }}>+${carbon.farmerNetUsd}/yil</div>
              </div>
            </div>
            <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.65)', marginTop: 10 }}>
              UN SDG 2, 6, 8, 12, 13, 15 · Standart: {carbon.standard}
            </div>
          </div>

          <div style={{ background: '#fff', borderRadius: 20, padding: 24, border: '1px solid rgba(26,18,8,0.1)' }}>
            <div style={{ fontSize: 11, color: '#2d6a2f', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>
              🛡️ AI HOSIL SUG‘URTASI (INSURTECH)
            </div>
            <h2 style={{ fontFamily: 'var(--serif)', fontSize: 22, margin: '8px 0 14px' }}>
              Parametrik sun’iy yo‘ldosh sug‘urtasi
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 14 }}>
              <div>
                <label className="input-label">Ekin</label>
                <select className="input" value={insCrop} onChange={(e) => setInsCrop(e.target.value)}>
                  <option value="Pomidor">Pomidor</option>
                  <option value="Sholi">Sholi</option>
                  <option value="Paxta">Paxta</option>
                </select>
              </div>
              <div>
                <label className="input-label">NDVI: {insNdvi}</label>
                <input
                  type="range"
                  min={0.3}
                  max={0.85}
                  step={0.05}
                  value={insNdvi}
                  onChange={(e) => setInsNdvi(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <label className="input-label">Sho‘r EC: {insEc}</label>
                <input
                  type="range"
                  min={1.5}
                  max={6.5}
                  step={0.5}
                  value={insEc}
                  onChange={(e) => setInsEc(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, background: '#e8f0e9', borderRadius: 14, padding: 14, marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 11, color: '#5a4a35' }}>Sug‘urta qoplamasi</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#2d6a2f' }}>${insurance.insuredValueUsd.toLocaleString()}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: '#5a4a35' }}>Yillik tarif ({insurance.ratePct}%)</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#1a1208' }}>${insurance.annualPremiumUsd}/yil</div>
              </div>
            </div>

            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: '#4a3520', lineHeight: 1.6 }}>
              {insurance.triggers.map((tr) => (
                <li key={tr}>{tr}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* 7 Daromad oqimi + 5 yillik proyeksiya */}
        <section>
          <h2 style={{ fontFamily: 'var(--serif)', fontSize: 28, marginBottom: 16 }}>7 xil daromad oqimi &amp; 5 yillik proyeksiya</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 22 }}>
            {[
              { title: 'Fermer Obuna (SaaS)', val: '$5–20/oy', desc: 'Basic bepul, Pro & Enterprise (10k fermer = $100K/oy)' },
              { title: 'Marketplace Komissiya', val: '5–8%', desc: '$2M GMV × 6% = $120K/yil' },
              { title: 'Agro Kredit Skoring API', val: '$0.5/so‘rov', desc: 'Banklar uchun 100K so‘rov/yil = $50K+' },
              { title: 'Carbon Kredit Ulushi', val: '10–15%', desc: 'Verra / Gold Standard savdosidan' },
              { title: 'Hukumat & B2B Tender', val: '$500K+', desc: 'Digital Uzbekistan 2030 & Vazirlik' },
              { title: 'Data & Insurtech Royalti', val: '$10–50K', desc: 'Anonim dala tahlili + sug‘urta hamkorligi' },
            ].map((b) => (
              <div key={b.title} style={{ background: '#fff', border: '1px solid rgba(26,18,8,0.08)', borderRadius: 14, padding: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{b.title}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: '#2d6a2f', margin: '4px 0' }}>{b.val}</div>
                <div style={{ fontSize: 12, color: '#6b5a45' }}>{b.desc}</div>
              </div>
            ))}
          </div>

          <div style={{ background: '#1a1208', color: '#fff', borderRadius: 16, overflow: 'hidden' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', padding: '12px 16px', background: 'rgba(255,255,255,0.06)', fontSize: 11, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase' }}>
              <span>Bosqich</span><span>Foydalanuvchi</span><span>ARR</span><span>Baholash</span>
            </div>
            {[
              ['2026 · MVP (Hozir)', '100–300', '$8K', 'Pre-seed'],
              ['2027 · Seed', '3,000', '$120K', '$800K'],
              ['2028 · Series A', '30,000', '$1.2M', '$8M'],
              ['2029 · Milliy', '200,000', '$6M', '$40M'],
              ['2031 · Markaziy Osiyo', '600,000+', '$20M+', '$130M+'],
            ].map((row) => (
              <div key={row[0]} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.07)', fontSize: 13.5 }}>
                <span style={{ fontWeight: 600, color: row[0].includes('2031') ? '#86efac' : '#fff' }}>{row[0]}</span>
                <span>{row[1]}</span>
                <span style={{ color: '#86efac', fontWeight: 700 }}>{row[2]}</span>
                <span style={{ color: '#fbbf24', fontWeight: 700 }}>{row[3]}</span>
              </div>
            ))}
          </div>
        </section>

        {/* AgriAcademy + Grantlar */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
          <div style={{ background: '#fff', border: '1px solid rgba(26,18,8,0.08)', borderRadius: 18, padding: 22 }}>
            <div style={{ fontSize: 11, color: '#2d6a2f', fontWeight: 700, textTransform: 'uppercase', marginBottom: 8 }}>
              🎓 AGRIACADEMY · FERMERLAR TA’LIMI
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {AGRI_ACADEMY_MODULES.map((m) => (
                <div key={m.id} style={{ background: '#f5f0e8', borderRadius: 12, padding: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}>
                    <span>{m.title}</span>
                    <span style={{ color: '#2d6a2f' }}>{m.rewardPoints}</span>
                  </div>
                  <div style={{ fontSize: 12, color: '#5a4a35', marginTop: 4 }}>{m.summary}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: '#fff', border: '1px solid rgba(26,18,8,0.08)', borderRadius: 18, padding: 22 }}>
            <div style={{ fontSize: 11, color: '#c8962a', fontWeight: 700, textTransform: 'uppercase', marginBottom: 8 }}>
              🏆 2026 GRANTLAR VA INVESTITSIYALAR
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.8, color: '#3d2d1a' }}>
              <li><b>IT Park Ventures ($10M fond):</b> 2026 da 25–35 AI &amp; GreenTech investitsiya ($100K+)</li>
              <li><b>WFF Startup Innovation Awards 2026 (FAO + MassChallenge):</b> Global agrifood grant &amp; mentorlik</li>
              <li><b>AgriTech4Uzbekistan Challenge (CGIAR + UNDP + FAO):</b> $30,000 equity-free grant</li>
              <li><b>President Tech Award &amp; 1+1 Mexanizm:</b> $100K gacha davlat co-investment + $23,500 garovsiz kredit</li>
            </ul>
          </div>
        </section>

        {/* 10 ta Tasdiqlangan Manba */}
        <section>
          <h2 style={{ fontFamily: 'var(--serif)', fontSize: 24, marginBottom: 12 }}>Tasdiqlangan 2025–2026 Manbalar (10 ta)</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {SOURCES.map((s, i) => (
              <div key={i} style={{ background: 'rgba(26,18,8,0.03)', border: '1px solid rgba(26,18,8,0.07)', borderRadius: 10, padding: '9px 14px', fontSize: 12.5, color: '#4a3520' }}>
                <b style={{ color: '#2d6a2f', fontFamily: 'var(--mono)' }}>[{i + 1}]</b> {s}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
