/** 根据道具实例或模板字段解析图标类型 */
export function resolveItemIconKind(item) {
  if (!item) return 'unknown'
  if (item.type === '丹方') return 'recipe'
  if (item.type === '丹药') {
    if (item.templateId === 'pill_000' || item.meta?.isWaste) return 'pill-waste'
    return 'pill'
  }
  if (item.type === '药鼎') return 'cauldron'
  if (item.type === '丹火') return 'fire'
  if (item.type === '灵种') return 'herb'
  if (item.type === '药草') {
    const el = item.primary || item.attrs?.primary
    if (el && ['金', '木', '水', '火', '土', '阴', '阳'].includes(el)) {
      return `herb-${el}`
    }
    return guessHerbFromAttrs(item.attrs) || 'herb'
  }
  return 'unknown'
}

function guessHerbFromAttrs(attrs = {}) {
  const wuxing = ['金', '木', '水', '火', '土']
  let best = null
  let max = 0
  for (const k of wuxing) {
    const v = attrs[k] ?? 0
    if (v > max) {
      max = v
      best = k
    }
  }
  if (best) return `herb-${best}`
  if ((attrs['阴'] ?? 0) >= (attrs['阳'] ?? 0) && (attrs['阴'] ?? 0) > 0) return 'herb-阴'
  if ((attrs['阳'] ?? 0) > 0) return 'herb-阳'
  return 'herb'
}

/** 百宝阁价目 / 丹方条目 */
export function resolveCatalogIcon(entry) {
  if (entry?.type === '丹方') return 'recipe'
  if (entry?.type === '丹药' || entry?.pillId?.startsWith?.('pill_')) return 'pill'
  if (entry?.type === '药草') {
    return entry.primary ? `herb-${entry.primary}` : 'herb'
  }
  if (entry?.type === '药鼎') return 'cauldron'
  if (entry?.type === '丹火') return 'fire'
  return resolveItemIconKind(entry)
}

export const RARITY_RING = {
  平凡: '#8a8a96',
  珍品: '#5b9bd5',
  稀有: '#9b59b6',
  传说: '#e67e22',
  仙珍: '#ff6b6b',
}
