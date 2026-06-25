import { resolveItemIconKind } from './itemIcon.js'
import { publicAssetUrl } from './publicAsset.js'

/** kind → public 路径文件名（ASCII，避免编码问题） */
/** 术法 school → 战斗图标 */
export const SPELL_SCHOOL_ICON = {
  body: publicAssetUrl('/assets/ui/combat/proj-body-slash.png'),
  arcane: publicAssetUrl('/assets/ui/combat/proj-arcane-bolt.png'),
  support: publicAssetUrl('/assets/ui/combat/proj-shield.png'),
  wind: publicAssetUrl('/assets/ui/combat/proj-wind.png'),
}

export function resolveSpellIcon(spell) {
  if (!spell) return SPELL_SCHOOL_ICON.body
  return SPELL_SCHOOL_ICON[spell.school] ?? publicAssetUrl('/assets/ui/combat/proj-default.png')
}

export const KIND_ICON_FILE = {
  'herb-金': 'herb-metal.png',
  'herb-木': 'herb-wood.png',
  'herb-水': 'herb-water.png',
  'herb-火': 'herb-fire.png',
  'herb-土': 'herb-earth.png',
  'herb-阴': 'herb-yin.png',
  'herb-阳': 'herb-yang.png',
  herb: 'herb.png',
  cauldron: 'cauldron.png',
  fire: 'fire.png',
  pill: 'pill.png',
  'pill-waste': 'pill-waste.png',
  unknown: 'unknown.png',
}

/** 具名道具：templateId → 独立立绘（覆盖 kind 图） */
export const TEMPLATE_ICON_FILE = {
  // —— 凡草 / 珍品 ——
  herb_001: 'herb-golden-needle.png',
  herb_002: 'herb-green-vine.png',
  herb_003: 'herb-cold-shroom.png',
  herb_004: 'herb-flame-flower.png',
  herb_005: 'herb-earth-ginseng.png',
  herb_006: 'herb-iron-fern.png',
  herb_007: 'herb-mist-mushroom.png',
  herb_008: 'herb-wind-flower.png',
  herb_010: 'herb-yinyang.png',
  herb_011: 'herb-ghost-moss.png',
  herb_012: 'herb-crimson.png',
  herb_013: 'herb-thunder-bamboo.png',
  // —— 稀有 / 传说 / 仙珍 ——
  herb_020: 'herb-lingzhi.png',
  herb_021: 'herb-dragon-fruit.png',
  herb_022: 'herb-ice-lotus.png',
  herb_023: 'herb-sand-thorn.png',
  herb_024: 'herb-nine-leaf.png',
  herb_030: 'herb-chaos-seed.png',
  // —— 药鼎 ——
  cald_001: 'cauldron.png',
  cald_010: 'cald-bronze.png',
  cald_011: 'cald-jade.png',
  cald_020: 'cald-purple-flame.png',
  cald_030: 'cald-star.png',
  // —— 丹火 ——
  fire_001: 'fire.png',
  fire_010: 'fire-spirit.png',
  fire_011: 'fire-lotus.png',
  fire_020: 'fire-earth-demon.png',
  fire_030: 'fire-void.png',
}

/** 顶部导航 */
export const NAV_ITEMS = [
  { path: '/shop', label: '百宝阁', icon: 'nav-shop.png' },
  { path: '/home', label: '洞府', icon: 'nav-inventory.png' },
  { path: '/market', label: '交易会', icon: 'nav-exchange.png' },
  { path: '/secret-realm', label: '秘境', icon: 'nav-realm.png' },
  { path: '/sect', label: '宗门', icon: 'nav-shop.png' },
]

/** 秘境横幅：realmId → 文件名 */
export const REALM_BANNER_FILE = {
  realm_forest: 'realm-forest.png',
  realm_marsh: 'realm-marsh.png',
  realm_mine: 'realm-mine.png',
  realm_volcano: 'realm-volcano.png',
  realm_ice: 'realm-ice.png',
  realm_desert: 'realm-desert.png',
  realm_abyss: 'realm-abyss.png',
  realm_ruins: 'realm-ruins.png',
  realm_thunder: 'realm-thunder.png',
  realm_void: 'realm-void.png',
  realm_chaos: 'realm-chaos.png',
}

