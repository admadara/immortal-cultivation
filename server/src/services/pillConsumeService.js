import { getConfig } from '../config.js';
import { getItem, deleteItem } from './itemService.js';
import { getUserById } from './userService.js';
import {
  getCultivation,
  addExp,
  applyRootPerfection,
  applyAttrBuff,
  pruneExpiredBuffs,
  meetsMinRealm,
  meetsMinLayer,
  applyCombatStatBuff,
  saveCultivation,
  ensureCultivation,
} from './cultivationService.js';
import { restoreVitals } from './combatVitalsService.js';
import { ATTRS } from '../config.js';
import { computePillBaseExp } from './pillExpCalc.js';
import { applyCraftBonusesToExp, mergeRootExtraDelta } from './pillCraftBonus.js';

function getPillDef(templateId) {
  return getConfig().pills.pills.find((p) => p.id === templateId);
}

export function consumePill(userId, itemId) {
  const item = getItem(itemId, userId);
  if (!item) throw new Error('ITEM_NOT_FOUND');
  if (item.type !== '丹药') throw new Error('NOT_A_PILL');

  const pillDef = getPillDef(item.templateId);
  if (!pillDef) throw new Error('PILL_DEF_NOT_FOUND');

  const userRow = getUserById(userId);
  let cult = ensureCultivation(userRow);

  const minRealm = pillDef.minRealm ?? pillDef.suggestRealm;
  if (!meetsMinRealm(cult.realmId, minRealm)) {
    throw new Error('REALM_TOO_LOW');
  }
  if (pillDef.minLayer && !meetsMinLayer(cult, pillDef.minLayer)) {
    throw new Error('LAYER_TOO_LOW');
  }

  const craftBonuses = item.meta?.craftBonuses ?? [];
  pruneExpiredBuffs(cult.buffs);
  const effectsApplied = [];

  for (const effect of pillDef.effects ?? []) {
    switch (effect.type) {
      case 'exp': {
        const base = computePillBaseExp(effect, pillDef, item);
        const { total, craftExtra } = applyCraftBonusesToExp(base, craftBonuses);
        const r = addExp(userId, total);
        cult = r.cultivation;
        effectsApplied.push({
          type: 'exp',
          gained: total,
          base,
          craftBonus: craftExtra,
          levelUps: r.levelUps,
        });
        break;
      }
      case 'root_perfection': {
        const merged = mergeRootExtraDelta(craftBonuses, effect);
        const changes = applyRootPerfection(cult.roots, merged);
        effectsApplied.push({ type: 'root_perfection', changes, craftMerged: merged !== effect });
        break;
      }
      case 'attr': {
        applyAttrBuff(cult.buffs, effect, effect.durationSec ?? 3600);
        effectsApplied.push({ type: 'attr', attrs: { ...effect }, durationSec: effect.durationSec });
        break;
      }
      case 'attr_random': {
        const attr = ATTRS[Math.floor(Math.random() * ATTRS.length)];
        const fake = { type: 'attr', [attr]: effect.delta ?? 1, durationSec: 3600 };
        applyAttrBuff(cult.buffs, fake, 3600);
        effectsApplied.push({ type: 'attr_random', attr, delta: effect.delta });
        break;
      }
      case 'heal_hp': {
        const r = restoreVitals(userId, { hpPct: effect.percent ?? 0, hpFlat: effect.flat ?? 0 });
        effectsApplied.push({ type: 'heal_hp', hp: r.hp, maxHp: r.maxHp });
        break;
      }
      case 'heal_mp': {
        const r = restoreVitals(userId, { mpPct: effect.percent ?? 0, mpFlat: effect.flat ?? 0 });
        effectsApplied.push({ type: 'heal_mp', mp: r.mp, maxMp: r.maxMp });
        break;
      }
      case 'heal_both': {
        const r = restoreVitals(userId, {
          hpPct: effect.hpPercent ?? effect.percent ?? 0,
          mpPct: effect.mpPercent ?? effect.percent ?? 0,
          hpFlat: effect.hpFlat ?? effect.flat ?? 0,
          mpFlat: effect.mpFlat ?? 0,
        });
        effectsApplied.push({
          type: 'heal_both',
          hp: r.hp,
          maxHp: r.maxHp,
          mp: r.mp,
          maxMp: r.maxMp,
        });
        break;
      }
      case 'combat_stat': {
        if (!meetsMinLayer(cult, effect.minLayer ?? pillDef.minLayer ?? 2)) {
          throw new Error('LAYER_TOO_LOW');
        }
        applyCombatStatBuff(cult.buffs, effect, effect.durationSec ?? 3600);
        effectsApplied.push({
          type: 'combat_stat',
          stats: { 力量: effect.力量, 耐力: effect.耐力, 敏捷: effect.敏捷, 灵力: effect.灵力, 精神: effect.精神 },
          durationSec: effect.durationSec ?? 3600,
        });
        break;
      }
      case 'clear_flag':
      case 'buff':
        effectsApplied.push({ type: effect.type, note: '暂未实现，已跳过' });
        break;
      default:
        effectsApplied.push({ type: effect.type, note: '未知效果' });
    }
  }

  saveCultivation(userId, {
    realmId: cult.realmId,
    layer: cult.layer,
    exp: cult.exp,
    roots: cult.roots,
    buffs: cult.buffs,
  });

  deleteItem(itemId, userId);

  return {
    pillId: pillDef.id,
    pillName: pillDef.name,
    effectsApplied,
    cultivation: getCultivation(userId),
  };
}
