import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import { getUserById } from './userService.js';
import { normalizePortrait } from './portraitService.js';
import { getDerivedCombat } from './characterStatsService.js';
import { buildBattleStats } from './battleStatsService.js';
import { getSpellDef, getSpellForCombat } from './spellService.js';
import { listUserSpells, grantSpell } from './spellService.js';
import { getPet, petCombatStats } from './petService.js';
import { tryCapturePet } from './petService.js';
import {
  getVitals,
  syncVitalsFromCombatSession,
  saveVitals,
} from './combatVitalsService.js';
import {
  grantCombatVictoryRewards,
  grantsCombatVictoryRewards,
  COMBAT_SOURCES_NO_REWARDS,
} from './combatRewardsService.js';
import {
  initUnitCombatBuffs,
  applyStatBuffSpell,
  formatActiveBuffs,
} from './combatBuffs.js';
import { generateStatsForRealm, realmLabel } from './statGenService.js';
import { assignEnemyFormation, assignPartyFormation } from './combatFormation.js';
import { validateCombatAction, resolveRepeatAction } from './combatActionValidate.js';
import {
  assertExpeditionCombatStart,
  bindExpeditionCombatSession,
  clearExpeditionActiveCombat,
} from './secretRealmExpeditionService.js';

function randId(prefix) {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
}

function encounterDef(id) {
  return getConfig().combat.encounters[id];
}