const KINDS_BASE = publicAssetUrl('/assets/icons/kinds')
const TEMPLATES_BASE = publicAssetUrl('/assets/icons/templates')
const NAV_BASE = publicAssetUrl('/assets/ui/nav')
const REALM_BASE = publicAssetUrl('/assets/realms')
const PAGE_BG_BASE = publicAssetUrl('/assets/ui/backgrounds')

/** 全页氛围背景（route 名或页面 key） */
export const PAGE_BACKGROUND_FILE = {
  shop: 'shop-pavilion.png',
  home: 'home-yard.png',
  market: 'market-fair.png',
  secretRealm: 'realm-world-map.png',
  sect: 'sect-hall.png',
  sectSelect: 'sect-select-bg.png',
  sectGuiwang: 'sect-guiwang-hall.png',
  sectQingyun: 'sect-qingyun-hall.png',
  sectChanxin: 'sect-chanxin-hall.png',
}

const SECT_BG_BY_ID = {
  sect_guiwang: 'sectGuiwang',
  sect_qingyun: 'sectQingyun',
  sect_chanxin: 'sectChanxin',
}

/** 未入门选派背景；已入门按 sectId */
export function resolveSectBackground(sectId) {
  if (!sectId) {
    return resolvePageBackground('sectSelect') ?? resolvePageBackground('sect')
  }
  const key = SECT_BG_BY_ID[sectId]
  if (key) return resolvePageBackground(key) ?? resolvePageBackground('sect')
  return resolvePageBackground('sect')
}

export function sectSceneBgPosition(sectDef) {
  return sectDef?.backgroundPosition ?? 'center 42%'
}

const SECT_ASSET_PREFIX = {
  sect_guiwang: 'guiwang',
  sect_qingyun: 'qingyun',
  sect_chanxin: 'chanxin',
}

const SECT_ZONE_BASE = publicAssetUrl('/assets/ui/sect')
const SECT_FACILITY_IDS = new Set(['join', 'spells', 'donate', 'tasks'])

/**
 * 宗门设施弹窗头图（join / spells / donate / tasks）
 * @param {string | null | undefined} sectId
 * @param {string} zoneId
 */
export function resolveSectZoneImage(sectId, zoneId) {
  if (!SECT_FACILITY_IDS.has(zoneId)) return null
  if (!sectId) {
    if (zoneId === 'join') return `${SECT_ZONE_BASE}/select/sect-join.png`
    return null
  }
  const prefix = SECT_ASSET_PREFIX[sectId]
  if (!prefix) return null
  return `${SECT_ZONE_BASE}/${prefix}/sect-${prefix}-${zoneId}.png`
}

/**
 * 宗门场景热区（单位 %，三派共用布局）
 * 未入门仅 join；已入门为 spells / donate / tasks
 */
export const SECT_HOTSPOTS = [
  { id: 'join', label: '山门拜师', left: 46, top: 62, width: 10, height: 12 },
  { id: 'spells', label: '传功殿', left: 18, top: 38, width: 9, height: 11 },
  { id: 'donate', label: '功德殿', left: 42, top: 34, width: 9, height: 11 },
  { id: 'tasks', label: '任务榜', left: 74, top: 40, width: 9, height: 11 },
]

export const SECT_SCENE_BG_POSITION = 'center 42%'

/** 秘境大地图热区（realmId 与 secret-realm.json 一致） */
export const REALM_MAP_HOTSPOTS = [
  { id: 'realm_forest', left: 10, top: 54, width: 9, height: 10 },
  { id: 'realm_marsh', left: 6, top: 70, width: 8, height: 9 },
  { id: 'realm_mine', left: 20, top: 44, width: 8, height: 9 },
  { id: 'realm_volcano', left: 32, top: 64, width: 9, height: 10 },
  { id: 'realm_ice', left: 16, top: 16, width: 9, height: 10 },
  { id: 'realm_desert', left: 52, top: 56, width: 9, height: 10 },
  { id: 'realm_abyss', left: 46, top: 76, width: 8, height: 9 },
  { id: 'realm_ruins', left: 40, top: 30, width: 9, height: 10 },
  { id: 'realm_thunder', left: 66, top: 20, width: 9, height: 10 },
  { id: 'realm_void', left: 76, top: 46, width: 9, height: 10 },
  { id: 'realm_chaos', left: 56, top: 36, width: 10, height: 11 },
]

