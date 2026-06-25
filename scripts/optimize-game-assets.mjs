/**
 * 将 client/public/assets 下 PNG 缩放到合适尺寸并压缩。
 * 用法（项目根目录）：
 *   npm install sharp --save-dev
 *   node scripts/optimize-game-assets.mjs
 */
import { readdir, stat, mkdir } from 'node:fs/promises'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const ASSETS = join(ROOT, 'client', 'public', 'assets')

/** 相对 assets/ 的路径前缀 → [maxWidth, maxHeight] */
const RULES = [
  { match: (p) => p.includes('icons/kinds') || p.includes('icons/templates'), size: [256, 256] },
  { match: (p) => p.includes('ui/nav'), size: [128, 128] },
  { match: (p) => p.includes('portraits'), size: [128, 128] },
  { match: (p) => p.includes('ui/combat') && p.includes('arena'), size: [960, 540] },
  { match: (p) => p.includes('ui/combat'), size: [64, 64] },
  { match: (p) => p.includes('realms'), size: [960, 360] },
  { match: (p) => p.includes('ui/backgrounds'), size: [1920, 1080] },
  { match: (p) => p.includes('ui/home') && !p.includes('-thumb'), size: [1280, 480] },
  { match: (p) => p.includes('ui/home') && p.includes('-thumb'), size: [320, 180] },
  { match: (p) => p.includes('ui/market'), size: [1280, 480] },
  { match: (p) => p.includes('ui/sect'), size: [1280, 720] },
]

async function loadSharp() {
  try {
    return (await import('sharp')).default
  } catch {
    console.error(
      '缺少 sharp。请在项目根执行：npm install sharp --save-dev\n然后：node scripts/optimize-game-assets.mjs'
    )
    process.exit(1)
  }
}

async function walk(dir, files = []) {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const e of entries) {
    const full = join(dir, e.name)
    if (e.isDirectory()) await walk(full, files)
    else if (e.name.toLowerCase().endsWith('.png')) files.push(full)
  }
  return files
}

function ruleFor(rel) {
  for (const r of RULES) {
    if (r.match(rel)) return r.size
  }
  return [512, 512]
}

async function optimizeFile(sharp, file) {
  const rel = relative(ASSETS, file).replace(/\\/g, '/')
  const [w, h] = ruleFor(rel)
  const before = (await stat(file)).size
  const tmp = file + '.opt.tmp'
  await sharp(file)
    .resize(w, h, { fit: 'inside', withoutEnlargement: true })
    .png({ compressionLevel: 9, palette: false })
    .toFile(tmp)
  const { rename, unlink } = await import('node:fs/promises')
  await unlink(file)
  await rename(tmp, file)
  const after = (await stat(file)).size
  const pct = before ? Math.round((1 - after / before) * 100) : 0
  console.log(`  ${rel}  ${(before / 1024).toFixed(0)}KB → ${(after / 1024).toFixed(0)}KB (-${pct}%)`)
}

async function main() {
  await mkdir(ASSETS, { recursive: true })
  const sharp = await loadSharp()
  const files = await walk(ASSETS)
  if (!files.length) {
    console.log('未找到 PNG，请先放入 client/public/assets/')
    return
  }
  console.log(`优化 ${files.length} 个 PNG …`)
  for (const f of files) {
    await optimizeFile(sharp, f)
  }
  console.log('完成。')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
