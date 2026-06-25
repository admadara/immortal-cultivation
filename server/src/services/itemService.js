import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import { rollItemFromTemplate, parseItemRow, findTemplate } from './itemFactory.js';
import { getSpiritSeedDef, resolveLootTemplateId } from './spiritSeedLoot.js';

export function listInventory(userId, type = null) {
  const db = getDb();
  const rows = type
    ? db.prepare('SELECT * FROM items WHERE user_id = ? AND type = ? ORDER BY id DESC').all(userId, type)
    : db.prepare('SELECT * FROM items WHERE user_id = ? ORDER BY id DESC').all(userId);
  return rows.map(parseItemRow);
}

export function getItem(itemId, userId) {
  const row = getDb()
    .prepare('SELECT * FROM items WHERE id = ? AND user_id = ?')
    .get(itemId, userId);
  return parseItemRow(row);
}

export function createItemForUser(userId, templateId) {
  const { row } = rollItemFromTemplate(templateId);
  return insertItemRow(userId, row);
}

export function createSpiritSeedItem(userId, seedTemplateId) {
  const seed = getSpiritSeedDef(seedTemplateId);
  if (!seed) throw new Error('SEED_NOT_FOUND');
  const ts = nowIso();
  const row = {
    template_id: seedTemplateId,
    type: '灵种',
    name: seed.name,
    rarity: seed.rarity,
    attrs_json: JSON.stringify({}),
    meta_json: JSON.stringify({
      herbTemplateId: seed.herbTemplateId,
      growMinutes: seed.growMinutes,
    }),
    fuel_remaining: null,
    attributeless: 1,
    cool_per_tick: 0,
    mutated: 0,
    created_at: ts,
  };
  return insertItemRow(userId, row);
}

/** 掉落：高级药材可能替换为灵种 */
export function createLootItem(userId, templateId) {
  const resolved = resolveLootTemplateId(templateId);
  if (resolved.startsWith('seed_')) return createSpiritSeedItem(userId, resolved);
  if (resolved.startsWith('eq_')) return createEquipmentItem(userId, resolved);
  return createItemForUser(userId, resolved);
}

export function createEquipmentItem(userId, equipmentTemplateId) {
  const aliases = getConfig().equipment?.templateAliases ?? {};
  const resolvedId = aliases[equipmentTemplateId] ?? equipmentTemplateId;
  const tpl = getConfig().equipment.templates.find((t) => t.id === resolvedId);
  if (!tpl) throw new Error('EQUIPMENT_NOT_FOUND');
  const ts = nowIso();
  const row = {
    template_id: tpl.id,
    type: '装备',
    name: tpl.name,
    rarity: tpl.rarity,
    attrs_json: JSON.stringify(tpl.statBonus ?? {}),
    meta_json: JSON.stringify({ equipmentId: tpl.id, slot: tpl.slot }),
    fuel_remaining: null,
    attributeless: 0,
    cool_per_tick: 0,
    mutated: 0,
    created_at: ts,
  };
  return insertItemRow(userId, row);
}

/** 交易所挂单还原 / 下架退回 */
export function restoreItemFromSnapshot(userId, snap) {
  const row = {
    template_id: snap.templateId,
    type: snap.type,
    name: snap.name,
    rarity: snap.rarity,
    attrs_json: JSON.stringify(snap.attrs ?? {}),
    meta_json: snap.meta ? JSON.stringify(snap.meta) : null,
    fuel_remaining: snap.fuelRemaining ?? null,
    attributeless: snap.attributeless ? 1 : 0,
    cool_per_tick: snap.coolPerTick ?? 0,
    mutated: snap.mutated ? 1 : 0,
    created_at: nowIso(),
  };
  return insertItemRow(userId, row);
}

