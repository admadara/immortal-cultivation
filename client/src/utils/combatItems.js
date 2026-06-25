/** 战斗内可服用的丹药效果类型 */
const COMBAT_PILL_EFFECTS = new Set(['heal_hp', 'heal_mp', 'heal_both'])

/**
 * @param {object} item 仓库道具
 * @param {object} pillCatalog pills.json 条目或含 effects 的对象
 */
export function isCombatUsablePill(item, pillCatalog) {
  if (!item || item.type !== '丹药') return false
  const def = pillCatalog?.find?.((p) => p.id === item.templateId)
  if (!def?.effects?.length) return false
  return def.effects.some((e) => COMBAT_PILL_EFFECTS.has(e.type))
}

/**
 * @param {object[]} inventory
 * @param {object[]} pillDefs config pills.pills
 */
export function listCombatPills(inventory, pillDefs) {
  if (!inventory?.length || !pillDefs?.length) return []
  return inventory.filter((item) => isCombatUsablePill(item, pillDefs))
}
