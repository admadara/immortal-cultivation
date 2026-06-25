import { copyFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'client', 'public', 'assets', 'ui', 'alchemy')

const sources = [
  join(homedir(), '.cursor', 'projects', 'd-test-xiuxianliandan', 'assets', 'alchemy-furnace-transparent.png'),
  join(ROOT, 'assets', 'alchemy-furnace-transparent.png'),
  join(homedir(), '.cursor', 'projects', 'd-test-xiuxianliandan', 'assets', 'alchemy-furnace.png'),
  join(ROOT, 'assets', 'alchemy-furnace.png'),
]

async function main() {
  await mkdir(OUT, { recursive: true })
  const src = sources.find((p) => existsSync(p))
  if (!src) {
    console.error('未找到丹炉 PNG，请 GenerateImage 生成 alchemy-furnace-transparent.png')
    process.exit(1)
  }
  await copyFile(src, join(OUT, 'alchemy-furnace.png'))
  console.log('copied', src, '->', join(OUT, 'alchemy-furnace.png'))
}

main()
