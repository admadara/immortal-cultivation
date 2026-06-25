/**
 * 登录 / 引导页国风场景与装饰图（SVG → PNG）
 * node scripts/gen-login-assets.mjs
 */
import { mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = join(__dirname, '..', 'client', 'public', 'assets', 'ui', 'auth')

function svgSplashBg() {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stop-color="#0c1228"/>
          <stop offset="40%" stop-color="#1a2848"/>
          <stop offset="100%" stop-color="#0a1818"/>
        </linearGradient>
        <radialGradient id="moon" cx="78%" cy="18%" r="18%">
          <stop offset="0%" stop-color="#f5ecd4"/>
          <stop offset="55%" stop-color="#e8d5a3" stop-opacity="0.5"/>
          <stop offset="100%" stop-color="#c9a227" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="qi" cx="50%" cy="70%" r="50%">
          <stop offset="0%" stop-color="rgba(127,219,202,0.18)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
        </radialGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#sky)"/>
      <circle cx="1480" cy="180" r="95" fill="url(#moon)" opacity="0.9"/>
      <circle cx="1480" cy="180" r="70" fill="#f8f0dc" opacity="0.35"/>
      <rect width="1920" height="1080" fill="url(#qi)"/>
      <path d="M0 620 Q320 520 640 580 Q960 640 1280 560 Q1600 480 1920 540 L1920 1080 L0 1080 Z" fill="#0f221c" opacity="0.85"/>
      <path d="M0 700 Q400 620 800 680 Q1200 740 1600 650 L1920 720 L1920 1080 L0 1080 Z" fill="#142a22" opacity="0.75"/>
      <path d="M0 780 Q480 720 960 760 Q1440 800 1920 740 L1920 1080 L0 1080 Z" fill="#1a3328" opacity="0.6"/>
      <path d="M200 780 Q280 640 360 780" stroke="rgba(201,162,39,0.15)" stroke-width="2" fill="none"/>
      <path d="M1500 760 Q1580 600 1660 760" stroke="rgba(127,219,202,0.12)" stroke-width="2" fill="none"/>
      <ellipse cx="960" cy="900" rx="700" ry="120" fill="rgba(201,162,39,0.05)"/>
      ${Array.from({ length: 40 }, (_, i) => {
        const x = (i * 173) % 1920
        const y = 40 + ((i * 97) % 400)
        const o = 0.15 + (i % 5) * 0.06
        return `<circle cx="${x}" cy="${y}" r="${1 + (i % 3)}" fill="#${i % 2 ? 'c9a227' : '7fdbca'}" opacity="${o}"/>`
      }).join('')}
    </svg>`
  )
}

function svgLoginBg() {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#12182e"/>
          <stop offset="50%" stop-color="#1e2d4a"/>
          <stop offset="100%" stop-color="#0d1614"/>
        </linearGradient>
        <radialGradient id="glow" cx="50%" cy="45%" r="45%">
          <stop offset="0%" stop-color="rgba(201,162,39,0.12)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
        </radialGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#sky)"/>
      <rect width="1920" height="1080" fill="url(#glow)"/>
      <path d="M0 500 L240 380 L480 420 L720 340 L960 400 L1200 320 L1440 380 L1680 300 L1920 360 L1920 1080 L0 1080 Z" fill="#152418" opacity="0.7"/>
      <path d="M0 650 L320 580 L640 620 L960 560 L1280 600 L1600 540 L1920 580 L1920 1080 L0 1080 Z" fill="#0f1c16" opacity="0.85"/>
      <rect x="760" y="200" width="400" height="500" rx="8" fill="rgba(22,33,62,0.25)" stroke="rgba(201,162,39,0.08)" stroke-width="2"/>
      <path d="M860 720 Q960 680 1060 720" stroke="rgba(127,219,202,0.2)" fill="none" stroke-width="3"/>
      ${Array.from({ length: 24 }, (_, i) => {
        const x = 80 + ((i * 79) % 1760)
        const y = 60 + ((i * 43) % 500)
        return `<circle cx="${x}" cy="${y}" r="1.5" fill="#c9a227" opacity="0.25"/>`
      }).join('')}
    </svg>`
  )
}

