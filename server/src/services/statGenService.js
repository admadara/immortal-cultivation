import { getConfig } from '../config.js';
import { STAT_KEYS } from './characterStatsService.js';

function progressionCfg() {
  return getConfig().statProgression ?? {
    pointsPerLayer: 5,
    pointsPerRealm: 100,
    monster: { baseBudget: 20, useSameFormula: true },
  };
}

/** 从练气1层起累计应得自由属性点（不含起点） */
export function totalStatPointsForRealm(realmId, layer) {
  const { pointsPerLayer, pointsPerRealm } = progressionCfg();
  const rid = Math.max(0, realmId ?? 0);
  const lay = Math.max(1, layer ?? 1);
  return rid * pointsPerRealm + Math.max(0, lay - 1) * pointsPerLayer;
}

export function statPointBudgetForUnit(realmId, layer, { baseBudget } = {}) {
  const prog = progressionCfg();
  const extra = prog.monster?.useSameFormula
    ? totalStatPointsForRealm(realmId, layer)
    : 0;
  return (baseBudget ?? prog.monster?.baseBudget ?? 20) + extra;
}

/** 将 budget 随机分配到五维（可复现 seed） */
export function randomAllocateStatPoints(budget, rng = Math.random) {
  const keys = [...STAT_KEYS];
  const alloc = Object.fromEntries(keys.map((k) => [k, 0]));
  let left = Math.max(0, Math.floor(budget));
  while (left > 0) {
    const k = keys[Math.floor(rng() * keys.length)];
    alloc[k] += 1;
    left -= 1;
  }
  return alloc;
}

function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function generateStatsForRealm(realmId, layer, options = {}) {
  const cfg = getConfig().battleStats;
  const base = { ...cfg.base };
  const budget = statPointBudgetForUnit(realmId, layer, options);
  const rng =
    options.seed != null ? seededRng(options.seed) : options.rng ?? Math.random;
  const weights = options.weights;
  const alloc =
    weights && Object.keys(weights).length
      ? weightedAllocate(budget, weights, rng)
      : randomAllocateStatPoints(budget, rng);
  const stats = { ...base };
  for (const k of STAT_KEYS) {
    stats[k] = (stats[k] ?? 0) + (alloc[k] ?? 0);
  }
  return { stats, allocated: alloc, budget };
}

function weightedAllocate(budget, weights, rng) {
  const keys = STAT_KEYS.filter((k) => (weights[k] ?? 0) > 0);
  const use = keys.length ? keys : STAT_KEYS;
  const totalW = use.reduce((s, k) => s + (weights[k] ?? 1), 0);
  const alloc = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
  let left = Math.max(0, Math.floor(budget));
  while (left > 0) {
    let roll = rng() * totalW;
    for (const k of use) {
      roll -= weights[k] ?? 1;
      if (roll <= 0) {
        alloc[k] += 1;
        break;
      }
    }
    left -= 1;
  }
  return alloc;
}

export function realmLabel(realmId, layer) {
  const realms = getConfig().realms?.realms ?? [];
  const name = realms[realmId]?.name ?? '练气';
  return { realmId, layer, realmName: name, label: `${name} · 第 ${layer} 层` };
}
