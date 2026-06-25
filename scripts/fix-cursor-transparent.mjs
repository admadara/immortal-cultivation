/**
 * 将光标 PNG 的白色/浅色底转为透明，输出 32×32
 * node scripts/fix-cursor-transparent.mjs
 */
import { mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const IN = join(ROOT, 'client', 'public', 'assets', 'ui', 'cursor', 'cursor-xiuxian.png')
const OUT_DIR = join(ROOT, 'client', 'public', 'assets', 'ui', 'cursor')
const OUT = join(OUT_DIR, 'cursor-xiuxian.png')

/** 与背景色接近的像素设为透明（含纯白、灰白） */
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

await mkdir(OUT_DIR, { recursive: true })

const meta = await sharp(IN).metadata()
const resized = await sharp(IN)
  .resize(32, 32, {
    fit: 'contain',
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })

const { data, info } = resized
stripLightBackground(data, info.width, info.height)

await sharp(data, {
  raw: { width: info.width, height: info.height, channels: 4 },
})
  .png({ compressionLevel: 9, force: true })
  .toFile(OUT)

console.log(`Wrote transparent cursor ${OUT} (${info.width}×${info.height}, was ${meta.width}×${meta.height})`)
