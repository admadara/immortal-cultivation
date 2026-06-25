/**
 * 三派宗门场景 + 设施装饰图（SVG 原画 → PNG）
 * node scripts/gen-sect-assets.mjs
 * node scripts/gen-sect-assets.mjs --force   # 含青云宗主背景一并覆盖
 */
import { mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const BG_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'backgrounds')
const SECT_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'sect')
const FORCE = process.argv.includes('--force')

const FACILITIES = [
  { id: 'join', label: '山门' },
  { id: 'spells', label: '传功殿' },
  { id: 'donate', label: '功德殿' },
  { id: 'tasks', label: '任务榜' },
]

const SECTS = [
  {
    key: 'guiwang',
    name: '鬼王宗',
    skipHallUnlessForce: true,
    hall: {
      sky: ['#1a0810', '#3d1420', '#0c0608'],
      mist: 'rgba(180,50,35,0.22)',
      moon: '#e8c8a0',
      palette: { far: '#4a1828', mid: '#2a1018', near: '#18080c', glow: 'rgba(220,70,40,0.25)' },
      accent: '#d06040',
      roof: '#5a2028',
      wall: '#3a1820',
      path: '#2a1818',
    },
    zone: { sky: ['#220c10', '#3a1824'], accent: '#e07050', roof: '#6a2830', wall: '#3a2028' },
  },
  {
    key: 'qingyun',
    name: '青云宗',
    skipHallUnlessForce: true,
    hall: {
      sky: ['#0c1428', '#1a3058', '#0a1218'],
      mist: 'rgba(90,150,230,0.2)',
      moon: '#f0ecd8',
      palette: { far: '#1a3858', mid: '#142840', near: '#0e1c30', glow: 'rgba(100,170,240,0.22)' },
      accent: '#88c0f0',
      roof: '#2a5078',
      wall: '#1e3858',
      path: '#182838',
    },
    zone: { sky: ['#101828', '#243858'], accent: '#7eb8f0', roof: '#3a5888', wall: '#243850' },
  },
  {
    key: 'chanxin',
    name: '禅心寺',
    skipHallUnlessForce: true,
    hall: {
      sky: ['#0a1218', '#1a3038', '#080e10'],
      mist: 'rgba(127,219,202,0.18)',
      moon: null,
      palette: { far: '#183028', mid: '#102420', near: '#0c1814', glow: 'rgba(127,219,202,0.2)' },
      accent: '#7fdbca',
      roof: '#2a5850',
      wall: '#1e4038',
      path: '#142820',
    },
    zone: { sky: ['#0c1818', '#1a3028'], accent: '#7fdbca', roof: '#3a6860', wall: '#284840' },
  },
]

function mountains(p, opacity = 0.85) {
  return `
    <path d="M0 420 L240 300 L480 360 L720 260 L960 320 L1200 240 L1440 300 L1680 220 L1920 280 L1920 1080 L0 1080Z" fill="${p.far}" opacity="${opacity}"/>
    <path d="M0 560 L300 460 L600 520 L900 440 L1200 500 L1500 420 L1920 480 L1920 1080 L0 1080Z" fill="${p.mid}" opacity="${opacity + 0.05}"/>
    <path d="M0 680 L400 600 L800 640 L1200 580 L1600 620 L1920 560 L1920 1080 L0 1080Z" fill="${p.near}" opacity="${opacity + 0.1}"/>
  `
}

function clouds(y, color, n = 6) {
  let s = ''
  for (let i = 0; i < n; i++) {
    const x = 120 + i * 280 + (i % 2) * 60
    s += `<ellipse cx="${x}" cy="${y + (i % 3) * 12}" rx="90" ry="28" fill="${color}" opacity="0.35"/>
      <ellipse cx="${x + 50}" cy="${y - 8}" rx="70" ry="22" fill="${color}" opacity="0.28"/>`
  }
  return s
}

