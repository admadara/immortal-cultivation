/**
 * 修仙界大地图 AI 原画 → public
 *
 * 1. Cursor GenerateImage → world-map.png（提示词见 world-ai-manifest.mjs）
 * 2. node scripts/gen-world-ai-assets.mjs
 * 3. npm run assets:optimize
 *
 * 源目录（按顺序）：
 *   - CURSOR_ASSETS_DIR
 *   - %USERPROFILE%\.cursor\projects\d-test-xiuxianliandan\assets
 *   - 项目根 assets/
 */
import { mkdir, copyFile, access } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { WORLD_MAP_FILES, WORLD_MAP_PROMPT } from './world-ai-manifest.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const BG_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'backgrounds')

const SOURCE_DIRS = [
  process.env.CURSOR_ASSETS_DIR,
  join(homedir(), '.cursor', 'projects', 'd-test-xiuxianliandan', 'assets'),
  join(ROOT, 'assets'),
].filter(Boolean)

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
  if (process.argv.includes('--prompts')) {
    console.log(WORLD_MAP_PROMPT)
    console.log('\n文件: world-map.png → client/public/assets/ui/backgrounds/world-map.png')
    return
  }

  await mkdir(BG_DIR, { recursive: true })

  let copied = 0
  const missing = []

  for (const { src, dest: rel } of WORLD_MAP_FILES) {
    const dest = join(ROOT, rel)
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

  console.log(`\n完成 ${copied}/${WORLD_MAP_FILES.length}`)
  if (missing.length) {
    console.log('\n缺少文件（GenerateImage 生成 world-map.png 后放入 assets 目录）:')
    missing.forEach((f) => console.log('  -', f))
    console.log('\n提示词: node scripts/gen-world-ai-assets.mjs --prompts')
    console.log('源目录:', SOURCE_DIRS.join('\n         '))
    process.exit(copied ? 0 : 1)
  }
  console.log('建议执行: npm run assets:optimize')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
