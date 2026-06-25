/**
 * 生成各境界 × 六部位 × 品级 装备模板，写入 config/equipment.json
 * node scripts/gen-equipment-templates.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const CONFIG_PATH = join(__dirname, '..', 'config', 'equipment.json')

const REALM_ORDER = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫']
const RARITY_ORDER = ['平凡', '珍品', '稀有', '传说', '仙珍']
const RARITY_CODE = { 平凡: 'ping', 珍品: 'zhen', 稀有: 'xi', 传说: 'chuan', 仙珍: 'xian' }
const RARITY_STAT = { 平凡: 0, 珍品: 2, 稀有: 5, 传说: 9, 仙珍: 15 }

const SLOTS = [
  { id: 'weapon', name: '武器', stats: ['力量', '敏捷'] },
  { id: 'belt', name: '腰带', stats: ['耐力', '力量'] },
  { id: 'clothes', name: '衣服', stats: ['耐力', '精神'] },
  { id: 'pendant', name: '玉佩', stats: ['精神', '灵力'] },
  { id: 'shoes', name: '鞋子', stats: ['敏捷', '耐力'] },
  { id: 'treasure', name: '法宝', stats: ['灵力', '精神'] },
]

const NAME_PART = {
  weapon: ['剑', '刀', '枪', '杖'],
  belt: ['束带', '腰环', '缠腰', '革带'],
  clothes: ['袍', '甲', '衫', '衣'],
  pendant: ['玉佩', '灵佩', '环佩', '坠'],
  shoes: ['履', '靴', '步云鞋', '轻履'],
  treasure: ['珠', '镜', '铃', '印'],
}

const RARITY_PREFIX = { 平凡: '', 珍品: '灵', 稀有: '玄', 传说: '天', 仙珍: '仙' }

function raritiesForRealm(realmId) {
  if (realmId <= 0) return ['平凡', '珍品']
  if (realmId <= 2) return ['平凡', '珍品', '稀有']
  if (realmId <= 5) return ['珍品', '稀有', '传说']
  return ['稀有', '传说', '仙珍']
}

function buildStatBonus(realmId, rarity, stats) {
  const base = 2 + realmId * 2 + RARITY_STAT[rarity]
  const bonus = {}
  bonus[stats[0]] = base + 1
  bonus[stats[1]] = base
  return bonus
}

function buildName(realmName, slotId, rarity) {
  const part = NAME_PART[slotId][realmName.length % NAME_PART[slotId].length]
  const pre = RARITY_PREFIX[rarity]
  return `${pre}${realmName}${part}`
}

function legacyTemplates() {
  return [
    {
      id: 'eq_iron_sword',
      name: '铁脊剑',
      slot: 'weapon',
      rarity: '平凡',
      minRealm: '练气',
      minRealmId: 0,
      statBonus: { 力量: 4, 敏捷: 1 },
      spellLevels: { spell_body_strike: 1 },
      legacy: true,
    },
    {
      id: 'eq_jade_robe',
      name: '青玉法袍',
      slot: 'clothes',
      rarity: '珍品',
      minRealm: '练气',
      minRealmId: 0,
      statBonus: { 灵力: 5, 精神: 3, 耐力: 2 },
      spellLevels: { spell_mana_bolt: 1 },
      legacy: true,
    },
    {
      id: 'eq_wind_boots',
      name: '追风履',
      slot: 'shoes',
      rarity: '平凡',
      minRealm: '练气',
      minRealmId: 0,
      statBonus: { 敏捷: 5, 耐力: 2 },
      spellLevels: { spell_wind_step: 1 },
      legacy: true,
    },
    {
      id: 'eq_thunder_pendant',
      name: '雷纹玉佩',
      slot: 'pendant',
      rarity: '珍品',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 精神: 4, 灵力: 2 },
      spellLevels: { spell_soul_lance: 1 },
      legacy: true,
      aliases: ['eq_thunder_crown'],
    },
    {
      id: 'eq_guard_belt',
      name: '铁卫腰带',
      slot: 'belt',
      rarity: '珍品',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 耐力: 6, 力量: 2 },
      spellLevels: { spell_iron_guard: 1, spell_body_strike: 1 },
      legacy: true,
      aliases: ['eq_guard_bracelet'],
    },
    {
      id: 'eq_spirit_orb',
      name: '蕴灵珠',
      slot: 'treasure',
      rarity: '稀有',
      minRealm: '金丹',
      minRealmId: 2,
      statBonus: { 灵力: 8, 精神: 5 },
      spellLevels: { spell_mana_bolt: 2, spell_soul_lance: 1 },
      legacy: true,
    },
    {
      id: 'eq_wolf_fang_blade',
      name: '狼牙短刃',
      slot: 'weapon',
      rarity: '平凡',
      minRealm: '练气',
      minRealmId: 0,
      statBonus: { 力量: 5, 敏捷: 3 },
      spellLevels: { spell_body_strike: 2 },
      legacy: true,
    },
    {
      id: 'eq_spirit_vine_staff',
      name: '青藤灵杖',
      slot: 'weapon',
      rarity: '珍品',
      minRealm: '练气',
      minRealmId: 0,
      statBonus: { 灵力: 6, 精神: 2 },
      spellLevels: { spell_mana_bolt: 2 },
      legacy: true,
    },
    {
      id: 'eq_moss_toad_amulet',
      name: '苔蟾灵佩',
      slot: 'pendant',
      rarity: '平凡',
      minRealm: '练气',
      minRealmId: 0,
      statBonus: { 精神: 3, 灵力: 2, 耐力: 2 },
      spellLevels: { spell_mana_bolt: 1 },
      legacy: true,
    },
    {
      id: 'eq_plague_mask',
      name: '疫瘴面罩',
      slot: 'pendant',
      rarity: '珍品',
      minRealm: '练气',
      minRealmId: 0,
      statBonus: { 灵力: 4, 精神: 4, 耐力: 2 },
      spellLevels: { spell_soul_lance: 1 },
      legacy: true,
    },
    {
      id: 'eq_iron_boar_belt',
      name: '刚鬃束腰',
      slot: 'belt',
      rarity: '平凡',
      minRealm: '练气',
      minRealmId: 0,
      statBonus: { 耐力: 5, 力量: 4 },
      spellLevels: { spell_body_strike: 1 },
      legacy: true,
    },
    {
      id: 'eq_salamander_mail',
      name: '火蜥鳞甲',
      slot: 'clothes',
      rarity: '珍品',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 耐力: 6, 灵力: 4 },
      spellLevels: { spell_mana_bolt: 1, spell_iron_guard: 1 },
      legacy: true,
    },
    {
      id: 'eq_golem_heart_belt',
      name: '石兽之心腰带',
      slot: 'belt',
      rarity: '珍品',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 耐力: 8, 力量: 3 },
      spellLevels: { spell_iron_guard: 2 },
      legacy: true,
    },
    {
      id: 'eq_blood_mantis_gauntlet',
      name: '血镰护手',
      slot: 'weapon',
      rarity: '珍品',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 敏捷: 7, 力量: 4 },
      spellLevels: { spell_wind_step: 1, spell_body_strike: 1 },
      legacy: true,
    },
    {
      id: 'eq_frost_yak_boots',
      name: '寒牦踏雪履',
      slot: 'shoes',
      rarity: '珍品',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 耐力: 6, 敏捷: 4 },
      spellLevels: { spell_soul_lance: 1 },
      legacy: true,
    },
    {
      id: 'eq_thunder_hawk_feather',
      name: '雷鹏羽饰',
      slot: 'pendant',
      rarity: '稀有',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 灵力: 7, 敏捷: 5 },
      spellLevels: { spell_mana_bolt: 2, spell_soul_lance: 1 },
      legacy: true,
    },
    {
      id: 'eq_ember_tiger_cloak',
      name: '炎纹虎皮氅',
      slot: 'clothes',
      rarity: '稀有',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 力量: 6, 耐力: 5, 灵力: 3 },
      spellLevels: { spell_mana_bolt: 2, spell_body_strike: 1 },
      legacy: true,
    },
    {
      id: 'eq_bone_specter_ring',
      name: '白骨指环',
      slot: 'pendant',
      rarity: '珍品',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 精神: 6, 灵力: 3 },
      spellLevels: { spell_soul_lance: 2 },
      legacy: true,
    },
    {
      id: 'eq_coral_serpent_blade',
      name: '珊瑚蛇牙刃',
      slot: 'weapon',
      rarity: '稀有',
      minRealm: '金丹',
      minRealmId: 2,
      statBonus: { 敏捷: 9, 灵力: 6 },
      spellLevels: { spell_soul_lance: 2, spell_wind_step: 1 },
      legacy: true,
    },
    {
      id: 'eq_serpent_scale_armor',
      name: '金鳞软甲',
      slot: 'clothes',
      rarity: '稀有',
      minRealm: '金丹',
      minRealmId: 2,
      statBonus: { 耐力: 8, 敏捷: 6 },
      spellLevels: { spell_wind_step: 2, spell_iron_guard: 1 },
      legacy: true,
    },
    {
      id: 'eq_void_essence_orb',
      name: '虚影凝珠',
      slot: 'treasure',
      rarity: '稀有',
      minRealm: '金丹',
      minRealmId: 2,
      statBonus: { 灵力: 10, 精神: 8 },
      spellLevels: { spell_soul_lance: 3 },
      legacy: true,
    },
    {
      id: 'eq_mad_alchemist_cauldron',
      name: '残破丹炉印',
      slot: 'treasure',
      rarity: '稀有',
      minRealm: '金丹',
      minRealmId: 2,
      statBonus: { 灵力: 9, 精神: 7, 耐力: 4 },
      spellLevels: { spell_mana_bolt: 2, spell_soul_lance: 1 },
      legacy: true,
    },
    {
      id: 'eq_lava_golem_bracer',
      name: '熔岩臂铠',
      slot: 'belt',
      rarity: '稀有',
      minRealm: '金丹',
      minRealmId: 2,
      statBonus: { 耐力: 10, 力量: 6 },
      spellLevels: { spell_iron_guard: 2, spell_body_strike: 1 },
      legacy: true,
    },
    {
      id: 'eq_drake_scale_mail',
      name: '龙鳞战衣',
      slot: 'clothes',
      rarity: '传说',
      minRealm: '元婴',
      minRealmId: 3,
      statBonus: { 耐力: 12, 力量: 8, 灵力: 6 },
      spellLevels: { spell_soul_lance: 2, spell_iron_guard: 2 },
      legacy: true,
    },
    {
      id: 'eq_void_crow_mask',
      name: '虚空鸦面',
      slot: 'pendant',
      rarity: '传说',
      minRealm: '元婴',
      minRealmId: 3,
      statBonus: { 精神: 12, 灵力: 10, 敏捷: 5 },
      spellLevels: { spell_soul_lance: 3, spell_mana_bolt: 2 },
      legacy: true,
    },
    {
      id: 'eq_chaos_lotus_seed',
      name: '混沌莲种',
      slot: 'treasure',
      rarity: '仙珍',
      minRealm: '炼虚',
      minRealmId: 5,
      statBonus: { 灵力: 18, 精神: 14, 力量: 6 },
      spellLevels: { spell_soul_lance: 3, spell_mana_bolt: 3 },
      legacy: true,
    },
    {
      id: 'eq_guiwang_blood_blade',
      name: '血煞魔刃',
      slot: 'weapon',
      rarity: '稀有',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 力量: 10, 耐力: 4 },
      spellLevels: { spell_body_strike: 2, spell_combat_war_cry: 1 },
      legacy: true,
    },
    {
      id: 'eq_qingyun_storm_rod',
      name: '惊雷杖',
      slot: 'weapon',
      rarity: '稀有',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 灵力: 11, 精神: 5 },
      spellLevels: { spell_mana_bolt: 3, spell_soul_lance: 1 },
      legacy: true,
    },
    {
      id: 'eq_chanxin_mercy_beads',
      name: '慈悲念珠',
      slot: 'treasure',
      rarity: '稀有',
      minRealm: '筑基',
      minRealmId: 1,
      statBonus: { 精神: 10, 耐力: 6 },
      spellLevels: { spell_chanxin_mercy: 1, spell_chanxin_dharma_shield: 1 },
      legacy: true,
    },
  ]
}

function generateTemplates() {
  const out = [...legacyTemplates()]
  const seen = new Set(out.map((t) => t.id))

  for (let realmId = 0; realmId < REALM_ORDER.length; realmId++) {
    const realmName = REALM_ORDER[realmId]
    for (const slot of SLOTS) {
      for (const rarity of raritiesForRealm(realmId)) {
        const code = RARITY_CODE[rarity]
        const id = `eq_${realmId}_${slot.id}_${code}`
        if (seen.has(id)) continue
        seen.add(id)
        const tpl = {
          id,
          name: buildName(realmName, slot.id, rarity),
          slot: slot.id,
          rarity,
          minRealm: realmName,
          minRealmId: realmId,
          statBonus: buildStatBonus(realmId, rarity, slot.stats),
        }
        if (rarity === '稀有' && realmId >= 1) {
          if (slot.id === 'weapon') tpl.spellLevels = { spell_body_strike: 1 }
          if (slot.id === 'treasure') tpl.spellLevels = { spell_mana_bolt: 1 }
          if (slot.id === 'clothes' && realmId >= 2) tpl.spellLevels = { spell_iron_guard: 1 }
        }
        if (rarity === '传说' && realmId >= 3) {
          if (slot.id === 'weapon') tpl.spellLevels = { spell_body_strike: 2 }
          if (slot.id === 'treasure') tpl.spellLevels = { spell_mana_bolt: 2, spell_soul_lance: 1 }
          if (slot.id === 'pendant') tpl.spellLevels = { spell_soul_lance: 1 }
        }
        if (rarity === '仙珍' && realmId >= 5) {
          if (slot.id === 'weapon') tpl.spellLevels = { spell_body_strike: 2, spell_soul_lance: 1 }
          if (slot.id === 'treasure') tpl.spellLevels = { spell_mana_bolt: 3 }
        }
        out.push(tpl)
      }
    }
  }
  return out
}

function buildDropPools(templates) {
  const byRealmId = {}
  for (const t of templates) {
    if (t.legacy) continue
    const rid = t.minRealmId ?? 0
    if (!byRealmId[rid]) byRealmId[rid] = []
    byRealmId[rid].push(t.id)
  }
  return { realmOrder: REALM_ORDER, byRealmId }
}

async function main() {
  const prev = JSON.parse(await readFile(CONFIG_PATH, 'utf8'))
  const templates = generateTemplates()
  const next = {
    slots: [
      { id: 'weapon', name: '武器' },
      { id: 'belt', name: '腰带' },
      { id: 'clothes', name: '衣服' },
      { id: 'pendant', name: '玉佩' },
      { id: 'shoes', name: '鞋子' },
      { id: 'treasure', name: '法宝' },
    ],
    spellLevelScale: prev.spellLevelScale ?? {
      powerPerLevel: 0.1,
      mpPerLevel: 0.06,
      hitPerLevel: 0.012,
      maxSpellLevel: 10,
    },
    templates,
    dropPools: buildDropPools(templates),
    dropDefaults: {
      secretRealmEncounterWeight: 0.035,
      secretRealmMaxRarityByRealm: {
        练气: '珍品',
        筑基: '稀有',
        金丹: '传说',
        元婴: '传说',
        化神: '仙珍',
        炼虚: '仙珍',
        合体: '仙珍',
        大乘: '仙珍',
        渡劫: '仙珍',
      },
      marketStallEquipmentWeight: 0.06,
      sectTaskChance: 0.14,
      sectTaskMaxRarity: '稀有',
    },
    legacySlotMap: {
      armor: 'clothes',
      helm: 'pendant',
      boots: 'shoes',
      accessory: 'pendant',
    },
    templateAliases: {
      eq_thunder_crown: 'eq_thunder_pendant',
      eq_guard_bracelet: 'eq_guard_belt',
    },
    shop: prev.shop ?? [],
    acquireNote:
      '秘境奇遇、神秘地摊、宗门任务与捐献有概率获得；品级与境界需求见装备详情；洞府装备阁仅穿戴',
  }
  await writeFile(CONFIG_PATH, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  console.log(`wrote ${templates.length} equipment templates`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