function hashSeed(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

/** 宗门任务等：敌人层数不超过玩家层数 + 配置偏移 */
export function cappedEnemyRealmLayer(enc, playerLayer) {
  const encLayer = enc.realmLayer ?? 1;
  const over =
    getConfig().sect?.combatMaxEnemyLayerOverPlayer ?? 2;
  const cap = Math.max(1, (playerLayer ?? 1) + over);
  return Math.max(1, Math.min(encLayer, cap));
}

function shouldPersistCombatVitals(source) {
  return !COMBAT_SOURCES_NO_REWARDS.has(source ?? '');
}

function applyDefeatHpFloor(userId) {
  const pct = getConfig().combat?.defeatHpRestorePct ?? 0.15;
  if (pct <= 0) return;
  const row = getUserById(userId);
  const v = getVitals(row);
  const floorHp = Math.max(1, Math.floor(v.maxHp * pct));
  if (v.hp < floorHp) saveVitals(userId, floorHp, v.mp);
}

function syncCombatVitalsToUser(userId, session) {
  if (!shouldPersistCombatVitals(session.source)) return;
  syncVitalsFromCombatSession(userId, session);
}

function buildEnemyUnit(encId, index, opts = {}) {
  const enc = encounterDef(encId);
  if (!enc) throw new Error('ENCOUNTER_NOT_FOUND');
  const realmId = enc.realmId ?? 0;
  let realmLayer = enc.realmLayer ?? 1;
  if (opts.realmLayerOverride != null) {
    realmLayer = opts.realmLayerOverride;
  } else if (opts.capToPlayer && opts.userId) {
    const user = getUserById(opts.userId);
    realmLayer = cappedEnemyRealmLayer(enc, user.realm_layer ?? 1);
  }
  const { stats } = generateStatsForRealm(realmId, realmLayer, {
    seed: hashSeed(`${encId}_${index}`),
    weights: enc.statWeights,
  });
  const derived = { ...stats, ...getDerivedCombat(stats) };
  const maxHp = derived.maxHp;
  const rl = realmLabel(realmId, realmLayer);
  return {
    unitId: `e_${index}`,
    side: 'enemy',
    type: 'monster',
    encounterId: encId,
    name: enc.name,
    portrait: enc.portrait ?? '妖',
    realmId,
    realmLayer,
    realmName: rl.realmName,
    realmLabel: rl.label,
    level: realmLayer,
    hp: maxHp,
    maxHp,
    mp: derived.maxMp,
    maxMp: derived.maxMp,
    stats: derived,
    skills: enc.skills ?? ['spell_body_strike'],
    trait: enc.trait ?? null,
    captureSpeciesId: enc.captureSpeciesId ?? null,
    alive: true,
    isPlayer: false,
  };
}

/** 宗门战斗任务：预生成敌人模板（与实战同层数上限、同 seed） */
export function buildSectCombatPreview(userId, taskDef) {
  const encId = taskDef.encounterId;
  const count = Math.max(1, taskDef.enemyCount ?? 1);
  const enc = encounterDef(encId);
  if (!enc) return null;
  const enemies = [];
  for (let i = 0; i < count; i++) {
    const u = buildEnemyUnit(encId, i, { userId, capToPlayer: true });
    enemies.push({
      unitId: u.unitId,
      name: u.name,
      portrait: u.portrait,
      realmLabel: u.realmLabel,
      realmLayer: u.realmLayer,
      level: u.level,
      maxHp: u.maxHp,
      maxMp: u.maxMp,
      stats: u.stats,
      skills: u.skills,
      trait: u.trait,
      type: u.type,
      side: u.side,
    });
  }
  return {
    encounterId: encId,
    enemyCount: count,
    encounterName: enc.name,
    trait: enc.trait ?? null,
    enemies,
  };
}

function buildPlayerUnit(user, spells) {
  const derived = buildBattleStats(user);
  const vitals = getVitals(user);
  const realmId = user.realm_id ?? 0;
  const realmLayer = user.realm_layer ?? 1;
  const rl = realmLabel(realmId, realmLayer);
  const castable = spells.filter((s) => !getSpellDef(s.spellId)?.passive);
  const unit = {
    unitId: `p_${user.id}`,
    side: 'party',
    type: 'player',
    ownerId: user.id,
    name: user.username,
    portrait: normalizePortrait(user.portrait),
    realmId,
    realmLayer,
    realmName: rl.realmName,
    realmLabel: rl.label,
    level: realmLayer,
    hp: vitals.hp,
    maxHp: vitals.maxHp,
    mp: vitals.mp,
    maxMp: vitals.maxMp,
    stats: derived,
    skills: castable.map((s) => s.spellId),
    alive: true,
    isPlayer: true,
    ready: false,
  };
  initUnitCombatBuffs(unit);
  return unit;
}

function buildPetUnit(pet) {
  const derived = petCombatStats({
    stats_json: JSON.stringify(
      pet.statAllocation ?? { allocated: {}, unspent: 0 }
    ),
    level: pet.level,
  });
  const unit = {
    unitId: `pet_${pet.id}`,
    side: 'party',
    type: 'pet',
    ownerId: pet.userId,
    petId: pet.id,
    name: pet.name,
    portrait: pet.portrait,
    realmId: pet.realmId,
    realmLayer: pet.realmLayer,
    realmName: pet.realmName,
    realmLabel: pet.realmLabel,
    level: pet.realmLayer ?? pet.level,
    hp: derived.maxHp,
    maxHp: derived.maxHp,
    mp: derived.maxMp,
    maxMp: derived.maxMp,
    stats: derived,
    skills: pet.skills ?? [],
    alive: true,
    isPlayer: true,
    ready: false,
  };
  initUnitCombatBuffs(unit);
  return unit;
}

function parseSession(row) {
  return {
    id: row.id,
    leaderUserId: row.leader_user_id,
    source: row.source,
    sourceRef: row.source_ref_json ? JSON.parse(row.source_ref_json) : null,
    state: row.state,
    round: row.round,
    party: JSON.parse(row.party_json),
    enemies: JSON.parse(row.enemies_json),
    actions: JSON.parse(row.actions_json),
    log: JSON.parse(row.log_json),
    result: row.result_json ? JSON.parse(row.result_json) : null,
  };
}

function saveSession(id, data) {
  const ts = nowIso();
  getDb()
    .prepare(
      `UPDATE combat_sessions SET state = ?, round = ?, party_json = ?, enemies_json = ?,
       actions_json = ?, log_json = ?, result_json = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(
      data.state,
      data.round,
      JSON.stringify(data.party),
      JSON.stringify(data.enemies),
      JSON.stringify(data.actions),
      JSON.stringify(data.log),
      data.result ? JSON.stringify(data.result) : null,
      ts,
      id
    );
}

function allUnits(session) {
  return [...session.party, ...session.enemies].filter((u) => u.alive);
}

function livingParty(session) {
  return session.party.filter((u) => u.alive);
}

function livingEnemies(session) {
  return session.enemies.filter((u) => u.alive);
}

function calcHitChance(attacker, defender, spell) {
  let hit = spell.hitRate ?? 0.9;
  hit += (attacker.stats.hitBonus ?? 0) / 200;
  hit -= (defender.stats.dodge ?? 0) / 250;
  return Math.max(0.05, Math.min(0.98, hit));
}

function calcDamage(attacker, defender, spell) {
  const scale = attacker.stats[spell.scalingStat] ?? 10;
  let raw = (spell.power ?? 50) * (1 + scale / 80);
  const resist =
    spell.school === 'body'
      ? defender.stats.bodyResist ?? 0
      : defender.stats.arcaneResist ?? 0;
  raw *= 1 - resist / (resist + 120);
  return Math.max(1, Math.floor(raw));
}

function pickAiAction(unit, session) {
  const targets = livingParty(session);
  if (!targets.length) return { type: 'defend' };
  const target = targets[Math.floor(Math.random() * targets.length)];
  const cfg = getConfig().combat.ai;
  if (Math.random() < (cfg.skillChance ?? 0.6) && unit.skills?.length) {
    const sid = unit.skills[Math.floor(Math.random() * unit.skills.length)];
    const def = getSpellDef(sid);
    if (def && (unit.mp ?? 0) >= (def.mpCost ?? 0)) {
      return { type: 'spell', spellId: sid, targetId: target.unitId };
    }
  }
  return { type: 'attack', targetId: target.unitId };
}

function spellMeta(spell, action) {
  const id = spell?.id ?? action?.spellId ?? 'spell_body_strike';
  return {
    spellId: id,
    spellName: spell?.name ?? '攻击',
    school: spell?.school ?? 'body',
  };
}

function resolveAction(session, actor, action) {
  const lines = [];
  const events = [];

  if (action.type === 'defend') {
    const gain = Math.floor(actor.maxHp * 0.15);
    actor.shield = (actor.shield ?? 0) + gain;
    lines.push(`${actor.name} 守势戒备`);
    events.push({ type: 'defend', actorId: actor.unitId, shieldGain: gain });
    return { lines, events };
  }

  if (action.type === 'skip') {
    const msg =
      action.reason === 'flee_failed'
        ? `${actor.name} 遁逃失败，本回合未能行动`
        : `${actor.name} 本回合未行动`;
    lines.push(msg);
    events.push({ type: 'skip', actorId: actor.unitId, reason: action.reason ?? null });
    return { lines, events };
  }

  const targetPool =
    actor.side === 'party' ? livingEnemies(session) : livingParty(session);
  const target = targetPool.find((t) => t.unitId === action.targetId);
  if (!target) return { lines, events };

  if (action.type === 'item') {
    const parts = [];
    if (action.heal > 0) {
      actor.hp = Math.min(actor.maxHp, actor.hp + action.heal);
      parts.push(`${action.heal} 气血`);
      events.push({
        type: 'heal',
        actorId: actor.unitId,
        targetId: actor.unitId,
        amount: action.heal,
        hpAfter: actor.hp,
      });
    }
    if (action.mpHeal > 0) {
      actor.mp = Math.min(actor.maxMp, actor.mp + action.mpHeal);
      parts.push(`${action.mpHeal} 灵力`);
      events.push({
        type: 'mp_heal',
        actorId: actor.unitId,
        targetId: actor.unitId,
        amount: action.mpHeal,
        mpAfter: actor.mp,
      });
    }
    const label = action.itemName ? `「${action.itemName}」` : '丹药';
    lines.push(`${actor.name} 服用${label}，恢复 ${parts.join('、')}`);
    return { lines, events };
  }

  const ownerId = actor.ownerId;
  let spell;
  if (action.type === 'spell') {
    spell =
      ownerId && actor.type === 'player'
        ? getSpellForCombat(ownerId, action.spellId) ?? getSpellDef(action.spellId)
        : getSpellDef(action.spellId);
  } else {
    spell =
      ownerId && actor.type === 'player'
        ? getSpellForCombat(ownerId, 'spell_body_strike') ?? getSpellDef('spell_body_strike')
        : getSpellDef('spell_body_strike');
  }
  if (!spell) spell = getSpellDef('spell_body_strike');
  const meta = spellMeta(spell, action);

  if (action.type === 'spell' && (actor.mp ?? 0) < (spell.mpCost ?? 0)) {
    lines.push(`${actor.name} 灵力不足`);
    events.push({ type: 'fail', actorId: actor.unitId, reason: 'no_mp', ...meta });
    return { lines, events };
  }
  if (action.type === 'spell') actor.mp -= spell.mpCost ?? 0;

  if (spell.effect === 'shield') {
    actor.shield = (actor.shield ?? 0) + Math.floor(actor.maxHp * (spell.shieldRatio ?? 0.2));
    lines.push(`${actor.name} 施展${spell.name}`);
    events.push({ type: 'shield', actorId: actor.unitId, ...meta });
    return { lines, events };
  }

  if (spell.effect === 'heal') {
    if (action.targetId !== actor.unitId) {
      lines.push(`${actor.name} 施展${spell.name} — 只能疗伤自身`);
      events.push({
        type: 'fail',
        actorId: actor.unitId,
        reason: 'invalid_target',
        ...meta,
      });
      return { lines, events };
    }
    const heal = Math.max(1, Math.floor(actor.maxHp * (spell.healRatio ?? 0.2)));
    actor.hp = Math.min(actor.maxHp, actor.hp + heal);
    lines.push(`${actor.name} 施展${spell.name}，恢复 ${heal} 生命`);
    events.push({
      type: 'heal',
      actorId: actor.unitId,
      targetId: actor.unitId,
      amount: heal,
      hpAfter: actor.hp,
      ...meta,
    });
    return { lines, events };
  }

  if (spell.effect === 'buff_stat' || spell.effect === 'buff_stat_all') {
    if (action.targetId !== actor.unitId) {
      lines.push(`${actor.name} 施展${spell.name} — 只能加持自身`);
      events.push({
        type: 'fail',
        actorId: actor.unitId,
        reason: 'invalid_target',
        ...meta,
      });
      return { lines, events };
    }
    const r = applyStatBuffSpell(actor, spell);
    if (!r.ok) {
      lines.push(r.message);
      events.push({ type: 'fail', actorId: actor.unitId, reason: 'buff_fail', ...meta });
      return { lines, events };
    }
    const active = formatActiveBuffs(actor);
    lines.push(
      `${actor.name} 施展${spell.name}，${r.gainedText}（本场 ${active.join(' · ') || '—'}）`
    );
    events.push({
      type: 'buff',
      actorId: actor.unitId,
      targetId: actor.unitId,
      text: r.gainedText,
      ...meta,
    });
    return { lines, events };
  }

  const hit = Math.random() < calcHitChance(actor, target, spell);
  if (!hit) {
    lines.push(`${actor.name} 对 ${target.name} 施展${spell.name} — 未命中`);
    events.push({
      type: 'cast',
      actorId: actor.unitId,
      targetId: target.unitId,
      hit: false,
      damage: 0,
      ...meta,
    });
    return { lines, events };
  }

  let dmg = calcDamage(actor, target, spell);
  let absorbed = 0;
  if (target.shield) {
    absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed;
    dmg -= absorbed;
  }
  target.hp -= dmg;
  lines.push(`${actor.name} 以${spell.name}击中${target.name}，造成 ${dmg} 伤害`);
  events.push({
    type: 'cast',
    actorId: actor.unitId,
    targetId: target.unitId,
    hit: true,
    damage: dmg,
    absorbed,
    hpAfter: Math.max(0, target.hp),
    ...meta,
  });
  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    lines.push(`${target.name} 倒下`);
    events.push({ type: 'death', unitId: target.unitId });
  }
  return { lines, events };
}

function autoFillEnemyActions(session) {
  const actions = { ...session.actions };
  for (const e of session.enemies) {
    if (e.alive && !actions[e.unitId]) {
      actions[e.unitId] = pickAiAction(e, session);
    }
  }
  return actions;
}

function allPlayerUnitsReady(session) {
  const units = session.party.filter((u) => u.alive && u.isPlayer);
  return units.every((u) => session.actions[u.unitId]);
}

function assertEncounterAllowed(encounterId) {
  if (!encounterDef(encounterId)) throw new Error('ENCOUNTER_NOT_FOUND');
}

function assertPublicCombatStart(userId, { source, sourceRef, encounterId, enemyCount }) {
  const src = source ?? 'free';
  if (src !== 'free' && src !== 'secret_realm' && src !== 'training') {
    throw new Error('INVALID_COMBAT_SOURCE');
  }
  assertEncounterAllowed(encounterId);
  const count = Math.max(1, Math.min(Number(enemyCount) || 1, getConfig().combat.maxEnemies ?? 10));

  if (src === 'secret_realm') {
    const expeditionId = sourceRef?.expeditionId;
    if (!expeditionId) throw new Error('INVALID_SOURCE_REF');
    assertExpeditionCombatStart(userId, expeditionId, encounterId, count);
  }

  return { source: src, sourceRef: sourceRef ?? null, enemyCount: count };
}

function tryLockCombatResolve(sessionId) {
  const ts = nowIso();
  const r = getDb()
    .prepare(
      `UPDATE combat_sessions SET state = 'resolving', updated_at = ?
       WHERE id = ? AND state = 'planning'`
    )
    .run(ts, sessionId);
  if (r.changes === 0) throw new Error('COMBAT_RESOLVE_LOCKED');
}

function unlockCombatAfterResolve(sessionId, state) {
  getDb()
    .prepare(`UPDATE combat_sessions SET state = ?, updated_at = ? WHERE id = ?`)
    .run(state, nowIso(), sessionId);
}

const RESOLVE_STALE_MS = 15000;

/** 指令阶段校验；卡住的 resolving 超时后自动恢复为 planning */
function assertCombatPlanningPhase(session, sessionId) {
  if (session.state === 'planning') return session;
  if (session.state === 'resolving') {
    const row = getDb()
      .prepare('SELECT updated_at FROM combat_sessions WHERE id = ?')
      .get(sessionId);
    const updatedAt = row?.updated_at ? Date.parse(row.updated_at) : 0;
    const age = Number.isFinite(updatedAt) ? Date.now() - updatedAt : RESOLVE_STALE_MS + 1;
    if (age > RESOLVE_STALE_MS) {
      unlockCombatAfterResolve(sessionId, 'planning');
      session.state = 'planning';
      return session;
    }
    throw new Error('COMBAT_RESOLVING');
  }
  if (session.state === 'ended') throw new Error('COMBAT_ENDED');
  throw new Error('NOT_PLANNING_PHASE');
}

export function startCombat(
  userId,
  { source, sourceRef, encounterId, enemyCount = 1, allyPetId },
  options = {}
) {
  let combatSource = source ?? 'free';
  let combatSourceRef = sourceRef ?? null;
  let count = Math.min(enemyCount, getConfig().combat.maxEnemies ?? 10);

  const active = getDb()
    .prepare(
      `SELECT id, source FROM combat_sessions WHERE leader_user_id = ? AND state IN ('planning','resolving')`
    )
    .get(userId);
  if (active) {
    if (combatSource === 'training') {
      abandonCombatSession(active.id, userId);
    } else {
      throw new Error('COMBAT_ALREADY_ACTIVE');
    }
  }

  if (options.trustedSource) {
    assertEncounterAllowed(encounterId);
    count = Math.max(1, Math.min(Number(enemyCount) || 1, getConfig().combat.maxEnemies ?? 10));
  } else {
    const pub = assertPublicCombatStart(userId, {
      source: combatSource,
      sourceRef: combatSourceRef,
      encounterId,
      enemyCount,
    });
    combatSource = pub.source;
    combatSourceRef = pub.sourceRef;
    count = pub.enemyCount;
  }

  const user = getUserById(userId);
  let spells = listUserSpells(userId);
  if (!spells.length) {
    grantSpell(userId, 'spell_body_strike');
    grantSpell(userId, 'spell_mana_bolt');
    spells = listUserSpells(userId);
  }

  const party = [buildPlayerUnit(user, spells)];
  const petId = allyPetId ?? user.active_pet_id;
  if (petId) {
    const pet = getPet(petId, userId);
    if (pet) party.push(buildPetUnit(pet));
  }
  assignPartyFormation(party);

  const maxParty = getConfig().combat.maxPartySize ?? 5;
  if (party.length > maxParty) {
    party.splice(maxParty);
    assignPartyFormation(party);
  }

  const capSectEnemy =
    combatSource === 'sect_quest' || combatSource === 'demon_tower'
      ? { userId, capToPlayer: true }
      : {};
  const enemies = [];
  for (let i = 0; i < count; i++) {
    enemies.push(buildEnemyUnit(encounterId, i, capSectEnemy));
  }
  assignEnemyFormation(enemies);

  const ts = nowIso();
  const r = getDb()
    .prepare(
      `INSERT INTO combat_sessions
       (leader_user_id, source, source_ref_json, state, round, party_json, enemies_json, actions_json, log_json, created_at, updated_at)
       VALUES (?, ?, ?, 'planning', 1, ?, ?, '{}', '[]', ?, ?)`
    )
    .run(
      userId,
      combatSource,
      combatSourceRef ? JSON.stringify(combatSourceRef) : null,
      JSON.stringify(party),
      JSON.stringify(enemies),
      ts,
      ts
    );

  const sessionId = r.lastInsertRowid;
  if (combatSource === 'secret_realm' && combatSourceRef?.expeditionId) {
    bindExpeditionCombatSession(combatSourceRef.expeditionId, userId, sessionId);
  }

  return parseSession(getDb().prepare('SELECT * FROM combat_sessions WHERE id = ?').get(sessionId));
}

export function getCombatSession(sessionId, userId) {
  const row = getDb()
    .prepare('SELECT * FROM combat_sessions WHERE id = ? AND leader_user_id = ?')
    .get(sessionId, userId);
  if (!row) throw new Error('COMBAT_NOT_FOUND');
  return parseSession(row);
}

function reloadSessionRow(sessionId, userId) {
  const row = getDb()
    .prepare('SELECT * FROM combat_sessions WHERE id = ? AND leader_user_id = ?')
    .get(sessionId, userId);
  if (!row) throw new Error('COMBAT_NOT_FOUND');
  return parseSession(row);
}

function repairPlayerReadyFlags(session) {
  let changed = false;
  for (const u of session.party) {
    if (!u.isPlayer || !u.alive) continue;
    const hasAction = !!session.actions[u.unitId];
    if (!hasAction && u.ready) {
      u.ready = false;
      changed = true;
    }
    if (hasAction && !u.ready) {
      u.ready = true;
      changed = true;
    }
  }
  return changed;
}

/**
 * 读取并修复可继续的战斗（卡住的 resolving、指令与 ready 不同步、全员已下单未结算）
 */
export function hydrateCombatSession(userId, sessionId) {
  let session = reloadSessionRow(sessionId, userId);

  if (session.state === 'resolving') {
    try {
      assertCombatPlanningPhase(session, sessionId);
    } catch (e) {
      if (e.message === 'COMBAT_RESOLVING') {
        return { session, resolved: false, ended: false, roundPlayback: null, stuck: true };
      }
      throw e;
    }
    session = reloadSessionRow(sessionId, userId);
  }

  if (session.state === 'ended') {
    return { session, resolved: false, ended: true, roundPlayback: null };
  }

  if (session.state === 'planning') {
    if (repairPlayerReadyFlags(session)) {
      saveSession(sessionId, session);
      session = reloadSessionRow(sessionId, userId);
    }

    const players = session.party.filter((u) => u.alive && u.isPlayer);
    const allOrdered =
      players.length > 0 && players.every((u) => session.actions[u.unitId]);
    if (allOrdered) {
      return commitResolveRound(userId, sessionId, session);
    }
  }

  return { session, resolved: false, ended: false, roundPlayback: null };
}

export function submitRoundActions(userId, sessionId, actionsByUnit) {
  const session = getCombatSession(sessionId, userId);
  assertCombatPlanningPhase(session, sessionId);

  for (const [unitId, action] of Object.entries(actionsByUnit ?? {})) {
    const unit = session.party.find((u) => u.unitId === unitId && u.alive && u.isPlayer);
    if (unit) {
      session.actions[unitId] = validateCombatAction(session, unit, action, userId);
      unit.ready = true;
    }
  }

  if (!allPlayerUnitsReady(session)) {
    saveSession(sessionId, session);
    return { session, resolved: false };
  }

  return commitResolveRound(userId, sessionId, session);
}

export function submitAction(userId, sessionId, unitId, action) {
  const session = getCombatSession(sessionId, userId);
  assertCombatPlanningPhase(session, sessionId);

  const unit = session.party.find((u) => u.unitId === unitId && u.alive);
  if (!unit || !unit.isPlayer) throw new Error('INVALID_UNIT');

  session.actions[unitId] = validateCombatAction(session, unit, action, userId);
  unit.ready = true;

  if (!allPlayerUnitsReady(session)) {
    saveSession(sessionId, session);
    return { session, resolved: false };
  }

  return commitResolveRound(userId, sessionId, session);
}

const AUTO_FAIL_MSG = {
  NO_LAST_ACTION: '无上次指令',
  NO_TARGET: '无有效目标',
  NO_MP: '灵力不足',
  INVALID_SPELL: '无法使用该技能',
  UNSUPPORTED_ACTION: '该指令不可自动',
};

/** 自动：复用上回合同类操作，条件不满足则不提交 */
export function submitAutoRepeat(userId, sessionId, unitId, lastAction) {
  const session = getCombatSession(sessionId, userId);
  assertCombatPlanningPhase(session, sessionId);

  const unit = session.party.find((u) => u.unitId === unitId && u.alive && u.isPlayer);
  if (!unit) throw new Error('INVALID_UNIT');
  if (session.actions[unitId]) {
    return { session, resolved: false, autoSkipped: true, reason: 'ALREADY_ORDERED' };
  }

  const repeat = resolveRepeatAction(session, unit, lastAction, userId);
  if (!repeat.ok) {
    saveSession(sessionId, session);
    return {
      session,
      resolved: false,
      autoFailed: true,
      reason: repeat.reason,
      message: AUTO_FAIL_MSG[repeat.reason] ?? '无法自动执行',
    };
  }

  return submitAction(userId, sessionId, unitId, repeat.action);
}

function calcFleeChance(unit) {
  const cfg = getConfig().combat.flee ?? {};
  const agi = unit.stats?.敏捷 ?? 0;
  const raw =
    (cfg.baseChance ?? 0.28) + agi * (cfg.perAgility ?? 0.005);
  return Math.min(cfg.maxChance ?? 0.85, Math.max(cfg.minChance ?? 0.1, raw));
}

/** 修士逃跑：成功则结束战斗；失败则本回合跳过（不判负） */
export function attemptFlee(userId, sessionId, unitId) {
  const session = getCombatSession(sessionId, userId);
  assertCombatPlanningPhase(session, sessionId);

  const unit = session.party.find(
    (u) => u.unitId === unitId && u.alive && u.isPlayer && u.type === 'player'
  );
  if (!unit) throw new Error('INVALID_UNIT');
  if (session.actions[unitId]) throw new Error('ALREADY_ORDERED');

  const chance = calcFleeChance(unit);
  const success = Math.random() < chance;
  const fleeMeta = { success, chance: Math.round(chance * 1000) / 1000 };

  if (success) {
    syncCombatVitalsToUser(session.leaderUserId, session);
    session.state = 'ended';
    session.result = { outcome: 'flee', flee: fleeMeta };
    session.log = [
      ...session.log,
      {
        round: session.round,
        lines: [`${unit.name} 遁光一闪，成功脱离战局！（逃跑 ${Math.round(chance * 100)}%）`],
      },
    ];
    session.actions = {};
    saveSession(sessionId, session);
    clearExpeditionActiveCombat(userId, sessionId);
    return {
      session,
      ended: true,
      resolved: true,
      flee: fleeMeta,
      roundPlayback: null,
    };
  }

  session.actions[unitId] = { type: 'skip', reason: 'flee_failed' };
  unit.ready = true;
  session.log = [
    ...session.log,
    {
      round: session.round,
      lines: [`${unit.name} 遁逃失败，本回合无法行动（${Math.round(chance * 100)}%）`],
    },
  ];

  if (!allPlayerUnitsReady(session)) {
    saveSession(sessionId, session);
    return {
      session,
      ended: false,
      resolved: false,
      fleeFailed: true,
      flee: fleeMeta,
      roundPlayback: null,
    };
  }

  return commitResolveRound(userId, sessionId, session);
}

function commitResolveRound(userId, sessionId, session) {
  tryLockCombatResolve(sessionId);
  try {
    const fresh = getCombatSession(sessionId, userId);
    fresh.actions = { ...fresh.actions, ...session.actions };
    for (const u of fresh.party) {
      const prev = session.party.find((p) => p.unitId === u.unitId);
      if (prev) u.ready = prev.ready;
    }
    fresh.actions = autoFillEnemyActions(fresh);
    return resolveRound(userId, sessionId, fresh);
  } catch (e) {
    unlockCombatAfterResolve(sessionId, 'planning');
    throw e;
  }
}

export function resolveRound(userId, sessionId, sessionIn) {
  const session = sessionIn ?? getCombatSession(sessionId, userId);
  const log = [...session.log];
  const roundNum = session.round;
  log.push({ round: roundNum, lines: [`—— 第 ${roundNum} 回合 ——`] });

  const initialVitals = {};
  for (const u of [...session.party, ...session.enemies]) {
    initialVitals[u.unitId] = {
      hp: u.hp,
      mp: u.mp ?? 0,
      maxHp: u.maxHp,
      alive: u.alive,
    };
  }

  const order = allUnits(session).sort(
    (a, b) => (b.stats?.敏捷 ?? 0) - (a.stats?.敏捷 ?? 0)
  );
  const turnOrder = order.map((u) => u.unitId);
  const events = [{ type: 'round_start', round: roundNum }];

  for (const actor of order) {
    if (!actor.alive) continue;
    events.push({
      type: 'turn_start',
      unitId: actor.unitId,
      agility: actor.stats?.敏捷 ?? 0,
    });
    const action = session.actions[actor.unitId] ?? { type: 'defend' };
    const { lines, events: actionEvents } = resolveAction(session, actor, action);
    log[log.length - 1].lines.push(...lines);
    events.push(...actionEvents);
  }
  events.push({ type: 'round_end', round: roundNum });

  session.round += 1;
  session.actions = {};
  for (const u of session.party) {
    u.ready = false;
    if (u.alive) u.shield = Math.floor((u.shield ?? 0) * 0.5);
  }

  let state = 'planning';
  let result = null;

  if (!livingEnemies(session).length) {
    state = 'ended';
    result = { outcome: 'win' };
    log.push({ round: session.round, lines: ['战斗胜利！'] });
    syncCombatVitalsToUser(session.leaderUserId, session);
    if (grantsCombatVictoryRewards(session.source)) {
      const rewards = grantCombatVictoryRewards(session.leaderUserId, {
        ...session,
        result,
      });
      result.rewards = rewards;
    } else {
      result.rewards = { drops: [], spiritStones: 0, trainingOnly: true };
    }
  } else if (!livingParty(session).length) {
    state = 'ended';
    result = { outcome: 'lose' };
    log.push({ round: session.round, lines: ['战斗失败…'] });
    syncCombatVitalsToUser(session.leaderUserId, session);
    applyDefeatHpFloor(session.leaderUserId);
  } else {
    session.actions = autoFillEnemyActions(session);
  }

  session.state = state;
  session.log = log;
  session.result = result;
  saveSession(sessionId, session);

  const roundPlayback = { round: roundNum, turnOrder, events, initialVitals };
  return { session, resolved: true, ended: state === 'ended', roundPlayback };
}

export function tryCombatCapture(userId, sessionId) {
  const session = getCombatSession(sessionId, userId);
  if (!grantsCombatVictoryRewards(session.source)) {
    throw new Error('TRAINING_NO_CAPTURE');
  }
  if (session.state !== 'ended' || session.result?.outcome !== 'win') {
    throw new Error('CANNOT_CAPTURE');
  }
  const enemy = session.enemies.find((e) => e.captureSpeciesId);
  if (!enemy?.captureSpeciesId) throw new Error('NOT_CAPTURABLE');
  const ratio = enemy.alive ? enemy.hp / enemy.maxHp : 0.2;
  return tryCapturePet(userId, enemy.captureSpeciesId, ratio);
}

export function abandonCombatSession(sessionId, userId) {
  const r = getDb()
    .prepare(
      `UPDATE combat_sessions SET state = 'closed', updated_at = ?
       WHERE id = ? AND leader_user_id = ? AND state IN ('planning', 'resolving', 'ended')`
    )
    .run(nowIso(), sessionId, userId);
  if (r.changes === 0) throw new Error('COMBAT_NOT_FOUND');
  clearExpeditionActiveCombat(userId, sessionId);
}

export function endCombatSession(sessionId, userId) {
  return abandonCombatSession(sessionId, userId);
}
