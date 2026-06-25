import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import { findTemplate } from './itemFactory.js';
import {
  createItemForUser,
  createPillItem,
  createSpiritSeedItem,
  createEquipmentItem,
} from './itemService.js';
import { resolveLootTemplateId } from './spiritSeedLoot.js';
import { deductSpiritStones } from './userService.js';
import { ensureCultivation } from './cultivationService.js';
import { getUserById } from './userService.js';
import { getStallRefreshKey, getStallSchedule } from './marketStallSchedule.js';

export { getStallRefreshKey, getStallSchedule };

function stallCfg() {
  return getConfig().marketStall;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buyablePillTemplates() {
  const catalog = getConfig().treasureCatalog;
  const pills = getConfig().pills?.pills ?? [];
  const list = [];
  for (const r of catalog.pillRecipes ?? []) {
    if (r.buyable === false || !(r.directBuyPrice > 0)) continue;
    const p = pills.find((x) => x.id === r.pillId);
    if (p) list.push({ id: p.id, name: p.name, rarity: p.rarity, itemType: '丹药' });
  }
  return list;
}

function allTemplates() {
  const t = getConfig().itemTemplates;
  const list = [];
  for (const h of t.herbs ?? []) list.push({ ...h, itemType: '药草' });
  for (const s of getConfig().spiritField?.seeds ?? []) {
    list.push({ id: s.id, name: s.name, rarity: s.rarity, itemType: '灵种' });
  }
  for (const eq of getConfig().equipment?.templates ?? []) {
    list.push({
      id: eq.id,
      name: eq.name,
      rarity: eq.rarity,
      itemType: '装备',
      minRealmId: eq.minRealmId ?? 0,
    });
  }
  for (const c of t.cauldrons ?? []) list.push({ ...c, itemType: '药鼎' });
  for (const f of t.pillFires ?? []) list.push({ ...f, itemType: '丹火' });
  for (const p of buyablePillTemplates()) list.push(p);
  return list;
}

function buildDescription(tpl) {
  const pool = stallCfg().descriptionPool;
  const app = pick(pool.appearance[tpl.itemType] ?? pool.appearance['药草']);
  const aura = pick(pool.aura);
  let desc = `${app}；${aura}`;
  const flavor = pool.rarityFlavor?.[tpl.rarity];
  if (flavor?.length && ['稀有', '传说', '仙珍'].includes(tpl.rarity)) {
    desc += `；${pick(flavor)}`;
  }
  return desc;
}

function pickTemplate(userId) {
  const user = getUserById(userId);
  const cult = ensureCultivation(user);
  const realmIdx = cult.realmId ?? 0;
  const cfg = stallCfg();
  const typeWeights = cfg.poolWeights ?? { 药草: 0.7, 丹火: 0.2, 药鼎: 0.1 };
  const rarityMul = cfg.rarityWeightMultiplier ?? {};

  const templates = allTemplates();
  const weighted = [];
  for (const tpl of templates) {
    if (tpl.itemType === '装备' && (tpl.minRealmId ?? 0) > realmIdx + 1) continue;
    const tw = typeWeights[tpl.itemType] ?? 0.1;
    const rw = rarityMul[tpl.rarity] ?? 1;
    const realmBonus = 1 + realmIdx * 0.15;
    const w = tw * rw * realmBonus;
    if (w > 0) weighted.push({ tpl, w });
  }
  const sum = weighted.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * sum;
  for (const { tpl, w } of weighted) {
    r -= w;
    if (r <= 0) return tpl;
  }
  return weighted[weighted.length - 1]?.tpl ?? templates[0];
}

function generateSlots(userId) {
  const count = stallCfg().slots ?? 6;
  const price = stallCfg().price ?? 100;
  const slots = [];
  for (let i = 0; i < count; i++) {
    let tpl = pickTemplate(userId);
    if (tpl.itemType === '药草') {
      const resolvedId = resolveLootTemplateId(tpl.id);
      if (resolvedId !== tpl.id) {
        const alt = findTemplate(resolvedId);
        if (alt) tpl = alt;
      }
    }
    const rarityHint =
      ['稀有', '传说', '仙珍'].includes(tpl.rarity) && Math.random() < 0.6
        ? tpl.rarity
        : null;
    slots.push({
      slotId: i,
      description: buildDescription(tpl),
      price,
      rarityHint,
      sold: false,
      templateId: tpl.id,
    });
  }
  return slots;
}

function loadSlots(userId, refreshKey) {
  const row = getDb()
    .prepare('SELECT slots_json FROM market_stall_slots WHERE user_id = ? AND refresh_key = ?')
    .get(userId, refreshKey);
  if (!row) return null;
  return JSON.parse(row.slots_json);
}

function saveSlots(userId, refreshKey, slots) {
  const ts = nowIso();
  getDb()
    .prepare(
      `INSERT INTO market_stall_slots (user_id, refresh_key, slots_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, refresh_key) DO UPDATE SET slots_json = excluded.slots_json, updated_at = excluded.updated_at`
    )
    .run(userId, refreshKey, JSON.stringify(slots), ts);
}

export function getStallForUser(userId) {
  const schedule = getStallSchedule();
  const refreshKey = schedule.refreshKey;
  let slots = loadSlots(userId, refreshKey);
  if (!slots) {
    slots = generateSlots(userId);
    saveSlots(userId, refreshKey, slots);
  }
  return {
    ...schedule,
    price: stallCfg().price ?? 100,
    slots: slots.map((s) => ({
      slotId: s.slotId,
      description: s.description,
      price: s.price,
      rarityHint: s.rarityHint,
      sold: !!s.sold,
    })),
  };
}

export function buyStallSlot(userId, slotId) {
  const refreshKey = getStallRefreshKey();
  const slots = loadSlots(userId, refreshKey);
  if (!slots) throw new Error('STALL_NOT_READY');

  const slot = slots.find((s) => s.slotId === Number(slotId));
  if (!slot) throw new Error('SLOT_NOT_FOUND');
  if (slot.sold) throw new Error('SLOT_SOLD');

  if (!deductSpiritStones(userId, slot.price)) throw new Error('NOT_ENOUGH_SPIRIT_STONES');

  const tpl = findTemplate(slot.templateId);
  const isPill = tpl?.itemType === '丹药' || String(slot.templateId).startsWith('pill_');
  const item = isPill
    ? createPillItem(userId, slot.templateId)
    : tpl?.itemType === '灵种'
      ? createSpiritSeedItem(userId, slot.templateId)
      : tpl?.itemType === '装备'
        ? createEquipmentItem(userId, slot.templateId)
        : createItemForUser(userId, slot.templateId);
  slot.sold = true;
  saveSlots(userId, refreshKey, slots);

  return {
    slotId: slot.slotId,
    description: slot.description,
    spent: slot.price,
    revealed: {
      id: item.id,
      templateId: item.templateId,
      name: item.name,
      type: item.type,
      rarity: item.rarity,
      attrs: item.attrs,
    },
    rarityHint: slot.rarityHint,
    templateName: tpl?.name ?? item.name,
  };
}
