/**
 * 生成场景 BGM（WAV 循环占位，可后续替换为真实曲目）
 * node scripts/gen-bgm.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = join(__dirname, '..', 'client', 'public', 'assets', 'audio', 'bgm')

const SAMPLE_RATE = 22050
const DURATION_SEC = 14

/** @type {{ file: string, baseHz: number, mood: 'calm'|'busy'|'mystic'|'tense'|'warm' }}[]} */
const TRACKS = [
  { file: 'shop.wav', baseHz: 196, mood: 'warm' },
  { file: 'home.wav', baseHz: 165, mood: 'calm' },
  { file: 'alchemy.wav', baseHz: 174, mood: 'mystic' },
  { file: 'cultivation.wav', baseHz: 146, mood: 'calm' },
  { file: 'market.wav', baseHz: 220, mood: 'busy' },
  { file: 'realm.wav', baseHz: 130, mood: 'mystic' },
  { file: 'sect.wav', baseHz: 185, mood: 'warm' },
  { file: 'combat.wav', baseHz: 98, mood: 'tense' },
  { file: 'splash.wav', baseHz: 140, mood: 'mystic' },
  { file: 'login.wav', baseHz: 175, mood: 'calm' },
  { file: 'tower.wav', baseHz: 110, mood: 'mystic' },
  { file: 'tower_f1.wav', baseHz: 110, mood: 'calm' },
  { file: 'tower_f2.wav', baseHz: 125, mood: 'tense' },
  { file: 'tower_f3.wav', baseHz: 98, mood: 'mystic' },
  { file: 'tower_f4.wav', baseHz: 88, mood: 'mystic' },
  { file: 'tower_f5.wav', baseHz: 105, mood: 'tense' },
]

function synthTrack({ baseHz, mood }) {
  const n = Math.floor(SAMPLE_RATE * DURATION_SEC)
  const data = new Int16Array(n)
  const lfoSpd = mood === 'tense' ? 0.22 : mood === 'busy' ? 0.14 : 0.06
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE
    const lfo = 0.65 + 0.35 * Math.sin(2 * Math.PI * lfoSpd * t)
    let s = 0
    s += Math.sin(2 * Math.PI * baseHz * t) * 0.12
    s += Math.sin(2 * Math.PI * baseHz * 1.498 * t + 0.4) * 0.07
    s += Math.sin(2 * Math.PI * baseHz * 0.5 * t) * 0.09
    if (mood === 'mystic') {
      s += Math.sin(2 * Math.PI * (baseHz * 2.01) * t) * 0.04
    }
    if (mood === 'tense') {
      s += Math.sin(2 * Math.PI * (baseHz * 2.5) * t + t * 3) * 0.05
    }
    if (mood === 'busy') {
      s += Math.sin(2 * Math.PI * 440 * t) * 0.02 * (0.5 + 0.5 * Math.sin(t * 8))
    }
    const fade = Math.min(1, i / (SAMPLE_RATE * 0.8), (n - i) / (SAMPLE_RATE * 1.2))
    data[i] = Math.max(-32768, Math.min(32767, Math.floor(s * 9000 * lfo * fade)))
  }
  return data
}

function wavBuffer(pcm) {
  const dataSize = pcm.length * 2
  const buf = Buffer.alloc(44 + dataSize)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + dataSize, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(SAMPLE_RATE, 24)
  buf.writeUInt32LE(SAMPLE_RATE * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(dataSize, 40)
  for (let i = 0; i < pcm.length; i++) {
    buf.writeInt16LE(pcm[i], 44 + i * 2)
  }
  return buf
}

await mkdir(OUT, { recursive: true })
for (const tr of TRACKS) {
  const pcm = synthTrack(tr)
  const outPath = join(OUT, tr.file)
  await writeFile(outPath, wavBuffer(pcm))
  console.log('wrote', outPath)
}
console.log('BGM assets ready under client/public/assets/audio/bgm/')
