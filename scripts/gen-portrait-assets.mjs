/**
 * 程序化占位：灵兽 / 妖兽头像（SVG→PNG）
 * 玩家角色请用 AI Q 版：npm run assets:portraits:prompts → GenerateImage → npm run assets:portraits:ai
 * node scripts/gen-portrait-assets.mjs
 */
import { mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const OUT = join(ROOT, 'client', 'public', 'assets', 'portraits')
const BG = '#141828'

/** 灵兽 / 妖兽占位（玩家 Q 版见 portrait-ai-manifest + gen-portrait-ai-assets） */
export const PORTRAIT_ASSETS = [
  { key: '狐', file: 'pet-fox.png', draw: drawFox },
  { key: '龟', file: 'pet-turtle.png', draw: drawTurtle },
  { key: '兽', file: 'pet-flame-beast.png', draw: drawFlameBeast },
  { key: '狼', file: 'pet-wolf.png', draw: drawWolf },
  { key: '蛇', file: 'pet-serpent.png', draw: drawSerpent },
  { key: '龙', file: 'pet-drake.png', draw: drawDrake },
  { key: '魅', file: 'foe-spirit.png', draw: drawSpirit },
  { key: '蜥', file: 'foe-salamander.png', draw: drawSalamander },
  { key: '匪', file: 'foe-bandit.png', draw: drawBandit },
  { key: '石', file: 'foe-golem.png', draw: drawGolem },
  { key: '蝠', file: 'foe-bat.png', draw: drawBat },
  { key: '修', file: 'foe-cultivator.png', draw: drawCultivator },
  { key: '影', file: 'foe-wraith.png', draw: drawWraith },
  { key: '妖', file: 'foe-generic.png', draw: drawGeneric },
]

function frame() {
  return `
    <defs>
      <radialGradient id="rim" cx="50%" cy="45%" r="52%">
        <stop offset="0%" stop-color="rgba(201,162,39,0.35)"/>
        <stop offset="100%" stop-color="rgba(20,24,40,0)"/>
      </radialGradient>
      <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#e8d5a3"/>
        <stop offset="100%" stop-color="#9a7b3a"/>
      </linearGradient>
    </defs>
    <circle cx="128" cy="128" r="118" fill="url(#rim)"/>
    <circle cx="128" cy="128" r="112" fill="none" stroke="url(#gold)" stroke-width="3" opacity="0.85"/>
  `
}

function svgBody(drawFn) {
  const inner = drawFn()
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
      <rect width="256" height="256" fill="${BG}"/>
      ${frame()}
      <g transform="translate(0,8)">${inner}</g>
    </svg>`
  )
}

function drawFox() {
  return `
    <ellipse cx="128" cy="205" rx="48" ry="14" fill="rgba(0,0,0,0.3)"/>
    <path d="M88 95 L72 55 L98 78 Z" fill="#e8c4a0"/>
    <path d="M168 95 L184 55 L158 78 Z" fill="#e8c4a0"/>
    <ellipse cx="128" cy="130" rx="58" ry="52" fill="#f0dcc0"/>
    <ellipse cx="128" cy="145" rx="38" ry="32" fill="#fff8f0"/>
    <circle cx="112" cy="122" r="7" fill="#2a1810"/>
    <circle cx="144" cy="122" r="7" fill="#2a1810"/>
    <ellipse cx="128" cy="138" rx="8" ry="6" fill="#c97850"/>
    <path d="M118 148 Q128 158 138 148" stroke="#6b4030" stroke-width="2" fill="none"/>
    <path d="M95 175 Q128 195 161 175" fill="#e8c4a0"/>
    <path d="M128 175 L128 210" stroke="#c9a227" stroke-width="3" opacity="0.5"/>
  `
}

function drawTurtle() {
  return `
    <ellipse cx="128" cy="208" rx="55" ry="12" fill="rgba(0,0,0,0.35)"/>
    <ellipse cx="128" cy="145" rx="72" ry="58" fill="#3d6b4a"/>
    <ellipse cx="128" cy="140" rx="58" ry="48" fill="#5a9a6a"/>
    <path d="M90 120 Q128 95 166 120 Q158 165 128 175 Q98 165 90 120" fill="#2d5a3a"/>
    <circle cx="128" cy="132" r="18" fill="#7fdbca" opacity="0.35"/>
    <ellipse cx="128" cy="88" rx="28" ry="22" fill="#6b9a7a"/>
    <circle cx="118" cy="86" r="4" fill="#1a2820"/>
    <circle cx="138" cy="86" r="4" fill="#1a2820"/>
    <path d="M70 150 L50 165 L65 170 Z" fill="#5a8a6a"/>
    <path d="M186 150 L206 165 L191 170 Z" fill="#5a8a6a"/>
  `
}

function drawFlameBeast() {
  return `
    <ellipse cx="128" cy="208" rx="50" ry="14" fill="rgba(0,0,0,0.35)"/>
    <path d="M128 55 Q95 90 88 140 Q100 180 128 190 Q156 180 168 140 Q161 90 128 55" fill="#8b3020"/>
    <path d="M128 70 Q108 100 104 135 Q115 165 128 172 Q141 165 152 135 Q148 100 128 70" fill="#e05030"/>
    <ellipse cx="128" cy="115" rx="32" ry="28" fill="#f08050"/>
    <circle cx="116" cy="108" r="6" fill="#ffd700"/>
    <circle cx="140" cy="108" r="6" fill="#ffd700"/>
    <path d="M118 125 L138 125 L128 138 Z" fill="#4a1810"/>
    <path d="M100 60 Q128 40 156 60" fill="none" stroke="#ff9040" stroke-width="4" opacity="0.7"/>
  `
}

function drawWolf() {
  return `
    <ellipse cx="128" cy="208" rx="52" ry="14" fill="rgba(0,0,0,0.35)"/>
    <path d="M90 100 L75 60 L105 85 Z" fill="#9aa0b0"/>
    <path d="M166 100 L181 60 L151 85 Z" fill="#9aa0b0"/>
    <ellipse cx="128" cy="135" rx="50" ry="45" fill="#b8bcc8"/>
    <ellipse cx="128" cy="150" rx="32" ry="28" fill="#d8dce8"/>
    <circle cx="114" cy="125" r="6" fill="#e94560"/>
    <circle cx="142" cy="125" r="6" fill="#e94560"/>
    <path d="M118 145 L138 145 L128 158 Z" fill="#4a4a58"/>
    <path d="M95 175 L128 200 L161 175" fill="#8a9098"/>
  `
}

function drawSerpent() {
  return `
    <ellipse cx="128" cy="210" rx="48" ry="12" fill="rgba(0,0,0,0.3)"/>
    <path d="M60 160 Q90 120 128 100 Q166 120 196 160 Q170 190 128 200 Q86 190 60 160" fill="#c9a227" opacity="0.9"/>
    <path d="M75 155 Q105 125 128 108 Q151 125 181 155" fill="none" stroke="#e8d5a3" stroke-width="3"/>
    <ellipse cx="128" cy="95" rx="28" ry="24" fill="#5a8a4a"/>
    <circle cx="118" cy="92" r="5" fill="#ffd700"/>
    <circle cx="138" cy="92" r="5" fill="#ffd700"/>
    <path d="M120 102 L136 102" stroke="#2a4020" stroke-width="2"/>
    <path d="M128 108 L128 75" stroke="#5a8a4a" stroke-width="8" stroke-linecap="round"/>
  `
}

function drawDrake() {
  return `
    <ellipse cx="128" cy="208" rx="54" ry="14" fill="rgba(0,0,0,0.35)"/>
    <path d="M128 48 L95 85 L88 130 L128 195 L168 130 L161 85 Z" fill="#4a3080"/>
    <path d="M128 65 L108 95 L104 125 L128 175 L152 125 L148 95 Z" fill="#7a50c0"/>
    <ellipse cx="128" cy="105" rx="30" ry="26" fill="#9a70e0"/>
    <circle cx="116" cy="100" r="7" fill="#ffd700"/>
    <circle cx="140" cy="100" r="7" fill="#ffd700"/>
    <path d="M75 95 L55 75 M181 95 L201 75" stroke="#c9a227" stroke-width="3"/>
    <path d="M128 48 Q145 35 160 50" fill="none" stroke="#e8d5a3" stroke-width="2"/>
  `
}

function drawSpirit() {
  return `
    <ellipse cx="128" cy="200" rx="40" ry="20" fill="rgba(127,219,202,0.15)"/>
    <path d="M128 60 Q95 100 90 150 Q128 190 166 150 Q161 100 128 60" fill="#7fdbca" opacity="0.55"/>
    <circle cx="128" cy="110" r="35" fill="#a8f0e0" opacity="0.7"/>
    <ellipse cx="128" cy="115" rx="12" ry="8" fill="#fff" opacity="0.5"/>
    <circle cx="118" cy="108" r="4" fill="#1a3a32"/>
    <circle cx="138" cy="108" r="4" fill="#1a3a32"/>
    <path d="M100 80 Q128 50 156 80" fill="none" stroke="#7fdbca" stroke-width="2"/>
  `
}

function drawSalamander() {
  return drawFlameBeast().replace('128 55', '128 65').replace('#8b3020', '#6b2818')
}

function drawBandit() {
  return `
    <ellipse cx="128" cy="205" rx="48" ry="14" fill="rgba(0,0,0,0.35)"/>
    <rect x="88" y="115" width="80" height="85" rx="12" fill="#4a3030"/>
    <circle cx="128" cy="88" r="32" fill="#c4a882"/>
    <path d="M96 75 Q128 55 160 75 L155 95 Q128 80 101 95 Z" fill="#2a1810"/>
    <ellipse cx="118" cy="90" rx="5" ry="6" fill="#1a1a1a"/>
    <ellipse cx="138" cy="90" rx="5" ry="6" fill="#1a1a1a"/>
    <path d="M108 55 L148 55 L140 72 L116 72 Z" fill="#3a2820"/>
    <path d="M75 130 L55 190 L75 188 L88 140" fill="#5a4030"/>
    <path d="M181 130 L201 190 L181 188 L168 140" fill="#5a4030"/>
  `
}

function drawGolem() {
  return `
    <ellipse cx="128" cy="210" rx="58" ry="12" fill="rgba(0,0,0,0.4)"/>
    <rect x="82" y="75" width="92" height="120" rx="18" fill="#6a7a88"/>
    <rect x="92" y="85" width="72" height="50" rx="8" fill="#8a9aa8"/>
    <rect x="100" y="95" width="20" height="12" fill="#c9a227" opacity="0.6"/>
    <rect x="136" y="95" width="20" height="12" fill="#c9a227" opacity="0.6"/>
    <rect x="108" y="145" width="40" height="35" rx="6" fill="#5a6a78"/>
    <path d="M70 120 L50 100 M186 120 L206 100" stroke="#7a8a98" stroke-width="12" stroke-linecap="round"/>
  `
}

function drawBat() {
  return `
    <ellipse cx="128" cy="200" rx="45" ry="16" fill="rgba(100,80,200,0.2)"/>
    <path d="M40 120 Q80 80 128 95 Q176 80 216 120 Q180 150 128 140 Q76 150 40 120" fill="#4a3a6a"/>
    <ellipse cx="128" cy="115" rx="28" ry="24" fill="#6a5a8a"/>
    <circle cx="118" cy="112" r="6" fill="#e94560"/>
    <circle cx="138" cy="112" r="6" fill="#e94560"/>
    <path d="M128 95 L128 70" stroke="#9a8ac0" stroke-width="4"/>
    <path d="M60 130 L30 160 M196 130 L226 160" stroke="#7a6aa0" stroke-width="3"/>
  `
}

function drawCultivator() {
  return drawBandit()
    .replace('#4a3030', '#5a3048')
    .replace('#3a2820', '#4a2838')
    .replace('#c4a882', '#d4b8a0')
}

function drawWraith() {
  return `
    <ellipse cx="128" cy="205" rx="50" ry="18" fill="rgba(80,60,140,0.25)"/>
    <path d="M128 50 Q90 110 85 170 Q128 200 171 170 Q166 110 128 50" fill="#5a4a8a" opacity="0.75"/>
    <ellipse cx="128" cy="120" rx="40" ry="45" fill="#8a7ac0" opacity="0.5"/>
    <ellipse cx="128" cy="125" rx="18" ry="22" fill="#c0b0f0" opacity="0.35"/>
    <circle cx="118" cy="115" r="8" fill="#e94560" opacity="0.8"/>
    <circle cx="138" cy="115" r="8" fill="#e94560" opacity="0.8"/>
    <path d="M70 90 Q128 30 186 90" fill="none" stroke="#a090e0" stroke-width="2" opacity="0.6"/>
  `
}

function drawGeneric() {
  return `
    <ellipse cx="128" cy="205" rx="48" ry="14" fill="rgba(0,0,0,0.35)"/>
    <path d="M128 70 Q85 110 82 155 Q128 185 174 155 Q171 110 128 70" fill="#8b2030"/>
    <circle cx="128" cy="125" r="42" fill="#c03050"/>
    <circle cx="115" cy="118" r="10" fill="#1a1018"/>
    <circle cx="141" cy="118" r="10" fill="#1a1018"/>
    <path d="M108 145 Q128 165 148 145" fill="#4a1018"/>
    <path d="M95 95 L75 70 M161 95 L181 70" stroke="#e94560" stroke-width="4" stroke-linecap="round"/>
  `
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
  for (const { key, file, draw } of PORTRAIT_ASSETS) {
    const outPath = join(OUT, file)
    await sharp(svgBody(draw)).resize(256, 256).png({ compressionLevel: 9 }).toFile(outPath)
    console.log(`  [${key}] → ${file}`)
  }
  console.log(`头像生成完成：${PORTRAIT_ASSETS.length} 张 → ${OUT}`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
