import { STAT_KEYS, getDerivedCombat } from './characterStatsService.js';
import { getConfig } from '../config.js';

export function extractBaseStats(stats) {
  const base = {};
  for (const k of STAT_KEYS) {
    base[k] = stats[k] ?? 0;
  }
  return base;
}

export function refreshUnitCombatStats(unit) {
  const base = unit.baseStats ?? extractBaseStats(unit.stats);
  const buffs = unit.combatStatBuffs ?? {};
  const merged = { ...base };
  for (const k of STAT_KEYS) {
    merged[k] = (base[k] ?? 0) + (buffs[k] ?? 0);
  }
  const oldMaxHp = unit.maxHp;
  const oldMaxMp = unit.maxMp;
  const derived = getDerivedCombat(merged);
  unit.stats = { ...merged, ...derived };
  unit.maxHp = derived.maxHp;
  unit.maxMp = derived.maxMp;
  if (unit.maxHp > oldMaxHp) {
    unit.hp = Math.min(unit.maxHp, unit.hp + (unit.maxHp - oldMaxHp));
  }
  if (unit.maxMp > oldMaxMp) {
    unit.mp = Math.min(unit.maxMp, unit.mp + (unit.maxMp - oldMaxMp));
  }
}

export function initUnitCombatBuffs(unit) {
  unit.baseStats = extractBaseStats(unit.stats);
  unit.combatStatBuffs = unit.combatStatBuffs ?? {};
  refreshUnitCombatStats(unit);
}

export function applyStatBuffSpell(actor, spell) {
  const isAll = spell.effect === 'buff_stat_all';
  if (spell.effect !== 'buff_stat' && !isAll) {
    return { ok: false, message: '无效增益术' };
  }
  if (!isAll && !spell.buffStat) {
    return { ok: false, message: '无效增益术' };
  }
  const capCfg = getConfig().spells?.combatBuffCap ?? {};
  const amount = spell.buffAmount ?? spell.buffBase ?? 2;
  if (!actor.combatStatBuffs) actor.combatStatBuffs = {};
  const keys = isAll ? STAT_KEYS : [spell.buffStat];
  const gainedLines = [];
  for (const k of keys) {
    const cap = capCfg[k] ?? 30;
    const prev = actor.combatStatBuffs[k] ?? 0;
    actor.combatStatBuffs[k] = Math.min(cap, prev + amount);
    const g = actor.combatStatBuffs[k] - prev;
    if (g > 0) gainedLines.push(`${k}+${g}`);
  }
  refreshUnitCombatStats(actor);
  return {
    ok: true,
    stat: isAll ? '五维' : spell.buffStat,
    gainedText: gainedLines.join('、'),
  };
}

export function formatActiveBuffs(unit) {
  const buffs = unit.combatStatBuffs ?? {};
  return STAT_KEYS.filter((k) => (buffs[k] ?? 0) > 0).map((k) => `${k}+${buffs[k]}`);
}