function grandHall(x, y, w, h, roof, wall, accent, tiers = 3) {
  const cx = x + w / 2
  let s = ''
  for (let t = 0; t < tiers; t++) {
    const tw = w * (1 - t * 0.12)
    const tx = x + (w - tw) / 2
    const ty = y + t * 42
    const th = h - t * 42
    s += `
      <rect x="${tx}" y="${ty + th * 0.32}" width="${tw}" height="${th * 0.68}" fill="${wall}" opacity="0.9"/>
      <path d="M${tx - 12} ${ty + th * 0.35} L${cx} ${ty} L${tx + tw + 12} ${ty + th * 0.35} Z" fill="${roof}"/>
      <rect x="${cx - tw * 0.08}" y="${ty + th * 0.45}" width="${tw * 0.16}" height="${th * 0.55}" fill="${accent}" opacity="0.35"/>
    `
  }
  s += `<line x1="${cx}" y1="${y}" x2="${cx}" y2="${y + h}" stroke="${accent}" stroke-width="3" opacity="0.45"/>`
  return s
}

function stonePath(y, color) {
  return `
    <path d="M760 ${y} Q960 ${y - 40} 1160 ${y} L1180 ${y + 80} L740 ${y + 80}Z" fill="${color}" opacity="0.7"/>
    <ellipse cx="960" cy="${y + 120}" rx="520" ry="70" fill="${color}" opacity="0.35"/>
  `
}

function lanternsRow(x, y, color, count) {
  let s = ''
  for (let i = 0; i < count; i++) {
    const lx = x + i * 56
    s += `<line x1="${lx}" y1="${y - 30}" x2="${lx}" y2="${y - 10}" stroke="${color}" stroke-width="2" opacity="0.5"/>
      <ellipse cx="${lx}" cy="${y}" rx="12" ry="16" fill="${color}" opacity="0.65"/>
      <ellipse cx="${lx}" cy="${y}" rx="20" ry="24" fill="${color}" opacity="0.12"/>`
  }
  return s
}

function pine(x, y, accent) {
  return `
    <line x1="${x}" y1="${y + 80}" x2="${x}" y2="${y}" stroke="${accent}" stroke-width="4" opacity="0.5"/>
    <path d="M${x} ${y} L${x - 28} ${y + 36} L${x + 28} ${y + 36}Z" fill="${accent}" opacity="0.35"/>
    <path d="M${x} ${y + 24} L${x - 22} ${y + 56} L${x + 22} ${y + 56}Z" fill="${accent}" opacity="0.28"/>
  `
}

function lotusPond(cx, cy, accent) {
  return `
    <ellipse cx="${cx}" cy="${cy}" rx="200" ry="50" fill="${accent}" opacity="0.15"/>
    <ellipse cx="${cx - 60}" cy="${cy - 10}" rx="40" ry="14" fill="${accent}" opacity="0.35"/>
    <ellipse cx="${cx + 50}" cy="${cy + 5}" rx="36" ry="12" fill="${accent}" opacity="0.3"/>
  `
}

function bloodMist(accent) {
  return `
    <ellipse cx="400" cy="640" rx="280" ry="60" fill="${accent}" opacity="0.12"/>
    <ellipse cx="1400" cy="600" rx="320" ry="70" fill="${accent}" opacity="0.1"/>
  `
}

