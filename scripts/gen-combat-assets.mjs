/**
 * 战斗场景背景 + 投掷物图标
 * node scripts/gen-combat-assets.mjs
 */
import { mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const OUT = join(ROOT, 'client', 'public', 'assets', 'ui', 'combat')

const PROJECTILES = [
  { file: 'proj-body-slash.png', draw: drawSlash },
  { file: 'proj-arcane-bolt.png', draw: drawBolt },
  { file: 'proj-arcane-lance.png', draw: drawLance },
  { file: 'proj-wind.png', draw: drawWind },
  { file: 'proj-shield.png', draw: drawShield },
  { file: 'proj-default.png', draw: drawDefault },
]

function svgProjectiles(drawFn) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
      <defs>
        <filter id="glow"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      ${drawFn()}
    </svg>`
  )
}

function drawSlash() {
  return `
    <path d="M8 48 L52 12" stroke="#e8d5a3" stroke-width="6" stroke-linecap="round" filter="url(#glow)"/>
    <path d="M14 44 L48 18" stroke="#c9a227" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
    <path d="M20 52 L44 28" stroke="#fff8e8" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
  `
}

function drawBolt() {
  return `
    <circle cx="32" cy="32" r="14" fill="#ff6040" opacity="0.35" filter="url(#glow)"/>
    <path d="M32 8 L26 28 L36 28 L28 56 L46 30 L34 30 L40 8 Z" fill="#ff9040" stroke="#ffd080" stroke-width="1.5"/>
    <circle cx="32" cy="32" r="6" fill="#fff8c0" opacity="0.9"/>
  `
}

function drawLance() {
  return `
    <ellipse cx="32" cy="32" rx="20" ry="8" fill="#8a60e0" opacity="0.35" filter="url(#glow)"/>
    <path d="M10 34 L54 30 L50 38 L10 42 Z" fill="#b090f0"/>
    <path d="M48 28 L58 20 L54 36 Z" fill="#e8e0ff"/>
    <circle cx="14" cy="36" r="5" fill="#7fdbca" opacity="0.8"/>
  `
}

function drawWind() {
  return `
    <path d="M8 36 Q24 20 40 32 Q48 38 56 28" fill="none" stroke="#7fdbca" stroke-width="4" stroke-linecap="round" filter="url(#glow)"/>
    <path d="M12 44 Q28 30 44 40 Q52 46 58 38" fill="none" stroke="#a8f0e0" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
    <path d="M16 50 Q30 40 46 48" fill="none" stroke="#c9a227" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
  `
}

function drawShield() {
  return `
    <path d="M32 10 L48 18 L48 36 Q48 50 32 56 Q16 50 16 36 L16 18 Z" fill="#6a8ab0" opacity="0.5" stroke="#c9a227" stroke-width="2" filter="url(#glow)"/>
    <path d="M32 18 L42 24 L42 34 Q42 42 32 46 Q22 42 22 34 L22 24 Z" fill="#9ab8d8" opacity="0.7"/>
  `
}

function drawDefault() {
  return `
    <circle cx="32" cy="32" r="12" fill="#c9a227" opacity="0.4" filter="url(#glow)"/>
    <circle cx="32" cy="32" r="6" fill="#f0e6c8"/>
  `
}

function svgArena() {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0a1020"/>
          <stop offset="45%" stop-color="#141830"/>
          <stop offset="100%" stop-color="#0d1814"/>
        </linearGradient>
        <radialGradient id="mist" cx="50%" cy="55%" r="55%">
          <stop offset="0%" stop-color="rgba(127,219,202,0.12)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
        </radialGradient>
        <radialGradient id="ember" cx="50%" cy="40%" r="40%">
          <stop offset="0%" stop-color="rgba(233,69,96,0.08)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
        </radialGradient>
      </defs>
      <rect width="960" height="540" fill="url(#sky)"/>
      <rect width="960" height="540" fill="url(#mist)"/>
      <rect width="960" height="540" fill="url(#ember)"/>
      <ellipse cx="480" cy="420" rx="380" ry="80" fill="rgba(20,40,35,0.45)"/>
      <ellipse cx="480" cy="430" rx="320" ry="50" fill="rgba(201,162,39,0.06)"/>
      <path d="M0 280 Q240 240 480 260 Q720 280 960 250 L960 540 L0 540 Z" fill="rgba(15,28,24,0.5)"/>
      <circle cx="120" cy="80" r="2" fill="#c9a227" opacity="0.35"/>
      <circle cx="340" cy="50" r="1.5" fill="#7fdbca" opacity="0.4"/>
      <circle cx="620" cy="70" r="2" fill="#e8d5a3" opacity="0.3"/>
      <circle cx="820" cy="100" r="1.5" fill="#c9a227" opacity="0.35"/>
      <circle cx="200" cy="140" r="1" fill="#fff" opacity="0.2"/>
      <circle cx="750" cy="120" r="1" fill="#fff" opacity="0.25"/>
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

  await sharp(svgArena()).resize(960, 540).png({ compressionLevel: 9 }).toFile(join(OUT, 'arena-bg.png'))
  console.log('wrote arena-bg.png')

  for (const { file, draw } of PROJECTILES) {
    await sharp(svgProjectiles(draw))
      .resize(64, 64)
      .png({ compressionLevel: 9 })
      .toFile(join(OUT, file))
    console.log('wrote', file)
  }
  console.log('战斗资源生成完成 →', OUT)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
