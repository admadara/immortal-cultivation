/**
 * 生成洞府场景与热区装饰图（渐变占位，可后续替换为正式原画）
 * node scripts/gen-home-assets.mjs
 */
import { mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const BG_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'backgrounds')
const HOME_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'home')

const ZONES = [
  { file: 'home-warehouse.png', label: '仓库', colors: ['#2a3d52', '#1a2838'] },
  { file: 'home-equipment.png', label: '装备', colors: ['#3d4a2a', '#1e2a18'] },
  { file: 'home-spirit-field.png', label: '灵田', colors: ['#1e4a38', '#0f2820'] },
  { file: 'home-alchemy.png', label: '丹炉', colors: ['#4a3020', '#281810'] },
  { file: 'home-cultivation.png', label: '修炼', colors: ['#2a2858', '#141830'] },
  { file: 'home-combat.png', label: '试炼', colors: ['#4a2030', '#281018'] },
  { file: 'home-pets.png', label: '妖兽', colors: ['#283848', '#141c28'] },
]

async function loadSharp() {
  try {
    return (await import('sharp')).default
  } catch {
    console.error('请先安装 sharp: npm install sharp --save-dev')
    process.exit(1)
  }
}

function svgZone(label, c1, c2) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="384">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:${c1}"/>
          <stop offset="100%" style="stop-color:${c2}"/>
        </linearGradient>
      </defs>
      <rect width="512" height="384" fill="url(#g)"/>
      <text x="256" y="200" text-anchor="middle" fill="rgba(232,200,120,0.85)" font-size="36" font-family="serif">${label}</text>
    </svg>`
  )
}

function svgYard() {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
      <defs>
        <linearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" style="stop-color:#1a2838"/>
          <stop offset="55%" style="stop-color:#1e3a32"/>
          <stop offset="100%" style="stop-color:#0f1a14"/>
        </linearGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#sky)"/>
      <ellipse cx="960" cy="780" rx="720" ry="180" fill="rgba(30,50,40,0.5)"/>
      <text x="960" y="120" text-anchor="middle" fill="rgba(201,162,39,0.35)" font-size="72" font-family="serif">洞府</text>
    </svg>`
  )
}

async function main() {
  const sharp = await loadSharp()
  await mkdir(BG_DIR, { recursive: true })
  await mkdir(HOME_DIR, { recursive: true })

  await sharp(svgYard()).png().toFile(join(BG_DIR, 'home-yard.png'))
  console.log('wrote home-yard.png')

  for (const z of ZONES) {
    const buf = svgZone(z.label, z.colors[0], z.colors[1])
    await sharp(buf).resize(512, 384).png().toFile(join(HOME_DIR, z.file))
    console.log('wrote', z.file)
  }
  console.log('洞府资源生成完成')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
