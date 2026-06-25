import { getDb } from '../db/index.js';
import { getConfig } from '../config.js';
import { ensureCultivation } from './cultivationService.js';
import { totalStatPointsForRealm } from './statGenService.js';

export const STAT_KEYS = ['力量', '耐力', '敏捷', '灵力', '精神'];

function evalDerived(expr, stats) {
  let s = expr;
  for (const k of STAT_KEYS) {
    s = s.replaceAll(k, String(stats[k] ?? 0));
  }
  // eslint-disable-next-line no-new-func
  return Math.floor(Function(`"use strict"; return (${s})`)());
}

export function defaultStats() {
  return { ...getConfig().battleStats.base };
}

export function emptyAllocationStore() {
  return {
    allocated: Object.fromEntries(STAT_KEYS.map((k) => [k, 0])),
    unspent: 0,
  };
}

export function parseAllocationStore(userRow) {
  if (!userRow?.stats_json) return emptyAllocationStore();
  try {
    const j = JSON.parse(userRow.stats_json);
    if (j && typeof j === 'object' && j.allocated && typeof j.unspent === 'number') {
      const allocated = { ...Object.fromEntries(STAT_KEYS.map((k) => [k, 0])), ...j.allocated };
      return { allocated, unspent: Math.max(0, j.unspent) };
    }
    const base = defaultStats();
    const allocated = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
    let legacySum = 0;
    for (const k of STAT_KEYS) {
      if (typeof j[k] === 'number') {
        allocated[k] = Math.max(0, Math.floor(j[k]) - (base[k] ?? 0));
        legacySum += allocated[k];
      }
    }
    const cult = ensureCultivation(userRow);
    const earned = totalStatPointsForRealm(cult.realmId, cult.layer);
    return { allocated, unspent: Math.max(0, earned - legacySum) };
  } catch {
    return emptyAllocationStore();
  }
}

export function saveAllocationStore(userId, store) {
  getDb()
    .prepare('UPDATE users SET stats_json = ? WHERE id = ?')
    .run(JSON.stringify(store), userId);
}

/** 按当前境界同步未分配属性点 */
export function syncUnspentPoints(userId) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) return null;
  const cult = ensureCultivation(row);
  const store = parseAllocationStore(row);
  const earned = totalStatPointsForRealm(cult.realmId, cult.layer);
  const spent = STAT_KEYS.reduce((s, k) => s + (store.allocated[k] ?? 0), 0);
  store.unspent = Math.max(0, earned - spent);
  saveAllocationStore(userId, store);
  return store;
}

export function computeStats(userRow) {
  const store = parseAllocationStore(userRow);
  const base = defaultStats();
  const stats = { ...base };
  for (const k of STAT_KEYS) {
    stats[k] = (base[k] ?? 0) + (store.allocated[k] ?? 0);
  }
  return stats;
}

export function getAllocationView(userRow) {
  syncUnspentPoints(userRow.id);
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userRow.id);
  return parseAllocationStore(row);
}

export function allocateStatPoints(userId, deltas) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) throw new Error('USER_NOT_FOUND');
  syncUnspentPoints(userId);
  const fresh = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const store = parseAllocationStore(fresh);
  let cost = 0;
  for (const k of STAT_KEYS) {
    const d = deltas[k];
    if (d == null || d === 0) continue;
    if (d < 0) throw new Error('INVALID_ALLOCATION');
    cost += d;
    store.allocated[k] = (store.allocated[k] ?? 0) + d;
  }
  if (cost > store.unspent) throw new Error('NOT_ENOUGH_STAT_POINTS');
  store.unspent -= cost;
  saveAllocationStore(userId, store);
  return store;
}

/** @deprecated 使用 saveAllocationStore */
export function saveStats(userId, stats) {
  if (stats?.allocated) {
    saveAllocationStore(userId, stats);
    return;
  }
  saveAllocationStore(userId, emptyAllocationStore());
}

export function getDerivedCombat(stats) {
  const d = getConfig().battleStats.derived;
  return {
    maxHp: evalDerived(d.maxHp, stats),
    maxMp: evalDerived(d.maxMp, stats),
    bodyResist: evalDerived(d.bodyResist, stats),
    arcaneResist: evalDerived(d.arcaneResist, stats),
    hitBonus: evalDerived(d.hitBonus, stats),
    dodge: evalDerived(d.dodge, stats),
  };
}
