/**
 * 宗门 AI 原画 → public（对齐洞府 gen-cave-dwelling-assets 流程）
 *
 * 1. 用 Cursor GenerateImage 生成 PNG 到 assets 目录（见 FILES 列表文件名）
 * 2. node scripts/gen-sect-ai-assets.mjs
 * 3. npm run assets:optimize
 *
 * 源目录（按顺序尝试）：
 *   - 环境变量 CURSOR_ASSETS_DIR
 *   - %USERPROFILE%\.cursor\projects\d-test-xiuxianliandan\assets
 *   - 项目根 assets/
 */
import { mkdir, copyFile, access } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const BG_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'backgrounds')
const SECT_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'sect')

const SOURCE_DIRS = [
  process.env.CURSOR_ASSETS_DIR,
  join(homedir(), '.cursor', 'projects', 'd-test-xiuxianliandan', 'assets'),
  join(ROOT, 'assets'),
].filter(Boolean)

const FILES = [
  { src: 'sect-guiwang-hall.png', dest: join(BG_DIR, 'sect-guiwang-hall.png') },
  { src: 'sect-qingyun-hall.png', dest: join(BG_DIR, 'sect-qingyun-hall.png') },
  { src: 'sect-chanxin-hall.png', dest: join(BG_DIR, 'sect-chanxin-hall.png') },
  { src: 'sect-select-bg.png', dest: join(BG_DIR, 'sect-select-bg.png') },
  { src: 'sect-join.png', dest: join(SECT_DIR, 'select', 'sect-join.png') },
  { src: 'sect-guiwang-join.png', dest: join(SECT_DIR, 'guiwang', 'sect-guiwang-join.png') },
  { src: 'sect-guiwang-spells.png', dest: join(SECT_DIR, 'guiwang', 'sect-guiwang-spells.png') },
  { src: 'sect-guiwang-donate.png', dest: join(SECT_DIR, 'guiwang', 'sect-guiwang-donate.png') },
  { src: 'sect-guiwang-tasks.png', dest: join(SECT_DIR, 'guiwang', 'sect-guiwang-tasks.png') },
  { src: 'sect-qingyun-join.png', dest: join(SECT_DIR, 'qingyun', 'sect-qingyun-join.png') },
  { src: 'sect-qingyun-spells.png', dest: join(SECT_DIR, 'qingyun', 'sect-qingyun-spells.png') },
  { src: 'sect-qingyun-donate.png', dest: join(SECT_DIR, 'qingyun', 'sect-qingyun-donate.png') },
  { src: 'sect-qingyun-tasks.png', dest: join(SECT_DIR, 'qingyun', 'sect-qingyun-tasks.png') },
  { src: 'sect-chanxin-join.png', dest: join(SECT_DIR, 'chanxin', 'sect-chanxin-join.png') },
  { src: 'sect-chanxin-spells.png', dest: join(SECT_DIR, 'chanxin', 'sect-chanxin-spells.png') },
  { src: 'sect-chanxin-donate.png', dest: join(SECT_DIR, 'chanxin', 'sect-chanxin-donate.png') },
  { src: 'sect-chanxin-tasks.png', dest: join(SECT_DIR, 'chanxin', 'sect-chanxin-tasks.png') },
]

async function exists(p) {
  try {
    await access(p)
    return true
  } catch {
    return false
  }
}

async function resolveSource(name) {
  for (const dir of SOURCE_DIRS) {
    const p = join(dir, name)
    if (await exists(p)) return p
  }
  return null
}

async function main() {
  await mkdir(BG_DIR, { recursive: true })
  for (const sub of ['select', 'guiwang', 'qingyun', 'chanxin']) {
    await mkdir(join(SECT_DIR, sub), { recursive: true })
  }

  let copied = 0
  const missing = []

  for (const { src, dest } of FILES) {
    const from = await resolveSource(src)
    if (!from) {
      missing.push(src)
      console.warn(`跳过（未找到）: ${src}`)
      continue
    }
    await copyFile(from, dest)
    console.log('copied', dest)
    copied++
  }

  console.log(`\n完成 ${copied}/${FILES.length}`)
  if (missing.length) {
    console.log('\n缺少文件（需 GenerateImage 生成到 assets 目录）:')
    missing.forEach((f) => console.log('  -', f))
    console.log('\n源目录尝试:', SOURCE_DIRS.join('\n            '))
    process.exit(copied ? 0 : 1)
  }
  console.log('建议执行: npm run assets:optimize')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
