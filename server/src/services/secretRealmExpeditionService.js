import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import { getUserById, addSpiritStones, publicUser } from './userService.js';
import { deductStamina } from './staminaService.js';
import { createLootItem, createPillItem } from './itemService.js';
import { grantEquipment } from './equipmentService.js';
import { rollRealmLootSpecs } from './secretRealmLootService.js';
import { resolveLootTemplateId } from './spiritSeedLoot.js';
import { listInventory } from './itemService.js';
import { findTemplate } from './itemFactory.js';
import { resolveEquipmentDropEncounter } from './equipmentLootService.js';
import {
  ensureCultivation,
  meetsMinRealm,
  addExp,
  applyInjuryDebuff,
  getCultivation,
} from './cultivationService.js';
import {
  preRollEncounter,
  encounterRevealText,
  pickChoiceResultText,
  generateExplorationNodes,
} from './secretRealmNarrative.js';

function secretConfig() {
  return getConfig().secretRealm;
}

function explorationConfig() {
  return secretConfig().exploration ?? {};
}

function getRealm(realmId) {
  return secretConfig()?.realms?.find((r) => r.id === realmId) ?? null;
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pick(arr) {
  if (!arr?.length) return '';
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickWeighted(table) {
  const sum = table.reduce((s, e) => s + (e.weight ?? 0), 0);
  if (sum <= 0) return table[0];
  let r = Math.random() * sum;
  for (const entry of table) {
    r -= entry.weight ?? 0;
    if (r <= 0) return entry;
  }
  return table[table.length - 1];
}

function nonExpRewardMultiplier() {
  return Math.max(1, explorationConfig().nonExpRewardMultiplier ?? 1);
}

function rollLoot(realm, userId) {
  return rollRealmLootSpecs(realm, userId, {
    nonExpMultiplier: nonExpRewardMultiplier(),
  });
}

function resolveEncounter(encounter, userId) {
  if (!encounter || encounter.type === 'none') return { type: 'none' };
  switch (encounter.type) {
    case 'exp': {
      const amount = randInt(encounter.exp.min, encounter.exp.max);
      const r = addExp(userId, amount);
      return { type: 'exp', gained: amount, levelUps: r.levelUps ?? [] };
    }
    case 'injury': {
      const injury = applyInjuryDebuff(userId, {
        name: encounter.debuff,
        durationSec: encounter.durationSec ?? 3600,
        expPenaltyPercent: encounter.expPenaltyPercent ?? 0,
        rootPenalty: encounter.rootPenalty ?? 0,
      });
      return {
        type: 'injury',
        debuff: encounter.debuff,
        durationSec: encounter.durationSec,
        expPenaltyPercent: encounter.expPenaltyPercent ?? 0,
        rootPenalty: encounter.rootPenalty ?? 0,
        rootChanges: injury.rootChanges,
      };
    }
    case 'rare_drop': {
      const tpl = findTemplate(encounter.itemTemplateId);
      if (!tpl) return { type: 'rare_drop', error: 'TEMPLATE_NOT_FOUND' };
      const item = createLootItem(userId, encounter.itemTemplateId);
      return {
        type: 'rare_drop',
        item: {
          id: item.id,
          templateId: item.templateId,
          name: item.name,
          rarity: item.rarity,
          type: item.type,
        },
      };
    }
    case 'eq_drop':
      return resolveEquipmentDropEncounter(encounter, userId);
    default:
      return { type: 'none' };
  }
}

function encounterNodeText(resolved) {
  return encounterRevealText(resolved);
}

function applyPreRolledEncounter(userId, pre) {
  if (!pre || pre.type === 'none') return { type: 'none' };
  if (pre.type === 'exp') {
    const r = addExp(userId, pre.gained);
    return { type: 'exp', gained: pre.gained, levelUps: r.levelUps ?? [] };
  }
  if (pre.type === 'injury') {
    const injury = applyInjuryDebuff(userId, {
      name: pre.debuff,
      durationSec: pre.durationSec ?? 3600,
      expPenaltyPercent: pre.expPenaltyPercent ?? 0,
      rootPenalty: pre.rootPenalty ?? 0,
    });
    return {
      type: 'injury',
      debuff: pre.debuff,
      durationSec: pre.durationSec,
      expPenaltyPercent: pre.expPenaltyPercent ?? 0,
      rootPenalty: pre.rootPenalty ?? 0,
      rootChanges: injury.rootChanges,
    };
  }
  if (pre.type === 'rare_drop') {
    const item = createLootItem(userId, pre.itemTemplateId);
    return {
      type: 'rare_drop',
      item: {
        id: item.id,
        templateId: item.templateId,
        name: item.name,
        rarity: item.rarity,
        type: item.type,
      },
    };
  }
  if (pre.type === 'eq_drop') {
    return resolveEquipmentDropEncounter(
      { realmMin: pre.realmMin, maxRarity: pre.maxRarity },
      userId
    );
  }
  return { type: 'none' };
}

function pickSpecialEncounter(realm) {
  const pool = [
    ...(realm.specialEncounters ?? []),
    ...(explorationConfig().defaultSpecialEncounters ?? []),
  ];
  if (!pool.length) return null;
  const chance = explorationConfig().specialEncounterChance ?? 0.38;
  if (Math.random() > chance) return null;
  return pickWeighted(pool.map((e) => ({ ...e, weight: e.weight ?? 1 })));
}

function parseExpedition(row) {
  return {
    id: row.id,
    realmId: row.realm_id,
    realmName: row.realm_name,
    state: row.state,
    nodes: JSON.parse(row.nodes_json),
    pending: JSON.parse(row.pending_json),
    summary: row.summary_json ? JSON.parse(row.summary_json) : null,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

/** 战斗胜利后，将进度推进到战斗节点之后 */
function advancePastCombatNode(exp) {
  const combatIdx = exp.nodes.findIndex((n) => n.kind === 'combat');
  if (combatIdx < 0) return false;
  const cur = exp.pending.currentNodeIndex ?? 0;
  if (cur > combatIdx) return false;
  exp.pending.currentNodeIndex = Math.min(combatIdx + 1, exp.nodes.length - 1);
  return true;
}

/**
 * 修正卡住的探险进度（已胜战仍停在战斗节点、逃跑误标已结算等）
 * @returns {boolean} 是否修改了 pending
 */
function reconcileExpeditionPending(exp) {
  if (exp.state !== 'active') return false;
  let changed = false;

  if (exp.pending.combatResolved && (exp.pending.combatWon || exp.pending.combatFled)) {
    if (advancePastCombatNode(exp)) changed = true;
  }

  return changed;
}

function hydrateExpeditionRow(row) {
  if (!row) return null;
  const exp = parseExpedition(row);
  if (reconcileExpeditionPending(exp)) {
    saveExpedition(exp.id, {
      nodes: exp.nodes,
      pending: exp.pending,
      state: 'active',
      summary: null,
    });
    const fresh = getDb()
      .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ?')
      .get(exp.id);
    return parseExpedition(fresh);
  }
  return exp;
}

function saveExpedition(id, { nodes, pending, state, summary }) {
  const ts = nowIso();
  getDb()
    .prepare(
      `UPDATE secret_realm_expeditions
       SET nodes_json = ?, pending_json = ?, state = ?, summary_json = ?, completed_at = ?
       WHERE id = ?`
    )
    .run(
      JSON.stringify(nodes),
      JSON.stringify(pending),
      state,
      summary ? JSON.stringify(summary) : null,
      state === 'completed' || state === 'failed' ? ts : null,
      id
    );
}

function getActiveExpedition(userId) {
  const row = getDb()
    .prepare(
      `SELECT * FROM secret_realm_expeditions
       WHERE user_id = ? AND state = 'active'
       ORDER BY id DESC LIMIT 1`
    )
    .get(userId);
  return row ? hydrateExpeditionRow(row) : null;
}

export function listExpeditionHistory(userId, limit = 20) {
  const rows = getDb()
    .prepare(
      `SELECT id, realm_id, realm_name, state, summary_json, created_at, completed_at
       FROM secret_realm_expeditions
       WHERE user_id = ? AND state IN ('completed', 'failed')
       ORDER BY id DESC LIMIT ?`
    )
    .all(userId, limit);
  return rows.map((r) => ({
    id: r.id,
    realmId: r.realm_id,
    realmName: r.realm_name,
    state: r.state,
    createdAt: r.created_at,
    completedAt: r.completed_at,
    summary: r.summary_json ? JSON.parse(r.summary_json) : null,
  }));
}

function failExpeditionFromCombat(exp, failReason = 'combat_defeat') {
  const summary = {
    realm: { id: exp.realmId, name: exp.realmName },
    failed: true,
    failReason,
    staminaSpent: exp.pending.staminaSpent ?? 0,
    spiritStone: 0,
    loot: [],
    encounter: { type: 'none' },
    choiceEncounter: exp.pending.choiceOutcome ?? null,
    microRolls: exp.pending.microRolls ?? [],
    completedAt: nowIso(),
  };
  saveExpedition(exp.id, {
    nodes: exp.nodes,
    pending: exp.pending,
    state: 'failed',
    summary,
  });
  const fresh = getDb()
    .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ?')
    .get(exp.id);
  return parseExpedition(fresh);
}

export function startExploration(userId, realmId) {
  const existing = getActiveExpedition(userId);
  if (existing) {
    return { expedition: existing, resumed: true };
  }

  const realm = getRealm(realmId);
  if (!realm) throw new Error('REALM_NOT_FOUND');

  const userRow = getUserById(userId);
  const cult = ensureCultivation(userRow);
  if (!meetsMinRealm(cult.realmId, realm.minPlayerRealm)) {
    throw new Error('REALM_LOCKED');
  }

  const cost = realm.staminaCost ?? 0;
  if (!deductStamina(userId, cost)) throw new Error('NOT_ENOUGH_STAMINA');

  const stoneMult = nonExpRewardMultiplier();
  const spiritStone = Math.max(
    1,
    Math.floor(
      randInt(realm.baseRewards.spiritStone.min, realm.baseRewards.spiritStone.max) *
        stoneMult
    )
  );
  const lootSpecs = rollLoot(realm, userId);
  const encounterEntry = pickWeighted(realm.encounters.table);
  const specialEncounter = pickSpecialEncounter(realm);

  const encounterPre = preRollEncounter(encounterEntry);

  let combatEncounter = null;
  const combatChance = explorationConfig().combatEncounterChance ?? 0.3;
  const combatTable = realm.combatEncounters;
  if (combatTable?.length && Math.random() < combatChance) {
    const pick = pickWeighted(combatTable.map((e) => ({ ...e, weight: e.weight ?? 1 })));
    if (pick?.encounterId) {
      let enemyCount = Math.max(1, pick.enemyCount ?? 1);
      const multiChance = explorationConfig().multiBeastChance ?? 0.1;
      if (enemyCount === 1 && Math.random() < multiChance) {
        const minN = explorationConfig().multiBeastMinCount ?? 2;
        const maxN = Math.max(minN, explorationConfig().multiBeastMaxCount ?? 3);
        enemyCount = randInt(minN, maxN);
      }
      combatEncounter = {
        encounterId: pick.encounterId,
        enemyCount,
      };
    }
  }

  const pending = {
    staminaSpent: cost,
    spiritStone,
    lootSpecs,
    encounterEntry,
    encounterPre,
    specialEncounter,
    choiceResolved: false,
    choiceOutcome: null,
    choiceResultText: null,
    microRolls: [],
    currentNodeIndex: 0,
    seed: Date.now() ^ Math.floor(Math.random() * 1e9),
    combatEncounter,
    combatResolved: false,
    combatFled: false,
  };

  const nodes = generateExplorationNodes(realm, pending, explorationConfig());
  const ts = nowIso();

  const r = getDb()
    .prepare(
      `INSERT INTO secret_realm_expeditions
       (user_id, realm_id, realm_name, state, nodes_json, pending_json, created_at)
       VALUES (?, ?, ?, 'active', ?, ?, ?)`
    )
    .run(userId, realm.id, realm.name, JSON.stringify(nodes), JSON.stringify(pending), ts);

  const expedition = {
    id: r.lastInsertRowid,
    realmId: realm.id,
    realmName: realm.name,
    state: 'active',
    nodes,
    pending,
    summary: null,
    createdAt: ts,
    completedAt: null,
  };

  return { expedition, resumed: false };
}

/** 校验秘境战斗开战参数（须在 startCombat 前调用） */
export function assertExpeditionCombatStart(userId, expeditionId, encounterId, enemyCount) {
  const row = getDb()
    .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ? AND user_id = ?')
    .get(expeditionId, userId);
  if (!row) throw new Error('EXPEDITION_NOT_FOUND');
  if (row.state !== 'active') throw new Error('EXPEDITION_NOT_ACTIVE');
  const exp = parseExpedition(row);
  if (exp.pending.combatResolved) {
    if (exp.pending.combatWon) throw new Error('COMBAT_ALREADY_WON');
    if (exp.pending.combatFled) throw new Error('COMBAT_ALREADY_FLED');
    throw new Error('COMBAT_ALREADY_RESOLVED');
  }
  if (exp.pending.activeCombatSessionId) {
    const sid = Number(exp.pending.activeCombatSessionId);
    const c = getDb()
      .prepare('SELECT state FROM combat_sessions WHERE id = ? AND leader_user_id = ?')
      .get(sid, userId);
    if (!c || c.state === 'closed' || c.state === 'ended') {
      delete exp.pending.activeCombatSessionId;
      saveExpedition(exp.id, {
        nodes: exp.nodes,
        pending: exp.pending,
        state: 'active',
        summary: null,
      });
    } else if (c.state === 'planning' || c.state === 'resolving') {
      throw new Error('COMBAT_ALREADY_ACTIVE');
    }
  }

  const idx = exp.pending.currentNodeIndex ?? 0;
  const node = exp.nodes[idx];
  const count = Math.max(1, Number(enemyCount) || 1);

  const realm = getRealm(exp.realmId);
  const allowedIds = new Set((realm?.combatEncounters ?? []).map((e) => e.encounterId));
  if (allowedIds.size && !allowedIds.has(encounterId)) {
    throw new Error('ENCOUNTER_NOT_IN_REALM');
  }

  if (node?.kind === 'combat') {
    if (node.encounterId !== encounterId) throw new Error('ENCOUNTER_MISMATCH');
    const expected = node.enemyCount ?? 1;
    if (count > expected) throw new Error('INVALID_ENEMY_COUNT');
    return exp;
  }

  const ce = exp.pending.combatEncounter;
  if (ce?.encounterId === encounterId) {
    if (count > (ce.enemyCount ?? 1)) throw new Error('INVALID_ENEMY_COUNT');
    return exp;
  }

  throw new Error('NOT_COMBAT_NODE');
}

/** 放弃/关闭战斗时解除探险与战斗会话的绑定（不标记 combatResolved，可再次开战） */
export function clearExpeditionActiveCombat(userId, combatSessionId) {
  const combatRow = getDb()
    .prepare('SELECT source, source_ref_json FROM combat_sessions WHERE id = ? AND leader_user_id = ?')
    .get(combatSessionId, userId);
  if (!combatRow || combatRow.source !== 'secret_realm') return;
  const sourceRef = combatRow.source_ref_json ? JSON.parse(combatRow.source_ref_json) : null;
  const expeditionId = sourceRef?.expeditionId;
  if (!expeditionId) return;

  const row = getDb()
    .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ? AND user_id = ?')
    .get(expeditionId, userId);
  if (!row || row.state !== 'active') return;
  const exp = parseExpedition(row);
  if (Number(exp.pending.activeCombatSessionId) !== Number(combatSessionId)) return;
  delete exp.pending.activeCombatSessionId;
  saveExpedition(exp.id, {
    nodes: exp.nodes,
    pending: exp.pending,
    state: 'active',
    summary: null,
  });
}

export function bindExpeditionCombatSession(expeditionId, userId, combatSessionId) {
  const row = getDb()
    .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ? AND user_id = ?')
    .get(expeditionId, userId);
  if (!row) throw new Error('EXPEDITION_NOT_FOUND');
  const exp = parseExpedition(row);
  exp.pending.activeCombatSessionId = combatSessionId;
  saveExpedition(exp.id, {
    nodes: exp.nodes,
    pending: exp.pending,
    state: 'active',
    summary: null,
  });
}

export function markExpeditionCombatResolved(userId, expeditionId, combatSessionId) {
  const combatRow = getDb()
    .prepare('SELECT * FROM combat_sessions WHERE id = ? AND leader_user_id = ?')
    .get(combatSessionId, userId);
  if (!combatRow) throw new Error('COMBAT_NOT_FOUND');
  if (combatRow.state !== 'ended') throw new Error('COMBAT_NOT_ENDED');

  const sourceRef = combatRow.source_ref_json ? JSON.parse(combatRow.source_ref_json) : null;
  if (combatRow.source !== 'secret_realm' || sourceRef?.expeditionId !== expeditionId) {
    throw new Error('COMBAT_EXPEDITION_MISMATCH');
  }

  const result = combatRow.result_json ? JSON.parse(combatRow.result_json) : null;

  const row = getDb()
    .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ? AND user_id = ?')
    .get(expeditionId, userId);
  if (!row) throw new Error('EXPEDITION_NOT_FOUND');
  if (row.state !== 'active') throw new Error('EXPEDITION_NOT_ACTIVE');
  const exp = parseExpedition(row);

  if (exp.pending.combatResolved && exp.pending.combatWon) {
    reconcileExpeditionPending(exp);
    saveExpedition(exp.id, {
      nodes: exp.nodes,
      pending: exp.pending,
      state: 'active',
      summary: null,
    });
    const fresh = getDb()
      .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ?')
      .get(expeditionId);
    return hydrateExpeditionRow(fresh);
  }

  const bound = Number(exp.pending.activeCombatSessionId);
  if (bound && bound !== Number(combatSessionId)) {
    throw new Error('COMBAT_SESSION_MISMATCH');
  }

  delete exp.pending.activeCombatSessionId;

  if (result?.outcome === 'lose') {
    exp.pending.combatResolved = true;
    exp.pending.combatWon = false;
    return failExpeditionFromCombat(exp, 'combat_defeat');
  }

  if (result?.outcome === 'flee') {
    exp.pending.combatResolved = true;
    exp.pending.combatWon = false;
    exp.pending.combatFled = true;
    advancePastCombatNode(exp);
    saveExpedition(exp.id, {
      nodes: exp.nodes,
      pending: exp.pending,
      state: 'active',
      summary: null,
    });
    const fresh = getDb()
      .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ?')
      .get(expeditionId);
    return hydrateExpeditionRow(fresh);
  }

  if (result?.outcome === 'win') {
    const combatExpCfg = explorationConfig().combatVictoryExp ?? {
      base: 80,
      perEnemy: 45,
      staminaBonus: 3,
    };
    const enemyN = Math.max(1, exp.pending.combatEncounter?.enemyCount ?? 1);
    const stamina = exp.pending.staminaSpent ?? 0;
    const gained =
      (combatExpCfg.base ?? 80) +
      (combatExpCfg.perEnemy ?? 45) * enemyN +
      (combatExpCfg.staminaBonus ?? 0) * stamina;
    const expResult = addExp(userId, gained);
    exp.pending.combatExpGained = gained;
    exp.pending.combatExpLevelUps = expResult.levelUps ?? [];
    exp.pending.combatResolved = true;
    exp.pending.combatWon = true;
    advancePastCombatNode(exp);
    saveExpedition(exp.id, {
      nodes: exp.nodes,
      pending: exp.pending,
      state: 'active',
      summary: null,
    });
    const fresh = getDb()
      .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ?')
      .get(expeditionId);
    return hydrateExpeditionRow(fresh);
  }

  exp.pending.combatResolved = true;
  exp.pending.combatWon = false;
  saveExpedition(exp.id, {
    nodes: exp.nodes,
    pending: exp.pending,
    state: 'active',
    summary: null,
  });
  const fresh = getDb()
    .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ?')
    .get(expeditionId);
  return hydrateExpeditionRow(fresh);
}

/** 同步客户端当前浏览到的节点下标（关闭弹窗后恢复进度） */
export function syncExpeditionProgress(userId, expeditionId, nodeIndex) {
  const row = getDb()
    .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ? AND user_id = ?')
    .get(expeditionId, userId);
  if (!row) throw new Error('EXPEDITION_NOT_FOUND');
  if (row.state !== 'active') throw new Error('EXPEDITION_NOT_ACTIVE');

  const exp = parseExpedition(row);
  const max = Math.max(0, exp.nodes.length - 1);
  const idx = Math.max(0, Math.min(Number(nodeIndex) || 0, max));
  exp.pending.currentNodeIndex = idx;
  saveExpedition(exp.id, {
    nodes: exp.nodes,
    pending: exp.pending,
    state: 'active',
    summary: null,
  });
  const fresh = getDb()
    .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ? AND user_id = ?')
    .get(expeditionId, userId);
  return { expedition: hydrateExpeditionRow(fresh) };
}

export function chooseExpedition(userId, expeditionId, nodeId, choiceId) {
  const row = getDb()
    .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ? AND user_id = ?')
    .get(expeditionId, userId);
  if (!row) throw new Error('EXPEDITION_NOT_FOUND');
  if (row.state !== 'active') throw new Error('EXPEDITION_NOT_ACTIVE');

  const exp = parseExpedition(row);
  const node = exp.nodes.find((n) => n.id === nodeId);
  if (!node || node.kind !== 'choice') throw new Error('NOT_A_CHOICE_NODE');
  if (exp.pending.choiceResolved) throw new Error('CHOICE_ALREADY_MADE');

  const se = exp.pending.specialEncounter;
  if (!se) throw new Error('NO_SPECIAL_ENCOUNTER');
  const choice = se.choices.find((c) => c.id === choiceId);
  if (!choice) throw new Error('INVALID_CHOICE');

  const outcome = resolveEncounter(choice.outcome ?? { type: 'none' }, userId);
  exp.pending.choiceResolved = true;
  exp.pending.choiceOutcome = outcome;
  exp.pending.choiceResultText = pickChoiceResultText(choice);

  const choiceIdx = exp.nodes.findIndex((n) => n.id === nodeId);
  const insertAt = choiceIdx + 1;
  const extra = [
    {
      id: `n_choice_${Date.now()}`,
      kind: 'narration',
      title: '抉择之后',
      text: exp.pending.choiceResultText,
    },
    {
      id: `n_choice_out_${Date.now()}`,
      kind: 'encounter',
      title: '抉择后果',
      text: encounterNodeText(outcome),
      encounter: outcome,
    },
  ];
  exp.nodes.splice(insertAt, 0, ...extra);
  exp.pending.currentNodeIndex = insertAt + extra.length;

  saveExpedition(exp.id, {
    nodes: exp.nodes,
    pending: exp.pending,
    state: 'active',
    summary: null,
  });

  return {
    expedition: { ...exp, nodes: exp.nodes, pending: exp.pending },
    insertedNodes: extra,
  };
}

export function completeExploration(userId, expeditionId) {
  const row = getDb()
    .prepare('SELECT * FROM secret_realm_expeditions WHERE id = ? AND user_id = ?')
    .get(expeditionId, userId);
  if (!row) throw new Error('EXPEDITION_NOT_FOUND');
  if (row.state !== 'active') throw new Error('EXPEDITION_NOT_ACTIVE');

  const exp = parseExpedition(row);
  const { pending } = exp;

  const choiceNode = exp.nodes.find((n) => n.kind === 'choice');
  if (choiceNode && !pending.choiceResolved) {
    throw new Error('CHOICE_REQUIRED');
  }

  if (pending.combatEncounter) {
    const combatIdx = exp.nodes.findIndex((n) => n.kind === 'combat');
    const cur = pending.currentNodeIndex ?? 0;
    if (combatIdx >= 0 && cur <= combatIdx && !pending.combatWon && !pending.combatFled) {
      throw new Error('COMBAT_REQUIRED');
    }
  }

  addSpiritStones(userId, pending.spiritStone);

  const staminaSpent = pending.staminaSpent ?? 0;
  const expFloor = staminaSpent * (explorationConfig().expFloorPerStamina ?? 10);
  let expeditionExpGained = 0;
  if (expFloor > 0) {
    const r = addExp(userId, expFloor);
    expeditionExpGained = expFloor;
    pending.expeditionExpGained = expFloor;
    pending.expeditionExpLevelUps = r.levelUps ?? [];
  }

  const lootItems = [];
  for (const spec of pending.lootSpecs) {
    let item;
    if (spec.itemType === '装备') {
      item = grantEquipment(userId, spec.templateId);
    } else if (spec.itemType === '丹药') {
      item = createPillItem(userId, spec.templateId);
    } else {
      item = createLootItem(userId, spec.templateId);
    }
    if (!item) continue;
    lootItems.push({
      id: item.id,
      templateId: item.templateId,
      name: item.name,
      rarity: item.rarity,
      type: item.type,
    });
  }

  const encounter = pending.encounterPre
    ? applyPreRolledEncounter(userId, pending.encounterPre)
    : resolveEncounter(pending.encounterEntry, userId);

  const summary = {
    realm: { id: exp.realmId, name: exp.realmName },
    staminaSpent: pending.staminaSpent,
    spiritStone: pending.spiritStone,
    expeditionExpGained: pending.expeditionExpGained ?? expeditionExpGained,
    expeditionExpLevelUps: pending.expeditionExpLevelUps ?? [],
    combatExpGained: pending.combatExpGained ?? 0,
    loot: lootItems,
    encounter,
    choiceEncounter: pending.choiceOutcome,
    microRolls: pending.microRolls ?? [],
    completedAt: nowIso(),
  };

  saveExpedition(exp.id, {
    nodes: exp.nodes,
    pending,
    state: 'completed',
    summary,
  });

  const user = getUserById(userId);
  return {
    expeditionId: exp.id,
    summary,
    cultivation: getCultivation(userId),
    user: publicUser(user),
    inventory: listInventory(userId),
  };
}
