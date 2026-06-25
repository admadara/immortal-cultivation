import { getConfig } from '../config.js';
import { deductSpiritStones, getUserById, addSpiritStones, publicUser } from './userService.js';
import { ensureCultivation, meetsMinLayer } from './cultivationService.js';
import {
  createItemForUser,
  createPillItem,
  createRecipeItem,
  createEquipmentItem,
  getItem,
  deleteItem,
} from './itemService.js';

function enrichCatalogEntry(entry) {
  const t = getConfig().itemTemplates;
  if (entry.type === '药草') {
    const herb = t.herbs?.find((h) => h.id === entry.templateId);
    if (herb?.primary) return { ...entry, primary: herb.primary };
  }
  if (entry.type === '丹火') {
    const f = t.pillFires?.find((h) => h.id === entry.templateId);
    if (f) return { ...entry, primary: f.primary };
  }
  return entry;
}

export function getCatalog() {
  const catalog = getConfig().treasureCatalog;
  return {
    ...catalog,
    items: (catalog.items ?? []).map(enrichCatalogEntry),
    pillRecipes: catalog.pillRecipes ?? [],
  };
}

function findPillRecipe(catalog, templateId) {
  return catalog.pillRecipes?.find((p) => p.pillId === templateId);
}

function pillPurchasePrice(pillRecipe, purchaseType) {
  if (purchaseType === 'direct' && pillRecipe.directBuyPrice > 0) {
    return pillRecipe.directBuyPrice;
  }
  return pillRecipe.buyPrice;
}

export function buyFromTreasurePavilion(userId, templateId, options = {}) {
  const catalog = getCatalog();
  const pillRecipe = findPillRecipe(catalog, templateId);
  const materialEntry = catalog.items.find((i) => i.templateId === templateId);

  let entry = materialEntry;
  if (pillRecipe) {
    if (pillRecipe.buyable === false) throw new Error('PILL_NOT_BUYABLE');
    if (pillRecipe.minLayer) {
      const cult = ensureCultivation(getUserById(userId));
      if (!meetsMinLayer(cult, pillRecipe.minLayer)) throw new Error('LAYER_TOO_LOW');
    }
    const buyPrice = pillPurchasePrice(pillRecipe, options.purchaseType);
    if (!(buyPrice > 0)) throw new Error('PILL_NOT_BUYABLE');
    entry = {
      templateId: pillRecipe.pillId,
      buyPrice,
      type: '丹药',
    };
  }
  if (!entry) throw new Error('NOT_IN_CATALOG');

  const user = getUserById(userId);
  if (!user) throw new Error('USER_NOT_FOUND');
  if (user.spirit_stones < entry.buyPrice) throw new Error('INSUFFICIENT_SPIRIT_STONES');

  const ok = deductSpiritStones(userId, entry.buyPrice);
  if (!ok) throw new Error('INSUFFICIENT_SPIRIT_STONES');

  const isDirectPill = pillRecipe && options.purchaseType === 'direct';
  const isRecipePurchase = pillRecipe && options.purchaseType !== 'direct';
  const isEquipment = entry.type === '装备' || String(entry.templateId).startsWith('eq_');
  const item = isRecipePurchase
    ? createRecipeItem(userId, entry.templateId)
    : isDirectPill
      ? createPillItem(userId, entry.templateId)
      : isEquipment
        ? createEquipmentItem(userId, entry.templateId)
        : createItemForUser(userId, entry.templateId);
  const updated = getUserById(userId);

  return {
    item,
    spent: entry.buyPrice,
    spiritStones: updated.spirit_stones,
  };
}

/** 废丹卖给百宝阁：回收价 = herbCostBasis × rate */
export function recycleWastePill(userId, itemId) {
  const item = getItem(itemId, userId);
  if (!item) throw new Error('ITEM_NOT_FOUND');
  if (item.type !== '丹药') throw new Error('NOT_A_PILL');

  const wasteId = getCatalog().recycle?.wastePillId ?? 'pill_000';
  const isWaste = item.templateId === wasteId || item.meta?.isWaste;
  if (!isWaste) throw new Error('NOT_WASTE_PILL');

  const rate = getCatalog().recycle?.rate ?? 0.1;
  const basis = item.meta?.herbCostBasis ?? 0;
  const payout = Math.max(0, Math.floor(basis * rate));

  deleteItem(itemId, userId);
  if (payout > 0) addSpiritStones(userId, payout);

  const updated = getUserById(userId);
  return {
    payout,
    herbCostBasis: basis,
    rate,
    user: publicUser(updated),
  };
}
