import { getConfig } from '../config.js';
import { ATTRS } from '../config.js';
import { nowIso } from '../db/index.js';

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function findTemplate(templateId) {
  const t = getConfig().itemTemplates;
  for (const key of ['herbs', 'cauldrons', 'pillFires']) {
    const hit = t[key]?.find((x) => x.id === templateId);
    if (hit) return { ...hit, itemType: key === 'herbs' ? '药草' : key === 'cauldrons' ? '药鼎' : '丹火' };
  }
  const egg = getConfig().pets?.eggTemplates?.find((e) => e.templateId === templateId);
  if (egg) {
    return {
      id: egg.templateId,
      name: egg.name,
      rarity: egg.rarity,
      itemType: '妖兽蛋',
      base: {},
      primary: null,
    };
  }
  const seed = getConfig().spiritField?.seeds?.find((s) => s.id === templateId);
  if (seed) {
    return {
      id: seed.id,
      name: seed.name,
      rarity: seed.rarity,
      itemType: '灵种',
      base: {},
      primary: null,
    };
  }
  const aliases = getConfig().equipment?.templateAliases ?? {};
  const eqId = aliases[templateId] ?? templateId;
  const eq = getConfig().equipment?.templates?.find((t) => t.id === eqId);
  if (eq) {
    return {
      id: eq.id,
      name: eq.name,
      rarity: eq.rarity,
      itemType: '装备',
      base: eq.statBonus ?? {},
      primary: null,
    };
  }
  return null;
}

/** 入库后 roll 属性（economy: mutationOnWarehouseEntry） */
export function rollItemFromTemplate(templateId) {
  const tpl = findTemplate(templateId);
  if (!tpl) throw new Error('TEMPLATE_NOT_FOUND');

  const { attrFloat } = getConfig().itemTemplates;
  let mutated = false;
  let boostAttr = null;

  if (Math.random() < (attrFloat.mutated?.chance ?? 0.03)) {
    mutated = true;
    boostAttr = tpl.primary ?? ATTRS[Math.floor(Math.random() * ATTRS.length)];
  }

  const attrs = {};
  for (const a of ATTRS) {
    let v = tpl.base[a] ?? 0;
    if (v > 0) {
      v *= rand(attrFloat.normal.min, attrFloat.normal.max);
      if (mutated && a === boostAttr) v *= attrFloat.mutated.boostAttrMultiplier ?? 2.5;
      v = Math.max(1, Math.round(v));
    }
    attrs[a] = v;
  }

  const row = {
    template_id: tpl.id,
    type: tpl.itemType,
    name: tpl.name,
    rarity: tpl.rarity,
    attrs_json: JSON.stringify(attrs),
    fuel_remaining: tpl.fuelMax ?? null,
    attributeless: tpl.attributeless ? 1 : 0,
    cool_per_tick: tpl.coolPerTick ?? 0,
    mutated: mutated ? 1 : 0,
    created_at: nowIso(),
  };

  return { tpl, attrs, row };
}

export function parseItemRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    templateId: row.template_id,
    type: row.type,
    name: row.name,
    rarity: row.rarity,
    attrs: JSON.parse(row.attrs_json || '{}'),
    meta: row.meta_json ? JSON.parse(row.meta_json) : null,
    fuelRemaining: row.fuel_remaining,
    attributeless: !!row.attributeless,
    coolPerTick: row.cool_per_tick,
    mutated: !!row.mutated,
    createdAt: row.created_at,
  };
}

export { findTemplate };
