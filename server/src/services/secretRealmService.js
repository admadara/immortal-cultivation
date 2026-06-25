import { getConfig } from '../config.js';
import { getUserById } from './userService.js';
import { addSpiritStones } from './userService.js';
import { deductStamina } from './staminaService.js';
import { createLootItem } from './itemService.js';
import { resolveLootTemplateId } from './spiritSeedLoot.js';
import { findTemplate } from './itemFactory.js';
import {
  ensureCultivation,
  meetsMinRealm,
  addExp,
  applyInjuryDebuff,
  getCultivation,
} from './cultivationService.js';

function secretConfig() {
  return getConfig().secretRealm;
}

function getRealm(realmId) {
  return secretConfig()?.realms?.find((r) => r.id === realmId) ?? null;
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pickWeighted(table) {
  const sum = table.reduce((s, e) => s + (e.weight ?? 0), 0);
  if (sum <= 0) return table[0];
  let r = Math.random() * sum;
  for (const entry of table) {
    r -= entry.weight ?? 0;
    if (r <= 0) return entry;
  }
  return table[table.length - 1];
}

function rollLoot(realm) {
  const { lootPool, lootRolls } = realm.baseRewards;
  const rolls = randInt(lootRolls.min, lootRolls.max);
  const items = [];
  for (let i = 0; i < rolls; i++) {
    const picked = lootPool[Math.floor(Math.random() * lootPool.length)];
    const templateId = resolveLootTemplateId(picked);
    const tpl = findTemplate(templateId);
    if (!tpl) continue;
    items.push({ templateId, name: tpl.name, rarity: tpl.rarity });
  }
  return items;
}

function resolveEncounter(encounter, userId) {
  switch (encounter.type) {
    case 'exp': {
      const amount = randInt(encounter.exp.min, encounter.exp.max);
      const r = addExp(userId, amount);
      return {
        type: 'exp',
        gained: amount,
        levelUps: r.levelUps ?? [],
      };
    }
    case 'injury': {
      const injury = applyInjuryDebuff(userId, {
        name: encounter.debuff,
        durationSec: encounter.durationSec ?? 3600,
        expPenaltyPercent: encounter.expPenaltyPercent ?? 0,
        rootPenalty: encounter.rootPenalty ?? 0,
      });
      return {
        type: 'injury',
        debuff: encounter.debuff,
        durationSec: encounter.durationSec,
        expPenaltyPercent: encounter.expPenaltyPercent ?? 0,
        rootPenalty: encounter.rootPenalty ?? 0,
        rootChanges: injury.rootChanges,
      };
    }
    case 'rare_drop': {
      const tpl = findTemplate(encounter.itemTemplateId);
      if (!tpl) return { type: 'rare_drop', error: 'TEMPLATE_NOT_FOUND' };
      const item = createLootItem(userId, encounter.itemTemplateId);
      return {
        type: 'rare_drop',
        item: {
          id: item.id,
          templateId: item.templateId,
          name: item.name,
          rarity: item.rarity,
        },
      };
    }
    case 'none':
    default:
      return { type: 'none' };
  }
}

export function listRealmsForUser(userId) {
  const userRow = getUserById(userId);
  const cult = ensureCultivation(userRow);
  return secretConfig().realms.map((r) => ({
    id: r.id,
    name: r.name,
    desc: r.desc ?? null,
    staminaCost: r.staminaCost,
    minPlayerRealm: r.minPlayerRealm,
    canEnter: meetsMinRealm(cult.realmId, r.minPlayerRealm),
    spiritStoneRange: r.baseRewards.spiritStone,
    lootRolls: r.baseRewards.lootRolls,
    lootPoolSize: r.baseRewards.lootPool?.length ?? 0,
  }));
}

export function exploreRealm(userId, realmId) {
  const realm = getRealm(realmId);
  if (!realm) throw new Error('REALM_NOT_FOUND');

  const userRow = getUserById(userId);
  const cult = ensureCultivation(userRow);
  if (!meetsMinRealm(cult.realmId, realm.minPlayerRealm)) {
    throw new Error('REALM_LOCKED');
  }

  const cost = realm.staminaCost ?? 0;
  if (!deductStamina(userId, cost)) throw new Error('NOT_ENOUGH_STAMINA');

  const spiritStone = randInt(
    realm.baseRewards.spiritStone.min,
    realm.baseRewards.spiritStone.max
  );
  addSpiritStones(userId, spiritStone);

  const lootSpecs = rollLoot(realm);
  const lootItems = [];
  for (const spec of lootSpecs) {
    const item = createLootItem(userId, spec.templateId);
    lootItems.push({
      id: item.id,
      templateId: item.templateId,
      name: item.name,
      rarity: item.rarity,
      type: item.type,
    });
  }

  const encounterEntry = pickWeighted(realm.encounters.table);
  const encounter = resolveEncounter(encounterEntry, userId);

  return {
    realm: { id: realm.id, name: realm.name },
    staminaSpent: cost,
    baseRewards: {
      spiritStone,
      loot: lootItems,
    },
    encounter,
    cultivation: getCultivation(userId),
  };
}
