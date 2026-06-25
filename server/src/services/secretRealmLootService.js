import { getConfig } from '../config.js';
import { findTemplate } from './itemFactory.js';
import { resolveLootTemplateId } from './spiritSeedLoot.js';
import {
  equipmentTemplatesForPlayer,
  pickRandomEquipmentTemplate,
} from './equipmentLootService.js';
import { getUserById } from './userService.js';
import { ensureCultivation } from './cultivationService.js';

const RARITY_ORDER = ['平凡', '珍品', '稀有', '传说', '仙珍'];

function rarityIndex(name) {
  const i = RARITY_ORDER.indexOf(name);
  return i < 0 ? 0 : i;
}

function realmMaxRarity(realm) {
  return (
    getConfig().equipment?.dropDefaults?.secretRealmMaxRarityByRealm?.[
      realm.minPlayerRealm
    ] ?? '珍品'
  );
}

function pillTemplatesForRealm(userId, realm) {
  const cult = ensureCultivation(getUserById(userId));
  const playerRealmId = cult.realmId ?? 0;
  const order = getConfig().cultivation?.realmOrder ?? [];
  const realmIdx = order.indexOf(realm.minPlayerRealm);
  const maxR = rarityIndex(realmMaxRarity(realm));

  return (getConfig().pills?.pills ?? []).filter((p) => {
    if (p.isFallback || p.deprecated) return false;
    const minRealm = p.minRealm ?? p.suggestRealm;
    if (minRealm) {
      const needIdx = order.indexOf(minRealm);
      if (needIdx > playerRealmId + 1) return false;
    }
    if (rarityIndex(p.rarity) > maxR + 1) return false;
    if (realmIdx >= 0 && p.rarity === '仙珍' && realmIdx < 3) return false;
    return true;
  });
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

/**
 * 秘境掉落：药材/火种/丹火 + 符合境界的装备模板 + 丹药模板
 */
export function rollRealmLootSpecs(realm, userId, opts = {}) {
  const { lootPool, lootRolls } = realm.baseRewards ?? {};
  const mult = Math.max(1, opts.nonExpMultiplier ?? 1);
  let rolls = randInt(lootRolls?.min ?? 1, lootRolls?.max ?? 2);
  if (mult > 1) {
    rolls += Math.max(1, Math.floor((mult - 1) * 2));
  }
  const specs = [];
  const seen = new Set();

  const add = (templateId, name, rarity, itemType) => {
    if (!templateId || seen.has(templateId)) return;
    seen.add(templateId);
    specs.push({ templateId, name, rarity, itemType });
  };

  for (let i = 0; i < rolls; i++) {
    const roll = Math.random();
    if (roll < 0.42 && lootPool?.length) {
      const picked = lootPool[Math.floor(Math.random() * lootPool.length)];
      const templateId = resolveLootTemplateId(picked);
      const tpl = findTemplate(templateId);
      if (tpl) add(templateId, tpl.name, tpl.rarity, tpl.itemType ?? tpl.type);
    } else if (roll < 0.68) {
      const tpl = pickRandomEquipmentTemplate(getUserById(userId), {
        maxRarity: realmMaxRarity(realm),
        allowOneRealmAbove: true,
      });
      if (tpl) add(tpl.id, tpl.name, tpl.rarity, '装备');
    } else {
      const pills = pillTemplatesForRealm(userId, realm);
      if (pills.length) {
        const p = pills[Math.floor(Math.random() * pills.length)];
        add(p.id, p.name, p.rarity, '丹药');
      }
    }
  }

  const equipPool = equipmentTemplatesForPlayer(userId, {
    maxRarity: realmMaxRarity(realm),
    allowOneRealmAbove: true,
  });
  if (!specs.some((s) => s.itemType === '装备') && equipPool.length && Math.random() < 0.35) {
    const tpl = equipPool[Math.floor(Math.random() * equipPool.length)];
    add(tpl.id, tpl.name, tpl.rarity, '装备');
  }

  return specs;
}