function svgHall(sect) {
  const h = sect.hall
  const moon = h.moon
    ? `<circle cx="1580" cy="140" r="64" fill="${h.moon}" opacity="0.85"/>
       <circle cx="1580" cy="140" r="90" fill="${h.moon}" opacity="0.12"/>`
    : ''
  let theme = ''
  if (sect.key === 'guiwang') {
    theme = bloodMist(h.palette.glow) + lanternsRow(680, 500, h.accent, 7)
  } else if (sect.key === 'qingyun') {
    theme = clouds(380, h.accent, 8) + clouds(520, 'rgba(200,220,255,0.4)', 5)
  } else {
    theme = lotusPond(960, 780, h.accent) + pine(220, 520, h.accent) + pine(1680, 540, h.accent)
  }

  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${h.sky[0]}"/>
          <stop offset="50%" stop-color="${h.sky[1]}"/>
          <stop offset="100%" stop-color="${h.sky[2]}"/>
        </linearGradient>
        <radialGradient id="mist" cx="50%" cy="70%" r="55%">
          <stop offset="0%" stop-color="${h.mist}"/>
          <stop offset="100%" stop-color="transparent"/>
        </radialGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#sky)"/>
      ${moon}
      ${mountains(h.palette)}
      <rect width="1920" height="1080" fill="url(#mist)"/>
      ${theme}
      ${grandHall(200, 340, 260, 220, h.roof, h.wall, h.accent)}
      ${grandHall(1460, 320, 280, 240, h.roof, h.wall, h.accent)}
      ${grandHall(660, 220, 600, 320, h.roof, h.wall, h.accent, 4)}
      ${stonePath(720, h.path)}
      ${lanternsRow(820, 560, h.accent, 5)}
      <ellipse cx="960" cy="980" rx="700" ry="100" fill="${h.palette.glow}" opacity="0.5"/>
    </svg>`
  )
}

function svgSelectHall() {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#121828"/>
          <stop offset="100%" stop-color="#0a1018"/>
        </linearGradient>
      </defs>
      <rect width="1920" height="1080" fill="url(#sky)"/>
      ${mountains({ far: '#1a2838', mid: '#152228', near: '#101820', glow: 'rgba(201,162,39,0.1)' })}
      ${clouds(300, 'rgba(201,162,39,0.25)', 5)}
      ${grandHall(160, 480, 220, 200, '#6a3030', '#4a2830', '#e87840')}
      ${grandHall(750, 460, 420, 260, '#3a5880', '#283850', '#7eb8e8', 4)}
      ${grandHall(1540, 480, 220, 200, '#3a6860', '#284838', '#7fdbca')}
      ${stonePath(700, '#1a2230')}
    </svg>`
  )
}

function facilityJoin(z) {
  return `
    ${grandHall(180, 60, 280, 200, z.roof, z.wall, z.accent, 3)}
    <path d="M40 260 L300 120 L560 260 L560 320 L40 320Z" fill="${z.roof}" opacity="0.85"/>
    <rect x="220" y="280" width="120" height="50" fill="${z.accent}" opacity="0.35"/>
    ${lanternsRow(120, 220, z.accent, 6)}
  `
}

function facilitySpells(z) {
  return `
    ${grandHall(60, 40, 200, 170, z.roof, z.wall, z.accent)}
    ${grandHall(360, 55, 200, 155, z.roof, z.wall, z.accent)}
    <ellipse cx="320" cy="290" rx="200" ry="35" fill="${z.accent}" opacity="0.15"/>
    <circle cx="320" cy="180" r="48" fill="none" stroke="${z.accent}" stroke-width="3" opacity="0.4"/>
    <circle cx="320" cy="180" r="70" fill="none" stroke="${z.accent}" stroke-width="1" opacity="0.2"/>
  `
}

function facilityDonate(z) {
  return `
    <rect x="80" y="100" width="480" height="160" rx="10" fill="${z.wall}" opacity="0.85"/>
    <path d="M60 100 L320 20 L580 100" fill="${z.roof}"/>
    <rect x="140" y="160" width="80" height="80" rx="40" fill="${z.accent}" opacity="0.25"/>
    <rect x="420" y="160" width="80" height="80" rx="40" fill="${z.accent}" opacity="0.2"/>
    <ellipse cx="320" cy="300" rx="180" ry="30" fill="${z.accent}" opacity="0.12"/>
  `
}

