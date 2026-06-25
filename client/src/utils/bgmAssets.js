import { publicAssetUrl } from './publicAsset.js'

const BGM_BASE = publicAssetUrl('/assets/audio/bgm')

/** 场景 BGM id → 文件 */
export const BGM_TRACKS = {
  shop: `${BGM_BASE}/shop.wav`,
  home: `${BGM_BASE}/home.wav`,
  alchemy: `${BGM_BASE}/alchemy.wav`,
  cultivation: `${BGM_BASE}/cultivation.wav`,
  market: `${BGM_BASE}/market.wav`,
  realm: `${BGM_BASE}/realm.wav`,
  sect: `${BGM_BASE}/sect.wav`,
  combat: `${BGM_BASE}/combat.wav`,
  splash: `${BGM_BASE}/splash.wav`,
  login: `${BGM_BASE}/login.wav`,
  tower: `${BGM_BASE}/tower.wav`,
  tower_f1: `${BGM_BASE}/tower_f1.wav`,
  tower_f2: `${BGM_BASE}/tower_f2.wav`,
  tower_f3: `${BGM_BASE}/tower_f3.wav`,
  tower_f4: `${BGM_BASE}/tower_f4.wav`,
  tower_f5: `${BGM_BASE}/tower_f5.wav`,
}

/** 锁妖塔层主题 → 场景 BGM（闯塔中叠加在 route `tower` 之上） */
export const TOWER_THEME_BGM = {
  stone: 'tower_f1',
  inferno: 'tower_f2',
  frost: 'tower_f3',
  void: 'tower_f4',
  core: 'tower_f5',
}

export function resolveTowerSceneBgm(theme, floor) {
  if (theme && TOWER_THEME_BGM[theme]) return TOWER_THEME_BGM[theme]
  const f = Number(floor)
  if (f >= 1 && f <= 5) return `tower_f${f}`
  return 'tower'
}

/** Vue Router name → 默认 BGM */
export const ROUTE_BGM = {
  splash: 'splash',
  login: 'login',
  world: 'home',
  shop: 'shop',
  home: 'home',
  'market-fair': 'market',
  'secret-realm': 'realm',
  'demon-tower': 'tower',
  sect: 'sect',
}

/** 洞府弹窗 id → 覆盖 BGM（试炼场由战斗弹窗接管） */
export const HOME_MODAL_BGM = {
  alchemy: 'alchemy',
  cultivation: 'cultivation',
}

export function resolveBgmSrc(trackId) {
  return BGM_TRACKS[trackId] ?? null
}
