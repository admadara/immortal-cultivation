/**
 * 洞府场景与设施内景（国风 gouache，对齐百宝阁 shop-pavilion 风格）
 *
 * 正式图由 AI 按 STYLE_PROMPT_SUFFIX 生成后放入：
 *   Cursor 项目 assets/*.png → 本脚本复制到 public
 *
 * 用法（项目根）：
 *   node scripts/gen-cave-dwelling-assets.mjs
 *   npm run assets:optimize
 */
import { mkdir, copyFile, access } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const CURSOR_ASSETS = join(ROOT, '..', '..', '..', '.cursor', 'projects', 'd-test-xiuxianliandan', 'assets')

const BG_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'backgrounds')
const HOME_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'home')

const FILES = [
  { src: 'home-yard.png', dest: join(BG_DIR, 'home-yard.png') },
  { src: 'home-warehouse.png', dest: join(HOME_DIR, 'home-warehouse.png') },
  { src: 'home-equipment.png', dest: join(HOME_DIR, 'home-equipment.png') },
  { src: 'home-spirit-field.png', dest: join(HOME_DIR, 'home-spirit-field.png') },
  { src: 'home-alchemy.png', dest: join(HOME_DIR, 'home-alchemy.png') },
  { src: 'home-cultivation.png', dest: join(HOME_DIR, 'home-cultivation.png') },
  { src: 'home-combat.png', dest: join(HOME_DIR, 'home-combat.png') },
  { src: 'home-pets.png', dest: join(HOME_DIR, 'home-pets.png') },
]

async function exists(p) {
  try {
    await access(p)
    return true
  } catch {
    return false
  }
}

async function main() {
  await mkdir(BG_DIR, { recursive: true })
  await mkdir(HOME_DIR, { recursive: true })

  let copied = 0
  for (const { src, dest } of FILES) {
    const from = join(CURSOR_ASSETS, src)
    if (!(await exists(from))) {
      console.warn(`跳过（源文件不存在）: ${from}`)
      console.warn('  请先在 Cursor 用 GenerateImage 生成同名 PNG 到 assets 目录')
      continue
    }
    await copyFile(from, dest)
    console.log('copied', dest)
    copied++
  }

  if (!copied) {
    console.error('未复制任何文件。可改 CURSOR_ASSETS 路径或手动放入 public 目录。')
    process.exit(1)
  }
  console.log(`完成 ${copied}/${FILES.length}，建议执行: npm run assets:optimize`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