function facilityTasks(z) {
  return `
    <rect x="100" y="70" width="440" height="230" rx="8" fill="${z.wall}" opacity="0.8" stroke="${z.accent}" stroke-width="4"/>
    <rect x="420" y="90" width="100" height="90" fill="${z.roof}" opacity="0.7"/>
    <line x1="140" y1="130" x2="400" y2="130" stroke="${z.accent}" stroke-width="2" opacity="0.35"/>
    <line x1="140" y1="175" x2="360" y2="175" stroke="${z.accent}" stroke-width="2" opacity="0.28"/>
    <line x1="140" y1="220" x2="380" y2="220" stroke="${z.accent}" stroke-width="2" opacity="0.22"/>
    <rect x="150" y="250" width="60" height="36" fill="${z.accent}" opacity="0.3"/>
  `
}

function svgFacility(sect, fac) {
  const z = sect.zone
  const draw = {
    join: facilityJoin,
    spells: facilitySpells,
    donate: facilityDonate,
    tasks: facilityTasks,
  }[fac.id](z)

  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 640 360">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stop-color="${z.sky[0]}"/>
          <stop offset="100%" stop-color="${z.sky[1]}"/>
        </linearGradient>
        <radialGradient id="glow" cx="50%" cy="80%" r="50%">
          <stop offset="0%" stop-color="${z.accent}" stop-opacity="0.2"/>
          <stop offset="100%" stop-color="transparent"/>
        </radialGradient>
      </defs>
      <rect width="640" height="360" fill="url(#bg)"/>
      <rect width="640" height="360" fill="url(#glow)"/>
      ${mountains({ far: z.wall, mid: z.wall, near: z.wall, glow: z.accent })}
      ${draw}
    </svg>`
  )
}

function svgSelectJoin() {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 640 360">
      <rect width="640" height="360" fill="#141828"/>
      ${grandHall(40, 50, 160, 130, '#6a3030', '#4a2830', '#e87840')}
      ${grandHall(240, 40, 160, 140, '#3a5880', '#283850', '#7eb8e8')}
      ${grandHall(440, 50, 160, 130, '#3a6860', '#284838', '#7fdbca')}
      <ellipse cx="320" cy="300" rx="260" ry="40" fill="rgba(201,162,39,0.15)"/>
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
  await mkdir(BG_DIR, { recursive: true })
  await mkdir(join(SECT_DIR, 'select'), { recursive: true })

  await sharp(svgSelectHall()).resize(1920, 1080).png({ compressionLevel: 8 }).toFile(join(BG_DIR, 'sect-select-bg.png'))
  console.log('wrote sect-select-bg.png')

  await sharp(svgSelectJoin()).resize(800, 450).png({ compressionLevel: 8 }).toFile(join(SECT_DIR, 'select', 'sect-join.png'))
  console.log('wrote sect/select/sect-join.png')

  for (const sect of SECTS) {
    const hallFile = `sect-${sect.key}-hall.png`
    const hallPath = join(BG_DIR, hallFile)
    const skipHall = sect.skipHallUnlessForce && existsSync(hallPath) && !FORCE

    if (skipHall) {
      console.log('skip', hallFile, '(已有；加 --force 可覆盖)')
    } else {
      await sharp(svgHall(sect)).resize(1920, 1080).png({ compressionLevel: 8 }).toFile(hallPath)
      console.log('wrote', hallFile)
    }

    const sectOut = join(SECT_DIR, sect.key)
    await mkdir(sectOut, { recursive: true })
    for (const fac of FACILITIES) {
      const file = `sect-${sect.key}-${fac.id}.png`
      await sharp(svgFacility(sect, fac))
        .resize(800, 450)
        .png({ compressionLevel: 8 })
        .toFile(join(sectOut, file))
      console.log('wrote', `sect/${sect.key}/${file}`)
    }
  }

  console.log('\n宗门 PNG 已生成：')
  console.log('  主背景 →', BG_DIR)
  console.log('  设施图 →', SECT_DIR)
  if (!FORCE) console.log('提示：覆盖青云宗主背景请执行 npm run assets:sects -- --force')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
