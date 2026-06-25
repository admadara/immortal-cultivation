import { getConfig } from '../config.js';
import { getCultivation, ensureCultivation } from './cultivationService.js';
import { getUserById } from './userService.js';
import { getEquipmentTemplate, grantEquipment } from './equipmentService.js';

const RARITY_ORDER = ['平凡', '珍品', '稀有', '传说', '仙珍'];

function rarityIndex(name) {
  const i = RARITY_ORDER.indexOf(name);
  return i < 0 ? 0 : i;
}

function resolveTemplateId(templateId) {
  const aliases = getConfig().equipment?.templateAliases ?? {};
  return aliases[templateId] ?? templateId;
}

export function listEquipmentTemplates() {
  return getConfig().equipment?.templates ?? [];
}

/** 玩家境界可穿戴/掉落的装备模板 */
export function equipmentTemplatesForPlayer(userId, opts = {}) {
  const cult = ensureCultivation(getUserById(userId));
  const playerRealmId = cult.realmId ?? 0;
  const maxRarity = opts.maxRarity ?? '仙珍';
  const maxRIdx = rarityIndex(maxRarity);
  const maxTplRealm = opts.maxRealmId ?? playerRealmId;

  return listEquipmentTemplates().filter((t) => {
    const rid = t.minRealmId ?? 0;
    if (rid > maxTplRealm) return false;
    if (rid > playerRealmId + (opts.allowOneRealmAbove ? 1 : 0)) return false;
    if (rarityIndex(t.rarity) > maxRIdx) return false;
    if (opts.slot && t.slot !== opts.slot) return false;
    return true;
  });
}

export function pickRandomEquipmentTemplate(userId, opts = {}) {
  const pool = equipmentTemplatesForPlayer(userId, opts);
  if (!pool.length) return null;
  const weights = pool.map((t) => {
    const rIdx = rarityIndex(t.rarity);
    const realmDelta = (getCultivation(getUserById(userId))?.realmId ?? 0) - (t.minRealmId ?? 0);
    const rarityW = 1 / (1 + rIdx * 0.55);
    const realmW = realmDelta >= 0 ? 1 : 0.3;
    return rarityW * realmW;
  });
  const sum = weights.reduce((s, w) => s + w, 0);
  let r = Math.random() * sum;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

export function pickEquipmentDropForRealmName(userId, minPlayerRealm, opts = {}) {
  const order = getConfig().cultivation?.realmOrder ?? [];
  const realmId = order.indexOf(minPlayerRealm)
  const maxRarity =
    getConfig().equipment?.dropDefaults?.secretRealmMaxRarityByRealm?.[minPlayerRealm] ??
    opts.maxRarity ??
    '珍品'
  return pickRandomEquipmentTemplate(userId, {
    maxRealmId: realmId >= 0 ? realmId : 0,
    maxRarity,
    allowOneRealmAbove: true,
  });
}

export function grantRandomEquipment(userId, opts = {}) {
  const tpl = pickRandomEquipmentTemplate(userId, opts);
  if (!tpl) return null;
  const item = grantEquipment(userId, tpl.id);
  return { item, template: tpl };
}

export function buildSecretRealmEquipmentEncounter(realm) {
  const weight = getConfig().equipment?.dropDefaults?.secretRealmEncounterWeight ?? 0.035;
  return { type: 'eq_drop', weight, realmMin: realm.minPlayerRealm }
}

export function resolveEquipmentDropEncounter(encounter, userId) {
  const tpl = pickEquipmentDropForRealmName(userId, encounter.realmMin ?? '练气', {
    maxRarity: encounter.maxRarity,
  });
  if (!tpl) return { type: 'eq_drop', empty: true };
  const item = grantEquipment(userId, tpl.id);
  return {
    type: 'eq_drop',
    item: {
      id: item.id,
      templateId: item.templateId,
      name: item.name,
      rarity: item.rarity,
      type: item.type,
    },
    templateId: tpl.id,
  };
}

export function trySectTaskEquipmentReward(userId) {
  const chance = getConfig().equipment?.dropDefaults?.sectTaskChance ?? 0.12;
  if (Math.random() >= chance) return null;
  const maxRarity = getConfig().equipment?.dropDefaults?.sectTaskMaxRarity ?? '稀有';
  return grantRandomEquipment(userId, { maxRarity, allowOneRealmAbove: true });
}

export function resolveEquipmentTemplateId(templateId) {
  const resolved = resolveTemplateId(templateId);
  return getEquipmentTemplate(resolved) ? resolved : templateId;
}
