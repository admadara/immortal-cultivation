/**
 * 锁妖塔格子贴图 → public
 * GenerateImage 生成 tower-tile-*.png 到 Cursor assets/ 后执行：
 *   node scripts/gen-tower-tile-assets.mjs
 */
import { copyFile, mkdir, access } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const DEST = join(ROOT, 'client', 'public', 'assets', 'ui', 'tower')
const SOURCES = [
  process.env.CURSOR_ASSETS_DIR,
  join(homedir(), '.cursor', 'projects', 'd-test-xiuxianliandan', 'assets'),
  join(ROOT, 'assets'),
].filter(Boolean)

const FILES = [
  'tower-tile-wall.png',
  'tower-tile-chest.png',
  'tower-tile-floor.png',
  'tower-tile-door-closed.png',
  'tower-tile-door-open.png',
  'tower-tile-switch.png',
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
  await mkdir(DEST, { recursive: true })
  for (const name of FILES) {
    let from = null
    for (const dir of SOURCES) {
      const p = join(dir, name)
      if (await exists(p)) {
        from = p
        break
      }
    }
    if (!from) {
      console.warn('skip', name)
      continue
    }
    await copyFile(from, join(DEST, name))
    console.log('copied', name)
  }
}

main()
