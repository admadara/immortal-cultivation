const WUXING = ['金', '木', '水', '火', '土', '阴', '阳']

/** 将道具/价目条目格式化为详情行 */
export function buildItemDetail(item) {
  if (!item) return { name: '道具', rarity: '平凡', lines: [] }

  const lines = []

  if (item.id != null) lines.push({ k: '编号', v: `#${item.id}` })
  if (item.templateId) lines.push({ k: '模板', v: item.templateId })
  else if (item.pillId) lines.push({ k: '丹方', v: item.pillId })
  if (item.type) lines.push({ k: '类型', v: item.type })

  if (item.primary) lines.push({ k: '主属性', v: item.primary })

  if (item.attrs && typeof item.attrs === 'object') {
    const parts = WUXING.filter((el) => (item.attrs[el] ?? 0) > 0).map((el) => `${el} ${item.attrs[el]}`)
    if (parts.length) lines.push({ k: '五行', v: parts.join(' · ') })
  }

  if (item.type === '丹火' && item.fuelRemaining != null) {
    lines.push({ k: '火种', v: String(item.fuelRemaining) })
  }

  if (item.meta?.craftBonuses?.length) {
    lines.push({ k: '药引', v: '含成丹加成', accent: true })
  }

  if (item.meta?.isWaste || item.templateId === 'pill_000') {
    lines.push({ k: '状态', v: '废丹', warn: true })
  }

  if (item.liquidText) lines.push({ k: '药液', v: item.liquidText })
  if (item.effectSummary) lines.push({ k: '效果', v: item.effectSummary, accent: true })
  if (item.hint) lines.push({ k: '', v: item.hint, muted: true })
  if (item.buyPrice != null && item.buyPrice > 0) {
    lines.push({ k: '价格', v: `${item.buyPrice} 灵石`, gold: true })
  }
  if (item.type === '丹方') {
    const pid = item.meta?.pillTemplateId ?? item.templateId
    if (pid) lines.push({ k: '对应成丹', v: pid })
    lines.push({ k: '说明', v: '炼丹时药液满足条件可参与凝丹随机', muted: true })
  }
  if (item.type === '丹药' && item.buyPrice > 0) {
    lines.push({ k: '说明', v: '直购成品丹药（非丹方）', muted: true })
  }

  return {
    name: item.name ?? '未知道具',
    rarity: item.rarity ?? '平凡',
    lines,
  }
}

export function rarityCellClass(rarity) {
  const map = {
    平凡: 'r-normal',
    珍品: 'r-fine',
    稀有: 'r-rare',
    传说: 'r-legend',
    仙珍: 'r-myth',
  }
  return map[rarity] || 'r-normal'
}
