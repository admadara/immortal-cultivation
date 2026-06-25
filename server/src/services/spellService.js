import { getDb } from '../db/index.js';
import { getConfig } from '../config.js';
import { deductSpiritStones } from './spiritStoneService.js';
import { deductExp, getCultivation } from './cultivationService.js';
import {
  getEffectiveSpellLevel,
  resolveSpellCombatStats,
} from './equipmentService.js';
import {
  computeSpellLevelCost,
  getSpellMaxLevel,
} from './spellProgression.js';
import { spellDetailBundle } from './spellDetail.js';
import { buildBattleStats } from './battleStatsService.js';
import { getUserById } from './userService.js';

export function getSpellDef(spellId) {
  return getConfig().spells.spells.find((s) => s.id === spellId) ?? null;
}

/** 无 sectIds 表示三派均可学；有则仅列出门派可学；妖兽专属技能不可在宗门学习 */
export function spellAvailableToSect(def, sectId) {
  if (!sectId || !def) return false;
  if (def.id?.startsWith('pet_') || def.id?.startsWith('spell_monster_')) return false;
  const ids = def.sectIds;
  if (!ids || ids.length === 0) return true;
  return ids.includes(sectId);
}

export function listUserSpells(userId) {
  const rows = getDb()
    .prepare('SELECT spell_id, level FROM user_spells WHERE user_id = ?')
    .all(userId);
  const userRow = getUserById(userId);
  const battleStats = userRow ? buildBattleStats(userRow) : null;
  return rows.map((r) => {
    const def = getSpellDef(r.spell_id);
    const baseLevel = r.level;
    const effectiveLevel = getEffectiveSpellLevel(userId, r.spell_id, baseLevel);
    const equipBonus = effectiveLevel - baseLevel;
    const combat = def ? resolveSpellCombatStats(def, effectiveLevel) : null;
    const maxLevel = def ? getSpellMaxLevel(def) : 10;
    const nextLevel = Math.min(maxLevel, baseLevel + 1);
    const nextCost =
      def && baseLevel < maxLevel ? computeSpellLevelCost(def, nextLevel) : null;
    const detail = def
      ? spellDetailBundle(def, effectiveLevel, baseLevel < maxLevel ? nextLevel : null, battleStats)
      : null;
    return {
      spellId: r.spell_id,
      level: baseLevel,
      maxLevel,
      effectiveLevel,
      equipLevelBonus: equipBonus,
      nextLevel: baseLevel < maxLevel ? nextLevel : null,
      nextUpgradeCost: nextCost,
      name: def?.name ?? r.spell_id,
      school: def?.school,
      scalingStat: def?.scalingStat,
      mpCost: combat?.mpCost ?? def?.mpCost ?? 0,
      power: combat?.power ?? def?.power,
      hitRate: combat?.hitRate ?? def?.hitRate,
      effect: def?.effect,
      buffStat: combat?.buffStat ?? def?.buffStat,
      buffAmount: combat?.buffAmount,
      healRatio: combat?.healRatio ?? def?.healRatio,
      shieldRatio: def?.shieldRatio,
      desc: def?.desc,
      passive: !!def?.passive,
      currentEffect: detail?.currentEffect,
      nextLevelEffect: detail?.nextLevelEffect,
      detail,
    };
  });
}

export function getSpellForCombat(userId, spellId) {
  const def = getSpellDef(spellId);
  if (!def) return null;
  const row = getDb()
    .prepare('SELECT level FROM user_spells WHERE user_id = ? AND spell_id = ?')
    .get(userId, spellId);
  const baseLevel = row?.level ?? 1;
  const effectiveLevel = getEffectiveSpellLevel(userId, spellId, baseLevel);
  return resolveSpellCombatStats(def, effectiveLevel);
}

export function hasSpell(userId, spellId) {
  return !!getDb()
    .prepare('SELECT 1 FROM user_spells WHERE user_id = ? AND spell_id = ?')
    .get(userId, spellId);
}

export function grantSpell(userId, spellId) {
  if (!getSpellDef(spellId)) throw new Error('SPELL_NOT_FOUND');
  getDb()
    .prepare(
      `INSERT INTO user_spells (user_id, spell_id, level) VALUES (?, ?, 1)
       ON CONFLICT(user_id, spell_id) DO NOTHING`
    )
    .run(userId, spellId);
}

function paySpellLevelCost(userId, sectMember, cost) {
  if ((cost.contrib ?? 0) > (sectMember.contrib ?? 0)) {
    throw new Error('NOT_ENOUGH_CONTRIB');
  }
  if (cost.spiritStone && !deductSpiritStones(userId, cost.spiritStone)) {
    throw new Error('NOT_ENOUGH_SPIRIT_STONES');
  }
  if (cost.exp) {
    const cult = getCultivation(userId);
    if ((cult?.exp ?? 0) < cost.exp) throw new Error('NOT_ENOUGH_EXP');
    deductExp(userId, cost.exp);
  }
  if (cost.contrib) {
    sectMember.contrib -= cost.contrib;
  }
}

export function learnSpell(userId, spellId, sectMember) {
  const def = getSpellDef(spellId);
  if (!def) throw new Error('SPELL_NOT_FOUND');
  if (hasSpell(userId, spellId)) throw new Error('ALREADY_LEARNED');
  if (!sectMember) throw new Error('NOT_IN_SECT');
  if (!spellAvailableToSect(def, sectMember.sectId)) throw new Error('SPELL_NOT_IN_SECT');

  const cost = computeSpellLevelCost(def, 1);
  paySpellLevelCost(userId, sectMember, cost);
  grantSpell(userId, spellId);
  return { def, level: 1, expSpent: cost.exp ?? 0 };
}

export function upgradeSpell(userId, spellId, sectMember) {
  const def = getSpellDef(spellId);
  if (!def) throw new Error('SPELL_NOT_FOUND');
  if (!sectMember) throw new Error('NOT_IN_SECT');
  if (!hasSpell(userId, spellId)) throw new Error('NOT_LEARNED');

  const row = getDb()
    .prepare('SELECT level FROM user_spells WHERE user_id = ? AND spell_id = ?')
    .get(userId, spellId);
  const level = row?.level ?? 1;
  const maxLevel = getSpellMaxLevel(def);
  if (level >= maxLevel) throw new Error('SPELL_MAX_LEVEL');

  const nextLevel = level + 1;
  const cost = computeSpellLevelCost(def, nextLevel);
  paySpellLevelCost(userId, sectMember, cost);

  getDb()
    .prepare('UPDATE user_spells SET level = ? WHERE user_id = ? AND spell_id = ?')
    .run(nextLevel, userId, spellId);

  return { def, level: nextLevel, expSpent: cost.exp ?? 0 };
}

export function previewSpellCatalogForSect(sectId, userId = null) {
  const { spells } = getConfig().spells;
  const userRow = userId ? getUserById(userId) : null;
  const battleStats = userRow ? buildBattleStats(userRow) : null;
  return spells
    .filter((def) => spellAvailableToSect(def, sectId))
    .map((def) => {
    const maxLevel = getSpellMaxLevel(def);
    const learnPreview = computeSpellLevelCost(def, 1);
    const upgradePreview =
      maxLevel > 1 ? computeSpellLevelCost(def, 2) : null;
      const detail = spellDetailBundle(def, 1, maxLevel > 1 ? 2 : null, battleStats);
      return {
        ...def,
        maxLevel,
        learnPreview,
        upgradePreview,
        detail,
        learnDetail: detail,
        upgradeDetail:
          maxLevel > 1 ? spellDetailBundle(def, 2, 3) : null,
      };
    });
}