function svgLogoEmblem() {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
      <defs>
        <radialGradient id="g" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#3d5a80"/>
          <stop offset="100%" stop-color="#16213e"/>
        </radialGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f0e6c8"/>
          <stop offset="50%" stop-color="#c9a227"/>
          <stop offset="100%" stop-color="#8b6914"/>
        </linearGradient>
      </defs>
      <circle cx="160" cy="160" r="148" fill="url(#g)" stroke="url(#gold)" stroke-width="6"/>
      <circle cx="160" cy="160" r="120" fill="none" stroke="rgba(127,219,202,0.35)" stroke-width="2" stroke-dasharray="8 6"/>
      <path d="M160 70 L175 130 L240 130 L188 168 L208 230 L160 195 L112 230 L132 168 L80 130 L145 130 Z" fill="url(#gold)" opacity="0.95"/>
      <ellipse cx="160" cy="200" rx="42" ry="28" fill="none" stroke="#7fdbca" stroke-width="3" opacity="0.7"/>
      <path d="M130 210 Q160 250 190 210" stroke="#7fdbca" stroke-width="2" fill="none" opacity="0.5"/>
      <text x="160" y="278" text-anchor="middle" fill="#c9a227" font-size="22" font-family="serif">修仙炼丹</text>
    </svg>`
  )
}

function svgLoginPanel() {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="640" viewBox="0 0 520 640">
      <defs>
        <linearGradient id="panel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e2f4a" stop-opacity="0.92"/>
          <stop offset="100%" stop-color="#121a2e" stop-opacity="0.95"/>
        </linearGradient>
        <linearGradient id="border" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#e8d5a3"/>
          <stop offset="50%" stop-color="#c9a227"/>
          <stop offset="100%" stop-color="#6b5420"/>
        </linearGradient>
      </defs>
      <rect x="20" y="16" width="480" height="608" rx="16" fill="url(#panel)" stroke="url(#border)" stroke-width="4"/>
      <rect x="36" y="32" width="448" height="576" rx="10" fill="none" stroke="rgba(127,219,202,0.25)" stroke-width="1"/>
      <path d="M36 80 L484 80" stroke="rgba(201,162,39,0.35)" stroke-width="1"/>
      <path d="M260 32 L260 608" stroke="rgba(201,162,39,0.08)" stroke-width="1"/>
      <circle cx="48" cy="48" r="6" fill="#c9a227" opacity="0.6"/>
      <circle cx="472" cy="48" r="6" fill="#c9a227" opacity="0.6"/>
      <circle cx="48" cy="592" r="6" fill="#c9a227" opacity="0.6"/>
      <circle cx="472" cy="592" r="6" fill="#c9a227" opacity="0.6"/>
      <text x="260" y="58" text-anchor="middle" fill="#c9a227" font-size="18" font-family="serif" opacity="0.85">登 录 仙 府</text>
    </svg>`
  )
}

function svgSplashCard() {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="420" viewBox="0 0 720 420">
      <defs>
        <linearGradient id="c" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(30,45,70,0.88)"/>
          <stop offset="100%" stop-color="rgba(15,22,40,0.94)"/>
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="704" height="404" rx="20" fill="url(#c)" stroke="#c9a227" stroke-width="3"/>
      <rect x="24" y="24" width="672" height="372" rx="14" fill="none" stroke="rgba(127,219,202,0.3)" stroke-width="1"/>
      <text x="360" y="200" text-anchor="middle" fill="#f0e6c8" font-size="42" font-family="serif">修仙炼丹</text>
      <text x="360" y="250" text-anchor="middle" fill="#7fdbca" font-size="18" font-family="serif">踏入仙途 · 炼就金丹</text>
    </svg>`
  )
}

async function loadSharp() {
  try {
    return (await import('sharp')).default
  } catch {
    console.error('请先安装 sharp: npm install sharp --save-dev')
    process.exit(1)
  }
}

async function main() {
  const sharp = await loadSharp()
  await mkdir(OUT, { recursive: true })

  const jobs = [
    { svg: svgSplashBg(), file: 'splash-bg.png', w: 1920, h: 1080 },
    { svg: svgLoginBg(), file: 'login-bg.png', w: 1920, h: 1080 },
    { svg: svgLogoEmblem(), file: 'logo-emblem.png', w: 320, h: 320 },
    { svg: svgLoginPanel(), file: 'login-panel.png', w: 520, h: 640 },
    { svg: svgSplashCard(), file: 'splash-card.png', w: 720, h: 420 },
  ]

  for (const { svg, file, w, h } of jobs) {
    await sharp(svg).resize(w, h).png({ compressionLevel: 9 }).toFile(join(OUT, file))
    console.log('wrote', file)
  }
  console.log('登录/引导资源 →', OUT)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
