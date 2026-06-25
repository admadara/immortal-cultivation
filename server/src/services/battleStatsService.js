import { getDb } from '../db/index.js';
import { getConfig } from '../config.js';
import { computeStats, getDerivedCombat, STAT_KEYS } from './characterStatsService.js';
import {
  getEquipmentBonuses,
  getEffectiveSpellLevel,
  resolveSpellCombatStats,
} from './equipmentService.js';
import { ensureCultivation, pruneExpiredBuffs } from './cultivationService.js';
import { getSpellDef } from './spellService.js';

function configBase() {
  return getConfig().battleStats.base;
}

function applyCombatStatBuffs(merged, cult) {
  const list = cult.buffs?.combat_stats;
  if (!Array.isArray(list)) return;
  const now = Date.now();
  for (const b of list) {
    if (b.expiresAt && new Date(b.expiresAt).getTime() < now) continue;
    for (const k of STAT_KEYS) {
      if (b[k]) merged[k] = (merged[k] ?? 0) + b[k];
    }
  }
}

/** 宗门被动术法（passive: true）常驻五维加成（勿调用 listUserSpells，避免与 buildBattleStats 互递归） */
function getSectPassiveBonuses(userId) {
  const bonuses = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
  const sources = [];
  const rows = getDb()
    .prepare('SELECT spell_id, level FROM user_spells WHERE user_id = ?')
    .all(userId);
  for (const row of rows) {
    const def = getSpellDef(row.spell_id);
    if (!def?.passive) continue;
    if (def.effect !== 'buff_stat' && def.effect !== 'buff_stat_all') continue;
    const effectiveLevel = getEffectiveSpellLevel(userId, row.spell_id, row.level);
    const combat = resolveSpellCombatStats(def, effectiveLevel);
    const amount = combat.buffAmount ?? def.buffBase ?? 0;
    if (def.effect === 'buff_stat_all') {
      for (const k of STAT_KEYS) {
        bonuses[k] += amount;
      }
      sources.push({ spellId: def.id, name: def.name, stat: '五维', amount });
    } else if (def.buffStat) {
      bonuses[def.buffStat] += amount;
      sources.push({
        spellId: def.id,
        name: def.name,
        stat: def.buffStat,
        amount,
      });
    }
  }
  return { bonuses, sources };
}

export function buildBattleStats(userRow) {
  const baseCfg = configBase();
  const fromAlloc = computeStats(userRow);
  const { statBonus } = getEquipmentBonuses(userRow.id);
  const { bonuses: sectBonus, sources: sectSources } = getSectPassiveBonuses(userRow.id);
  const merged = { ...fromAlloc };
  const breakdown = {};

  for (const k of STAT_KEYS) {
    const alloc = (fromAlloc[k] ?? 0) - (baseCfg[k] ?? 0);
    let v = (baseCfg[k] ?? 0) + alloc;
    if (sectBonus[k]) v += sectBonus[k];
    if (statBonus[k]) v += statBonus[k];
    merged[k] = v;
    breakdown[k] = {
      base: baseCfg[k] ?? 0,
      allocated: alloc,
      sect: sectBonus[k] ?? 0,
      equip: statBonus[k] ?? 0,
      buff: 0,
      total: v,
    };
  }

  const cult = ensureCultivation(userRow);
  pruneExpiredBuffs(cult.buffs);
  applyCombatStatBuffs(merged, cult);
  for (const k of STAT_KEYS) {
    let buffAdd = 0;
    const list = cult.buffs?.combat_stats;
    if (Array.isArray(list)) {
      const now = Date.now();
      for (const entry of list) {
        if (entry.expiresAt && new Date(entry.expiresAt).getTime() < now) continue;
        if (entry[k]) buffAdd += entry[k];
      }
    }
    if (buffAdd) merged[k] = (merged[k] ?? 0) + buffAdd;
    breakdown[k].buff = buffAdd;
    breakdown[k].total = merged[k] ?? 0;
  }

  const derived = getDerivedCombat(merged);
  return {
    ...merged,
    ...derived,
    equipmentBonus: statBonus,
    sectBonus,
    sectSources,
    breakdown,
  };
}
