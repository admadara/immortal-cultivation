import { getDb } from '../db/index.js';
import { getConfig } from '../config.js';
import { getUserById, deductSpiritStones } from './userService.js';
import { getItem } from './itemService.js';
import { createEquipmentItem } from './itemService.js';
import { buildBattleStats } from './battleStatsService.js';

function resolveEquipmentTemplateId(templateId) {
  const aliases = getConfig().equipment?.templateAliases ?? {};
  return aliases[templateId] ?? templateId;
}

export function getEquipmentTemplate(templateId) {
  const id = resolveEquipmentTemplateId(templateId);
  return getConfig().equipment.templates.find((t) => t.id === id) ?? null;
}

function normalizeEquippedSlots(equipped) {
  const map = getConfig().equipment?.legacySlotMap ?? {};
  const out = { ...equipped };
  for (const [oldKey, newKey] of Object.entries(map)) {
    if (out[oldKey] != null && out[newKey] == null) {
      out[newKey] = out[oldKey];
      delete out[oldKey];
    }
  }
  return out;
}

export function getEquippedMap(userRow) {
  if (!userRow?.equipped_json) return {};
  try {
    return normalizeEquippedSlots(JSON.parse(userRow.equipped_json));
  } catch {
    return {};
  }
}

function saveEquipped(userId, equipped) {
  getDb()
    .prepare('UPDATE users SET equipped_json = ? WHERE id = ?')
    .run(JSON.stringify(equipped), userId);
}

/** 汇总已穿戴装备的属性与术法等级加成 */
export function getEquipmentBonuses(userId) {
  const user = getUserById(userId);
  const equipped = getEquippedMap(user);
  const statBonus = {};
  const spellLevels = {};

  for (const slot of getConfig().equipment.slots) {
    const itemId = equipped[slot.id];
    if (!itemId) continue;
    const item = getItem(itemId, userId);
    if (!item || item.type !== '装备') continue;
    const tpl = getEquipmentTemplate(item.meta?.equipmentId);
    if (!tpl) continue;

    for (const [k, v] of Object.entries(tpl.statBonus ?? {})) {
      statBonus[k] = (statBonus[k] ?? 0) + v;
    }
    for (const [sid, lv] of Object.entries(tpl.spellLevels ?? {})) {
      spellLevels[sid] = (spellLevels[sid] ?? 0) + lv;
    }
  }

  return { statBonus, spellLevels };
}

export function getEffectiveSpellLevel(userId, spellId, baseLevel = 1) {
  const bonus = getEquipmentBonuses(userId).spellLevels[spellId] ?? 0;
  const maxLv = getConfig().equipment.spellLevelScale?.maxSpellLevel ?? 10;
  return Math.min(maxLv, baseLevel + bonus);
}

export function resolveSpellCombatStats(spellDef, effectiveLevel) {
  const scale = getConfig().equipment.spellLevelScale ?? {};
  const lv = Math.max(1, effectiveLevel);
  const pl = scale.powerPerLevel ?? 0.1;
  const ml = scale.mpPerLevel ?? 0.06;
  const hl = scale.hitPerLevel ?? 0.012;
  const out = {
    ...spellDef,
    level: lv,
    power: Math.floor((spellDef.power ?? 50) * (1 + (lv - 1) * pl)),
    mpCost: Math.floor((spellDef.mpCost ?? 0) * (1 + (lv - 1) * ml)),
    hitRate: Math.min(0.98, (spellDef.hitRate ?? 0.9) + (lv - 1) * hl),
  };
  if (
    (spellDef.effect === 'buff_stat' && spellDef.buffStat) ||
    spellDef.effect === 'buff_stat_all'
  ) {
    const bb = spellDef.buffBase ?? 2;
    const bpl = spellDef.buffPerLevel ?? 1;
    out.buffAmount = Math.floor(bb + (lv - 1) * bpl);
  }
  if (spellDef.effect === 'heal') {
    const base = spellDef.healRatio ?? 0.2;
    const hpl = spellDef.healRatioPerLevel ?? 0.02;
    out.healRatio = base + (lv - 1) * hpl;
  }
  return out;
}

export function listEquippedDetails(userId) {
  const user = getUserById(userId);
  let equipped = getEquippedMap(user);
  if (user?.equipped_json) {
    try {
      const raw = JSON.parse(user.equipped_json);
      const normalized = normalizeEquippedSlots(raw);
      if (JSON.stringify(normalized) !== user.equipped_json) {
        saveEquipped(userId, normalized);
        equipped = normalized;
      }
    } catch {
      /* keep getEquippedMap result */
    }
  }
  const slots = getConfig().equipment.slots.map((slot) => {
    const itemId = equipped[slot.id] ?? null;
    let item = null;
    let template = null;
    if (itemId) {
      item = getItem(itemId, userId);
      if (item?.meta?.equipmentId) {
        template = getEquipmentTemplate(item.meta.equipmentId);
      }
    }
    return { slotId: slot.id, slotName: slot.name, itemId, item, template };
  });
  const bonuses = getEquipmentBonuses(userId);
  return { slots, bonuses, battleStats: buildBattleStats(user) };
}

export function equipItem(userId, itemId) {
  const item = getItem(itemId, userId);
  if (!item || item.type !== '装备') throw new Error('NOT_EQUIPMENT');
  const tpl = getEquipmentTemplate(item.meta?.equipmentId);
  if (!tpl) throw new Error('UNKNOWN_EQUIPMENT');

  const user = getUserById(userId);
  const equipped = getEquippedMap(user);

  for (const [slot, eid] of Object.entries(equipped)) {
    if (eid === itemId) return listEquippedDetails(userId);
  }

  const prev = equipped[tpl.slot];
  equipped[tpl.slot] = itemId;
  saveEquipped(userId, equipped);
  return listEquippedDetails(userId);
}

export function unequipSlot(userId, slotId) {
  const slot = getConfig().equipment.slots.find((s) => s.id === slotId);
  if (!slot) throw new Error('INVALID_SLOT');
  const user = getUserById(userId);
  const equipped = getEquippedMap(user);
  delete equipped[slotId];
  saveEquipped(userId, equipped);
  return listEquippedDetails(userId);
}

export function buyEquipment(userId, templateId) {
  const shop = getConfig().equipment.shop ?? [];
  const entry = shop.find((s) => s.templateId === templateId);
  if (!entry) throw new Error('NOT_IN_SHOP');
  if (!deductSpiritStones(userId, entry.buyPrice)) {
    throw new Error('NOT_ENOUGH_SPIRIT_STONES');
  }
  const item = createEquipmentItem(userId, templateId);
  return { item, spent: entry.buyPrice };
}

export function grantEquipment(userId, templateId) {
  return createEquipmentItem(userId, templateId);
}
