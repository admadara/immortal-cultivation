/**
 * 将 Cursor 项目 assets/cursor-xiuxian.png 缩放到 public 供全局光标使用
 * node scripts/copy-cursor-asset.mjs
 */
import { mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const SRC = join(
  ROOT,
  '..',
  '..',
  '..',
  '.cursor',
  'projects',
  'd-test-xiuxianliandan',
  'assets',
  'cursor-xiuxian.png'
)
const OUT_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'cursor')
const OUT = join(OUT_DIR, 'cursor-xiuxian.png')
const FALLBACK = OUT

function stripLightBackground(data, width, height, threshold = 248) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const a = data[i + 3]
      if (a === 0) continue
      const lum = (r + g + b) / 3
      if (r >= threshold && g >= threshold && b >= threshold) {
        data[i + 3] = 0
        continue
      }
      if (lum >= threshold - 8 && Math.abs(r - g) < 12 && Math.abs(g - b) < 12) {
        data[i + 3] = 0
      }
    }
  }
}

async function writeTransparentCursor(inputPath) {
  const resized = await sharp(inputPath)
    .resize(32, 32, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  stripLightBackground(resized.data, resized.info.width, resized.info.height)
  await sharp(resized.data, {
    raw: {
      width: resized.info.width,
      height: resized.info.height,
      channels: 4,
    },
  })
    .png({ compressionLevel: 9, force: true })
    .toFile(OUT)
}

await mkdir(OUT_DIR, { recursive: true })
try {
  await writeTransparentCursor(SRC)
} catch {
  await writeTransparentCursor(FALLBACK)
}
console.log('Wrote', OUT, '(transparent background)')
