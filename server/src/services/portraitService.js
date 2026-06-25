/** 玩家可选头像 key（与 gen-portrait-assets / gameAssets 一致） */
export const PLAYER_PORTRAIT_KEYS = ['青', '剑', '云', '雪', '紫', '墨'];

export function randomPlayerPortrait() {
  const keys = PLAYER_PORTRAIT_KEYS;
  return keys[Math.floor(Math.random() * keys.length)];
}

/** 旧档「侠」或无图时回落到默认立绘 */
export function normalizePortrait(key) {
  const k = String(key ?? '').trim();
  if (!k || k === '侠') return '青';
  if (PLAYER_PORTRAIT_KEYS.includes(k)) return k;
  return '青';
}
