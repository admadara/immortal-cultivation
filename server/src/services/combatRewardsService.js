import { getConfig } from '../config.js';
import { addSpiritStones } from './userService.js';
import { createLootItem } from './itemService.js';
import { grantEquipment } from './equipmentService.js';
import { createEggItem } from './petService.js';

function encounterDef(id) {
  return getConfig().combat.encounters[id];
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function rollCombatDrops(encounterId) {
  const enc = encounterDef(encounterId);
  if (!enc?.drops) return [];
  const drops = [];
  const d = enc.drops;

  if (d.spiritStones) {
    const [a, b] = d.spiritStones;
    drops.push({ kind: 'spirit_stones', amount: randInt(a, b) });
  }

  for (const entry of d.materials ?? []) {
    if (Math.random() < (entry.chance ?? 1)) {
      drops.push({
        kind: entry.kind === 'egg' ? 'egg' : 'item',
        templateId: entry.templateId,
        name: entry.name,
        rarity: entry.rarity,
      });
    }
  }
  return drops;
}

/** 试炼场等来源不发放战斗掉落 */
export const COMBAT_SOURCES_NO_REWARDS = new Set(['training', 'free']);

export function grantsCombatVictoryRewards(source) {
  return source && !COMBAT_SOURCES_NO_REWARDS.has(source);
}

export function grantCombatVictoryRewards(userId, session) {
  if (!grantsCombatVictoryRewards(session.source)) {
    return { drops: [], spiritStones: 0, trainingOnly: true };
  }
  if (session.result?.outcome !== 'win') return { drops: [], spiritStones: 0 };

  const allDrops = [];
  let spiritTotal = 0;
  const seenEnc = new Set();

  for (const enemy of session.enemies ?? []) {
    const eid = enemy.encounterId;
    if (!eid || seenEnc.has(eid)) continue;
    seenEnc.add(eid);
    const rolled = rollCombatDrops(eid);
    for (const drop of rolled) {
      if (drop.kind === 'spirit_stones') {
        spiritTotal += drop.amount;
        allDrops.push(drop);
      } else if (drop.kind === 'egg') {
        const item = createEggItem(userId, drop.templateId);
        allDrops.push({ kind: 'egg', item, templateId: drop.templateId });
      } else if (drop.kind === 'equipment') {
        const item = grantEquipment(userId, drop.templateId);
        allDrops.push({ kind: 'equipment', item, templateId: drop.templateId });
      } else {
        const item = createLootItem(userId, drop.templateId);
        allDrops.push({ kind: 'item', item, templateId: drop.templateId });
      }
    }
  }

  if (spiritTotal > 0) addSpiritStones(userId, spiritTotal);

  return { drops: allDrops, spiritStones: spiritTotal };
}
