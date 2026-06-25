/**
 * 玩家 Q 版 AI 头像 → public/portraits
 *
 * 1. 用 Cursor GenerateImage 按 scripts/portrait-ai-manifest.mjs 生成 PNG
 *    保存到 assets/（或设置 CURSOR_ASSETS_DIR）
 * 2. node scripts/gen-portrait-ai-assets.mjs
 * 3. npm run assets:optimize
 *
 * 查看提示词：node scripts/gen-portrait-ai-assets.mjs --prompts
 */
import { mkdir, copyFile, access } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { PLAYER_PORTRAIT_AI } from './portrait-ai-manifest.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const OUT = join(ROOT, 'client', 'public', 'assets', 'portraits')

const SOURCE_DIRS = [
  process.env.CURSOR_ASSETS_DIR,
  join(homedir(), '.cursor', 'projects', 'd-test-xiuxianliandan', 'assets'),
  join(ROOT, 'assets'),
].filter(Boolean)

const SHOW_PROMPTS = process.argv.includes('--prompts')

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

async function loadSharp() {
  try {
    return (await import('sharp')).default
  } catch {
    return null
  }
}

/** 裁成正方形并缩放到 256，便于圆形头像组件 */
async function processPortrait(sharp, from, dest) {
  await sharp(from)
    .resize(256, 256, { fit: 'cover', position: 'centre' })
    .png({ compressionLevel: 9 })
    .toFile(dest)
}

async function main() {
  if (SHOW_PROMPTS) {
    console.log('玩家 Q 版头像 — GenerateImage 提示词\n')
    for (const { key, file, prompt } of PLAYER_PORTRAIT_AI) {
      console.log(`--- [${key}] → ${file} ---`)
      console.log(prompt)
      console.log('')
    }
    console.log('源目录（按顺序）:', SOURCE_DIRS.join('\n  '))
    return
  }

  await mkdir(OUT, { recursive: true })
  const sharp = await loadSharp()
  let copied = 0
  const missing = []

  for (const { key, file } of PLAYER_PORTRAIT_AI) {
    const from = await resolveSource(file)
    const dest = join(OUT, file)
    if (!from) {
      missing.push({ key, file })
      console.warn(`跳过（未找到）: ${file} [${key}]`)
      continue
    }
    if (sharp) {
      await processPortrait(sharp, from, dest)
      console.log(`processed [${key}] → ${dest}`)
    } else {
      await copyFile(from, dest)
      console.log(`copied [${key}] → ${dest}`)
    }
    copied++
  }

  console.log(`\n完成 ${copied}/${PLAYER_PORTRAIT_AI.length}`)
  if (missing.length) {
    console.log('\n缺少 AI 原画（请 GenerateImage 生成到 assets/）:')
    missing.forEach(({ key, file }) => console.log(`  [${key}] ${file}`))
    console.log('\n提示词: node scripts/gen-portrait-ai-assets.mjs --prompts')
    console.log('源目录:', SOURCE_DIRS.join('\n          '))
    process.exit(copied ? 0 : 1)
  }
  console.log('建议执行: npm run assets:optimize')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