export const REALM_SCENE_BG_POSITION = 'center 42%'

/**
 * 百宝阁大厅热区（相对 scene 画布，单位 %）
 * 与 shop-pavilion.png（16:9，object-position center 35%）对齐
 */
export const SHOP_HOTSPOTS = [
  { id: 'materials', label: '材料与器具', left: 3, top: 14, width: 28, height: 48 },
  { id: 'equipment', label: '法器专柜', left: 34, top: 58, width: 22, height: 28 },
  { id: 'pills', label: '直购成丹', left: 56, top: 20, width: 40, height: 48 },
  { id: 'recipes', label: '购买丹方', left: 34, top: 26, width: 26, height: 28 },
  { id: 'waste', label: '废丹回收', left: 3, top: 64, width: 24, height: 30 },
]

/** 百宝阁背景与热区对齐参数（与 ShopView scene 一致） */
export const SHOP_SCENE_BG_POSITION = 'center 35%'

/**
 * 洞府热区（相对 scene 画布，单位 %）
 */
export const HOME_HOTSPOTS = [
  { id: 'warehouse', label: '仓库', left: 2, top: 10, width: 18, height: 28 },
  { id: 'equipment', label: '装备阁', left: 78, top: 8, width: 18, height: 26 },
  { id: 'spiritField', label: '灵田', left: 38, top: 58, width: 24, height: 22 },
  { id: 'alchemy', label: '炼丹炉', left: 20, top: 34, width: 18, height: 24 },
  { id: 'cultivation', label: '修炼室', left: 42, top: 10, width: 18, height: 26 },
  { id: 'combat', label: '试炼场', left: 60, top: 34, width: 18, height: 24 },
  { id: 'pets', label: '驭兽栏', left: 6, top: 42, width: 16, height: 22 },
]

export const HOME_SCENE_BG_POSITION = 'center 40%'

/** 家园热区装饰图（弹窗头图 / 热区预览） */
export const HOME_ZONE_FILE = {
  warehouse: 'home-warehouse.png',
  spiritField: 'home-spirit-field.png',
  equipment: 'home-equipment.png',
  alchemy: 'home-alchemy.png',
  cultivation: 'home-cultivation.png',
  combat: 'home-combat.png',
  pets: 'home-pets.png',
}

const HOME_ZONE_BASE = publicAssetUrl('/assets/ui/home')

export function resolveHomeZoneImage(zoneId) {
  const file = HOME_ZONE_FILE[zoneId]
  return file ? `${HOME_ZONE_BASE}/${file}` : null
}

/** 交易会热区（紧凑，预留扩展位） */
export const MARKET_FAIR_HOTSPOTS = [
  { id: 'stall', label: '神秘地摊', left: 6, top: 48, width: 20, height: 28 },
  { id: 'exchange', label: '交易所', left: 74, top: 46, width: 20, height: 30 },
]

export const MARKET_FAIR_SCENE_BG_POSITION = 'center 42%'

export const MARKET_FAIR_ZONE_FILE = {
  stall: 'market-stall-zone.png',
  exchange: 'market-exchange-zone.png',
}

const MARKET_ZONE_BASE = publicAssetUrl('/assets/ui/market')

export function resolveMarketFairZoneImage(zoneId) {
  const file = MARKET_FAIR_ZONE_FILE[zoneId]
  return file ? `${MARKET_ZONE_BASE}/${file}` : null
}

const STYLE_PROMPT_SUFFIX =
  'Chinese xianxia gouache guofeng illustration, dark indigo background #141828, soft warm light, no text, no watermark'

export { STYLE_PROMPT_SUFFIX }

