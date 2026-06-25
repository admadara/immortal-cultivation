import { getConfig } from '../config.js';
import { getSpellDef, hasSpell } from './spellService.js';
import { getItem, deleteItem } from './itemService.js';

function livingEnemies(session) {
  return session.enemies.filter((u) => u.alive);
}

function livingParty(session) {
  return session.party.filter((u) => u.alive);
}

function getPillDef(templateId) {
  return getConfig().pills.pills.find((p) => p.id === templateId);
}

function actorMayUseSpell(actor, spellId) {
  if (!spellId || !getSpellDef(spellId)) return false;
  if (!actor.skills?.includes(spellId)) return false;
  if (actor.type === 'player' && actor.ownerId) {
    return hasSpell(actor.ownerId, spellId);
  }
  return true;
}

function pickTarget(session, actor, targetId) {
  const pool = actor.side === 'party' ? livingEnemies(session) : livingParty(session);
  const target = pool.find((t) => t.unitId === targetId);
  if (!target) throw new Error('INVALID_TARGET');
  return target;
}

function resolveCombatItemHeal(actor, itemId, userId) {
  const item = getItem(itemId, userId);
  if (!item || item.type !== '丹药') throw new Error('INVALID_COMBAT_ITEM');
  const def = getPillDef(item.templateId);
  if (!def?.effects?.length) throw new Error('INVALID_COMBAT_ITEM');

  let heal = 0;
  let mpHeal = 0;
  for (const eff of def.effects) {
    if (eff.type === 'heal_hp') {
      const flat = eff.flat ?? 0;
      const pct = eff.percent ?? 0;
      heal += flat + (pct > 0 ? Math.max(1, Math.floor(actor.maxHp * pct)) : 0);
    } else if (eff.type === 'heal_both') {
      const hpFlat = eff.hpFlat ?? eff.flat ?? 0;
      const mpFlat = eff.mpFlat ?? 0;
      const hpPct = eff.hpPercent ?? eff.percent ?? 0;
      const mpPct = eff.mpPercent ?? eff.percent ?? 0;
      heal += hpFlat + (hpPct > 0 ? Math.max(1, Math.floor(actor.maxHp * hpPct)) : 0);
      mpHeal += mpFlat + (mpPct > 0 ? Math.max(1, Math.floor(actor.maxMp * mpPct)) : 0);
    } else if (eff.type === 'heal_mp') {
      const flat = eff.flat ?? 0;
      const pct = eff.percent ?? 0;
      mpHeal += flat + (pct > 0 ? Math.max(1, Math.floor(actor.maxMp * pct)) : 0);
    }
  }
  if (heal <= 0 && mpHeal <= 0) throw new Error('ITEM_NOT_USABLE_IN_COMBAT');

  deleteItem(itemId, userId);
  return { type: 'item', itemId, heal, mpHeal, itemName: item.name };
}

/**
 * 校验并规范化客户端战斗指令（不信任客户端数值）
 */
export function validateCombatAction(session, actor, rawAction, userId) {
  const action = rawAction && typeof rawAction === 'object' ? rawAction : {};
  const type = action.type;

  if (type === 'defend') {
    return { type: 'defend' };
  }

  if (type === 'attack') {
    pickTarget(session, actor, action.targetId);
    return { type: 'attack', targetId: action.targetId };
  }

  if (type === 'spell') {
    const spellId = action.spellId;
    if (!actorMayUseSpell(actor, spellId)) throw new Error('INVALID_SPELL');
    const def = getSpellDef(spellId);
    const isSelfBuff =
      def?.effect === 'buff_stat' ||
      def?.effect === 'buff_stat_all' ||
      def?.effect === 'shield' ||
      def?.effect === 'heal';
    if (isSelfBuff) {
      return { type: 'spell', spellId, targetId: actor.unitId };
    }
    pickTarget(session, actor, action.targetId);
    return { type: 'spell', spellId, targetId: action.targetId };
  }

  if (type === 'item') {
    if (!action.itemId) throw new Error('ITEM_REQUIRED');
    return resolveCombatItemHeal(actor, action.itemId, userId);
  }

  throw new Error('INVALID_ACTION');
}

/** 自动战斗：尝试复用上回合指令，目标死亡时自动改选 */
export function resolveRepeatAction(session, actor, lastAction, userId) {
  if (!lastAction?.type) return { ok: false, reason: 'NO_LAST_ACTION' };
  try {
    if (lastAction.type === 'defend') {
      return { ok: true, action: { type: 'defend' } };
    }
    if (lastAction.type === 'attack') {
      const pool = livingEnemies(session);
      if (!pool.length) return { ok: false, reason: 'NO_TARGET' };
      let targetId = lastAction.targetId;
      if (!pool.some((t) => t.unitId === targetId)) targetId = pool[0].unitId;
      return { ok: true, action: { type: 'attack', targetId } };
    }
    if (lastAction.type === 'spell') {
      const spellId = lastAction.spellId;
      if (!actorMayUseSpell(actor, spellId)) return { ok: false, reason: 'INVALID_SPELL' };
      const def = getSpellDef(spellId);
      const mpNeed = def?.mpCost ?? 0;
      if ((actor.mp ?? 0) < mpNeed) return { ok: false, reason: 'NO_MP' };
      const isSelf =
        def?.effect === 'buff_stat' ||
        def?.effect === 'buff_stat_all' ||
        def?.effect === 'shield' ||
        def?.effect === 'heal';
      if (isSelf) {
        return { ok: true, action: { type: 'spell', spellId, targetId: actor.unitId } };
      }
      const pool = livingEnemies(session);
      if (!pool.length) return { ok: false, reason: 'NO_TARGET' };
      let targetId = lastAction.targetId;
      if (!pool.some((t) => t.unitId === targetId)) targetId = pool[0].unitId;
      const action = validateCombatAction(
        session,
        actor,
        { type: 'spell', spellId, targetId },
        userId
      );
      return { ok: true, action };
    }
    return { ok: false, reason: 'UNSUPPORTED_ACTION' };
  } catch (e) {
    return { ok: false, reason: e.message || 'INVALID' };
  }
}
