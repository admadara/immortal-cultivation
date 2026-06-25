/**
 * 为各秘境奇遇表追加 eq_drop（按秘境 minPlayerRealm 掉装备）
 * node scripts/patch-secret-realm-equipment.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PATH = join(__dirname, '..', 'config', 'secret-realm.json')

const EQ_WEIGHT = 0.035
const OLD_EQ_IDS = new Set([
  'eq_thunder_crown',
  'eq_guard_bracelet',
  'eq_spirit_orb',
])

async function main() {
  const cfg = JSON.parse(await readFile(PATH, 'utf8'))
  for (const realm of cfg.realms ?? []) {
    const table = realm.encounters?.table
    if (!table) continue
    realm.encounters.table = table.filter(
      (e) => !(e.type === 'rare_drop' && OLD_EQ_IDS.has(e.itemTemplateId))
    )
    const hasEq = realm.encounters.table.some((e) => e.type === 'eq_drop')
    if (!hasEq) {
      realm.encounters.table.push({
        type: 'eq_drop',
        weight: EQ_WEIGHT,
        realmMin: realm.minPlayerRealm ?? '练气',
      })
    }
    const none = realm.encounters.table.find((e) => e.type === 'none')
    if (none) {
      const sumOther = realm.encounters.table
        .filter((e) => e.type !== 'none')
        .reduce((s, e) => s + (e.weight ?? 0), 0)
      none.weight = Math.max(0.2, 1 - sumOther)
    }
  }
  await writeFile(PATH, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8')
  console.log('patched secret-realm.json equipment drops')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