export function createItemWithAttrs(userId, templateId, attrs) {
  const tpl = findTemplate(templateId);
  if (!tpl) throw new Error('TEMPLATE_NOT_FOUND');
  const row = {
    template_id: tpl.id,
    type: tpl.itemType,
    name: tpl.name,
    rarity: tpl.rarity,
    attrs_json: JSON.stringify(attrs),
    meta_json: null,
    fuel_remaining: tpl.fuelMax ?? null,
    attributeless: tpl.attributeless ? 1 : 0,
    cool_per_tick: tpl.coolPerTick ?? 0,
    mutated: 0,
    created_at: nowIso(),
  };
  return insertItemRow(userId, row);
}

/** 购入丹方（图纸，用于炼丹凝丹入池） */
export function createRecipeItem(userId, pillTemplateId) {
  const pill = getConfig().pills.pills.find((p) => p.id === pillTemplateId);
  if (!pill) throw new Error('PILL_NOT_FOUND');

  const row = {
    template_id: pillTemplateId,
    type: '丹方',
    name: `${pill.name}·丹方`,
    rarity: pill.rarity,
    attrs_json: JSON.stringify({}),
    meta_json: JSON.stringify({ pillTemplateId }),
    fuel_remaining: null,
    attributeless: 0,
    cool_per_tick: 0,
    mutated: 0,
    created_at: nowIso(),
  };
  return insertItemRow(userId, row);
}

/** 成丹入仓 */
export function createPillItem(
  userId,
  pillTemplateId,
  { herbCostBasis = 0, craftLiquid = null, craftBonuses = null } = {}
) {
  const pill = getConfig().pills.pills.find((p) => p.id === pillTemplateId);
  if (!pill) throw new Error('PILL_NOT_FOUND');

  const row = {
    template_id: pillTemplateId,
    type: '丹药',
    name: pill.name,
    rarity: pill.rarity,
    attrs_json: JSON.stringify({}),
    meta_json: JSON.stringify({
      pillTemplateId,
      herbCostBasis,
      isWaste: !!pill.isFallback || pillTemplateId === 'pill_000',
      effects: pill.effects ?? [],
      craftLiquid: craftLiquid ?? null,
      craftBonuses: craftBonuses?.length ? craftBonuses : null,
    }),
    fuel_remaining: null,
    attributeless: 0,
    cool_per_tick: 0,
    mutated: 0,
    created_at: nowIso(),
  };
  return insertItemRow(userId, row);
}

function insertItemRow(userId, row) {
  const db = getDb();
  const info = db
    .prepare(
      `INSERT INTO items (user_id, template_id, type, name, rarity, attrs_json, meta_json, fuel_remaining, attributeless, cool_per_tick, mutated, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      row.template_id,
      row.type,
      row.name,
      row.rarity,
      row.attrs_json,
      row.meta_json ?? null,
      row.fuel_remaining,
      row.attributeless,
      row.cool_per_tick,
      row.mutated,
      row.created_at
    );
  return getItem(info.lastInsertRowid, userId);
}

export function deleteItem(itemId, userId) {
  const r = getDb().prepare('DELETE FROM items WHERE id = ? AND user_id = ?').run(itemId, userId);
  return r.changes > 0;
}

export function updateFuel(itemId, fuelRemaining) {
  getDb().prepare('UPDATE items SET fuel_remaining = ? WHERE id = ?').run(fuelRemaining, itemId);
}

export function itemToCauldronEquip(item) {
  return {
    instanceId: String(item.id),
    itemId: item.id,
    templateId: item.templateId,
    rarity: item.rarity,
    attrs: { ...item.attrs },
  };
}

export function itemToPillFire(item) {
  return {
    instanceId: String(item.id),
    itemId: item.id,
    templateId: item.templateId,
    rarity: item.rarity,
    attributeless: item.attributeless,
    attrs: { ...item.attrs },
    coolPerTick: item.coolPerTick,
    fuelRemaining: item.fuelRemaining ?? 0,
  };
}

export function itemToHerb(item) {
  return {
    instanceId: String(item.id),
    itemId: item.id,
    templateId: item.templateId,
    attrs: { ...item.attrs },
  };
}
