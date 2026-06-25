import { getConfig } from '../config.js';

function progressionCfg() {
  return getConfig().spells?.spellProgression ?? {};
}

export function getSpellMaxLevel(spellDef) {
  return spellDef?.maxLevel ?? progressionCfg().maxLevel ?? 10;
}

/** 升至 targetLevel（2～max）或初次学习（1）的资源消耗 */
export function computeSpellLevelCost(spellDef, targetLevel) {
  const prog = progressionCfg();
  const growth = prog.costGrowthPerLevel ?? { contrib: 1.38, spiritStone: 1.42, exp: 1.32 };
  const floor = prog.floorCost ?? { contrib: 6, spiritStone: 40, exp: 30 };
  const base = spellDef.learnCost ?? {};
  const mult = Math.max(0, targetLevel - 1);

  const scale = (key) => {
    if (targetLevel <= 1) return base[key] ?? 0;
    const b = Math.max(base[key] ?? 0, floor[key] ?? 0);
    if (b <= 0) return 0;
    return Math.ceil(b * Math.pow(growth[key] ?? 1.35, mult));
  };

  return {
    contrib: scale('contrib'),
    spiritStone: scale('spiritStone'),
    exp: 0,
  };
}