/** 头像：portrait 字段（单字或「侠」）→ 文件名 */
export const PORTRAIT_FILE = {
  侠: 'player-default.png',
  青: 'player-default.png',
  剑: 'player-sword.png',
  云: 'player-cloud.png',
  雪: 'player-snow.png',
  紫: 'player-mystic.png',
  墨: 'player-shadow.png',
  狐: 'pet-fox.png',
  龟: 'pet-turtle.png',
  兽: 'pet-flame-beast.png',
  狼: 'pet-wolf.png',
  蛇: 'pet-serpent.png',
  龙: 'pet-drake.png',
  魅: 'foe-spirit.png',
  蜥: 'foe-salamander.png',
  匪: 'foe-bandit.png',
  石: 'foe-golem.png',
  蝠: 'foe-bat.png',
  修: 'foe-cultivator.png',
  影: 'foe-wraith.png',
  妖: 'foe-generic.png',
  狂: 'foe-bandit.png',
  灵: 'foe-spirit.png',
}

const PORTRAIT_BASE = publicAssetUrl('/assets/portraits')

/**
 * @param {string | null | undefined} portraitKey
 * @returns {{ src: string | null, label: string }}
 */
export function resolvePortraitAsset(portraitKey) {
  let label = portraitKey && String(portraitKey).trim() ? String(portraitKey).trim() : '青'
  if (label === '侠') label = '青'
  const file = PORTRAIT_FILE[label]
  return {
    label,
    src: file ? `${PORTRAIT_BASE}/${file}` : null,
  }
}

const COMBAT_BASE = publicAssetUrl('/assets/ui/combat')

export const COMBAT_ARENA_BG = `${COMBAT_BASE}/arena-bg.png`

/** spellId / school → 投掷物 PNG */
export const COMBAT_PROJECTILE_FILE = {
  body: 'proj-body-slash.png',
  arcane: 'proj-arcane-bolt.png',
  wind: 'proj-wind.png',
  lance: 'proj-arcane-lance.png',
  shield: 'proj-shield.png',
  default: 'proj-default.png',
}

/**
 * @param {{ spellId?: string, school?: string }} ev
 */
export function resolveCombatProjectile(ev = {}) {
  const id = ev.spellId ?? ''
  if (id.includes('soul_lance') || id.includes('lance')) {
    return `${COMBAT_BASE}/${COMBAT_PROJECTILE_FILE.lance}`
  }
  if (id.includes('wind_step') || id.includes('wind')) {
    return `${COMBAT_BASE}/${COMBAT_PROJECTILE_FILE.wind}`
  }
  if (id.includes('iron_guard') || id.includes('shield')) {
    return `${COMBAT_BASE}/${COMBAT_PROJECTILE_FILE.shield}`
  }
  const school = ev.school ?? 'body'
  if (school === 'arcane') {
    return `${COMBAT_BASE}/${COMBAT_PROJECTILE_FILE.arcane}`
  }
  if (school === 'body') {
    return `${COMBAT_BASE}/${COMBAT_PROJECTILE_FILE.body}`
  }
  return `${COMBAT_BASE}/${COMBAT_PROJECTILE_FILE.default}`
}

/**
 * @returns {{ mode: 'png' | 'svg', src: string | null, kind: string }}
 */
export function resolveItemIconAsset(item, kindOverride = '') {
  const kind = kindOverride || resolveItemIconKind(item)
  const templateId = item?.templateId

  if (templateId && TEMPLATE_ICON_FILE[templateId]) {
    return {
      mode: 'png',
      src: `${TEMPLATES_BASE}/${TEMPLATE_ICON_FILE[templateId]}`,
      kind,
    }
  }

  const file = KIND_ICON_FILE[kind] || KIND_ICON_FILE.herb
  if (file) {
    return { mode: 'png', src: `${KINDS_BASE}/${file}`, kind }
  }

  return { mode: 'svg', src: null, kind }
}

export function resolveNavIcon(path) {
  const item = NAV_ITEMS.find((n) => n.path === path)
  if (!item) return null
  return `${NAV_BASE}/${item.icon}`
}

export function resolveRealmBanner(realmId) {
  const file = REALM_BANNER_FILE[realmId]
  if (!file) return null
  return `${REALM_BASE}/${file}`
}

export function resolvePageBackground(pageKey) {
  const file = PAGE_BACKGROUND_FILE[pageKey]
  if (!file) return null
  return `${PAGE_BG_BASE}/${file}`
}
