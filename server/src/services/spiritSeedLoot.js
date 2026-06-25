import { getConfig } from '../config.js';

function fieldCfg() {
  return getConfig().spiritField ?? {};
}

export function getSpiritSeedDef(seedId) {
  return fieldCfg().seeds?.find((s) => s.id === seedId) ?? null;
}

export function getHerbTemplate(herbTemplateId) {
  return getConfig().itemTemplates.herbs?.find((h) => h.id === herbTemplateId) ?? null;
}

export function isHighTierHerbTemplate(templateId) {
  const herb = getHerbTemplate(templateId);
  if (!herb) return false;
  return (fieldCfg().highHerbRarities ?? []).includes(herb.rarity);
}

/** 高级药材掉落：按配置概率替换为对应灵种模板 */
export function resolveLootTemplateId(templateId) {
  if (!templateId || !isHighTierHerbTemplate(templateId)) return templateId;
  const herb = getHerbTemplate(templateId);
  const chances = fieldCfg().lootReplaceChance ?? {};
  const chance = chances[herb.rarity] ?? 0.7;
  if (Math.random() >= chance) return templateId;
  const suffix = templateId.replace(/^herb_/, '');
  const seedId = `seed_${suffix}`;
  return getSpiritSeedDef(seedId) ? seedId : templateId;
}

export function findSeedByHerbId(herbTemplateId) {
  const suffix = herbTemplateId.replace(/^herb_/, '');
  return getSpiritSeedDef(`seed_${suffix}`);
}
