import { publicAssetUrl } from './publicAsset.js'

/** 修仙界大地图（AI 国风水彩，对齐秘境 realms 氛围） */
export const WORLD_MAP_BG = publicAssetUrl('/assets/ui/backgrounds/world-map.png')
export const WORLD_SCENE_BG_POSITION = 'center 42%'

/**
 * 世界锚点（% 相对画布，面积宜小便于预留扩展）
 * route: 内部路由；reserved: true 为占位
 */
export const WORLD_HOTSPOTS = [
  { id: 'shop', label: '百宝阁', route: '/shop', left: 14, top: 38, width: 7, height: 8 },
  { id: 'market', label: '暗市', route: '/market', left: 72, top: 42, width: 7, height: 8 },
  { id: 'sect', label: '宗门', route: '/sect', left: 48, top: 22, width: 7, height: 8 },
  { id: 'home', label: '洞府', route: '/home', left: 28, top: 58, width: 7, height: 8 },
  { id: 'realm', label: '秘境', route: '/secret-realm', left: 58, top: 62, width: 7, height: 8 },
  { id: 'demon-tower', label: '锁妖塔', route: '/demon-tower', left: 68, top: 48, width: 7, height: 8 },
  { id: 'auction', label: '拍卖行', reserved: true, left: 82, top: 28, width: 6, height: 7 },
  { id: 'arena', label: '论剑台', reserved: true, left: 6, top: 62, width: 6, height: 7 },
  { id: 'guild', label: '商盟', reserved: true, left: 38, top: 18, width: 6, height: 7 },
]
