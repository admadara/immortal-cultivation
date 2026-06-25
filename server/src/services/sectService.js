import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import { getUserById, deductSpiritStones, addSpiritStones, publicUser } from './userService.js';
import { getItem } from './itemService.js';
import { grantSpell, listUserSpells, previewSpellCatalogForSect } from './spellService.js';
import { createEggItem } from './petService.js';
import { createItemForUser } from './itemService.js';
import { grantEquipment } from './equipmentService.js';
import { trySectTaskEquipmentReward } from './equipmentLootService.js';
import { grantSpiritSeed } from './spiritFieldService.js';
import { startCombat, buildSectCombatPreview } from './combatService.js';
import { getSectMember, saveSect } from './sectMember.js';
import {
  ensureDailyTasks,
  listDailyTasks,
  getDailyTaskDef,
  applyTaskRewards,
  dailyTasksMeta,
  isDailyTaskId,
} from './sectDailyTasks.js';

export { getSectMember, saveSect };
function getSectsList() {
  const root = getConfig().sect;
  if (Array.isArray(root.sects)) return root.sects;
  if (root.id) return [root];
  return [];
}

export function getSectDef(sectId) {
  const def = getSectsList().find((s) => s.id === sectId);
  if (!def) throw new Error('SECT_NOT_FOUND');
  return def;
}

function memberSectDef(member) {
  if (!member?.sectId) return null;
  try {
    return getSectDef(member.sectId);
  } catch {
    return null;
  }
}

/** 拜师后终身绑定 sectId，不可改派 */
export function joinSect(userId, sectId) {
  if (!sectId) throw new Error('SECT_ID_REQUIRED');
  const cfg = getSectDef(sectId);
  const user = getUserById(userId);
  const existing = getSectMember(user);
  if (existing) {
    if (existing.sectId !== sectId) throw new Error('SECT_CANNOT_SWITCH');
    throw new Error('ALREADY_IN_SECT');
  }
  if (cfg.joinCost?.spiritStone && !deductSpiritStones(userId, cfg.joinCost.spiritStone)) {
    throw new Error('NOT_ENOUGH_SPIRIT_STONES');
  }
  const sect = {
    sectId: cfg.id,
    sectName: cfg.name,
    joinedAt: nowIso(),
    contrib: 0,
  };
  saveSect(userId, sect);
  for (const sid of cfg.joinStarterSpells ?? []) {
    grantSpell(userId, sid);
  }
  if (cfg.joinEquipment) {
    try {
      grantEquipment(userId, cfg.joinEquipment);
    } catch {
      /* ignore if already exists */
    }
  }
  ensureDailyTasks(userId);
  return sect;
}

function initTasks(userId, cfg) {
  const ts = nowIso();
  for (const t of cfg.tasks ?? []) {
    getDb()
      .prepare(
        `INSERT INTO user_sect_tasks (user_id, task_id, status, progress_json, updated_at)
         VALUES (?, ?, 'available', '{}', ?)
         ON CONFLICT(user_id, task_id) DO NOTHING`
      )
      .run(userId, t.id, ts);
  }
}

export function listTasks(userId) {
  return listDailyTasks(userId);
}

function getTaskRow(userId, taskId) {
  return getDb()
    .prepare('SELECT * FROM user_sect_tasks WHERE user_id = ? AND task_id = ?')
    .get(userId, taskId);
}

function parseTaskProgress(row) {
  if (!row?.progress_json) return {};
  try {
    const p = JSON.parse(row.progress_json);
    return p && typeof p === 'object' ? p : {};
  } catch {
    return {};
  }
}

function setTask(userId, taskId, status, progress = {}) {
  getDb()
    .prepare(
      `INSERT INTO user_sect_tasks (user_id, task_id, status, progress_json, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, task_id) DO UPDATE SET status = excluded.status, progress_json = excluded.progress_json, updated_at = excluded.updated_at`
    )
    .run(userId, taskId, status, JSON.stringify(progress), nowIso());
}

function taskDefForMember(member, taskId, userId) {
  if (isDailyTaskId(taskId)) {
    const def = getDailyTaskDef(userId, taskId);
    if (!def) throw new Error('TASK_NOT_FOUND');
    return { ...def, id: taskId };
  }
  const cfg = memberSectDef(member);
  if (!cfg) throw new Error('NOT_IN_SECT');
  const def = (cfg.tasks ?? []).find((t) => t.id === taskId);
  if (!def) throw new Error('TASK_NOT_FOUND');
  return def;
}

export function acceptTask(userId, taskId) {
  const member = getSectMember(getUserById(userId));
  if (!member) throw new Error('NOT_IN_SECT');
  const row = getTaskRow(userId, taskId);
  if (!row) throw new Error('TASK_NOT_FOUND');
  if (row.status !== 'available') throw new Error('TASK_NOT_AVAILABLE');
  const def = taskDefForMember(member, taskId, userId);
  const progress = parseTaskProgress(row);
  if (def.type === 'combat' && !progress.combatPreview) {
    progress.combatPreview = buildSectCombatPreview(userId, def);
  }
  setTask(userId, taskId, 'active', progress);
  return def;
}

export function submitTaskItem(userId, taskId, itemId) {
  const member = getSectMember(getUserById(userId));
  if (!member) throw new Error('NOT_IN_SECT');
  const row = getTaskRow(userId, taskId);
  if (!row || row.status !== 'active') throw new Error('TASK_NOT_ACTIVE');
  const def = taskDefForMember(member, taskId, userId);
  if (def.type !== 'submit_item') throw new Error('INVALID_TASK');

  const item = getItem(itemId, userId);
  if (!item || item.templateId !== def.templateId) throw new Error('WRONG_ITEM');

  getDb().prepare('DELETE FROM items WHERE id = ? AND user_id = ?').run(itemId, userId);

  const { expGained, expResult } = applyTaskRewards(userId, member, def.rewards);
  const progress = parseTaskProgress(row);
  setTask(userId, taskId, 'completed', { ...progress, submitted: 1 });
  const equipmentDrop = trySectTaskEquipmentReward(userId);
  return { member, rewards: def.rewards, equipmentDrop, expGained, expResult };
}

export function startTaskCombat(userId, taskId) {
  const member = getSectMember(getUserById(userId));
  if (!member) throw new Error('NOT_IN_SECT');
  const def = taskDefForMember(member, taskId, userId);
  if (def.type !== 'combat') throw new Error('INVALID_TASK');

  const session = startCombat(
    userId,
    {
      source: 'sect_quest',
      sourceRef: { taskId },
      encounterId: def.encounterId,
      enemyCount: def.enemyCount ?? 1,
    },
    { trustedSource: true }
  );
  const row = getTaskRow(userId, taskId);
  const progress = parseTaskProgress(row);
  setTask(userId, taskId, 'active', {
    ...progress,
    combatStarted: true,
    combatSessionId: session.id,
  });
  return session;
}

export function completeTaskAfterCombat(userId, taskId, combatSessionId) {
  const member = getSectMember(getUserById(userId));
  if (!member) throw new Error('NOT_IN_SECT');
  const def = taskDefForMember(member, taskId, userId);
  if (def.type !== 'combat') throw new Error('INVALID_TASK');

  const taskRow = getTaskRow(userId, taskId);
  if (!taskRow || taskRow.status !== 'active') throw new Error('TASK_NOT_ACTIVE');

  const combatRow = getDb()
    .prepare('SELECT * FROM combat_sessions WHERE id = ? AND leader_user_id = ?')
    .get(combatSessionId, userId);
  if (!combatRow) throw new Error('COMBAT_NOT_FOUND');
  if (combatRow.state !== 'ended') throw new Error('COMBAT_NOT_ENDED');
  if (combatRow.source !== 'sect_quest') throw new Error('COMBAT_SOURCE_MISMATCH');

  const sourceRef = combatRow.source_ref_json ? JSON.parse(combatRow.source_ref_json) : null;
  if (sourceRef?.taskId !== taskId) throw new Error('COMBAT_TASK_MISMATCH');

  const progress = parseTaskProgress(taskRow);
  if (
    progress.combatSessionId != null &&
    Number(progress.combatSessionId) !== Number(combatSessionId)
  ) {
    throw new Error('COMBAT_SESSION_MISMATCH');
  }

  const result = combatRow.result_json ? JSON.parse(combatRow.result_json) : null;
  const won = result?.outcome === 'win';
  if (def.mustWin && !won) {
    setTask(userId, taskId, 'active', { ...progress, failed: true, combatSessionId });
    return { completed: false };
  }
  const { expGained, expResult } = applyTaskRewards(userId, member, def.rewards);
  setTask(userId, taskId, 'completed', { ...progress, won: true, combatSessionId });
  const equipmentDrop = trySectTaskEquipmentReward(userId);
  return { completed: true, member, rewards: def.rewards, equipmentDrop, expGained, expResult };
}

export function donate(userId, tierIndex) {
  const member = getSectMember(getUserById(userId));
  if (!member) throw new Error('NOT_IN_SECT');
  const cfg = memberSectDef(member);
  if (!cfg) throw new Error('NOT_IN_SECT');
  const tier = cfg.donateTiers[tierIndex];
  if (!tier) throw new Error('INVALID_TIER');
  if (!deductSpiritStones(userId, tier.spiritStone)) {
    throw new Error('NOT_ENOUGH_SPIRIT_STONES');
  }
  member.contrib += tier.contrib ?? 0;
  saveSect(userId, member);
  const granted = [];
  for (const r of tier.rewards ?? []) {
    if (r.templateId?.startsWith('egg_')) {
      for (let i = 0; i < (r.qty ?? 1); i++) {
        granted.push(createEggItem(userId, r.templateId));
      }
    } else if (r.templateId?.startsWith('eq_')) {
      for (let i = 0; i < (r.qty ?? 1); i++) {
        granted.push(grantEquipment(userId, r.templateId));
      }
    } else if (r.templateId?.startsWith('seed_')) {
      for (let i = 0; i < (r.qty ?? 1); i++) {
        granted.push(grantSpiritSeed(userId, r.templateId));
      }
    } else {
      for (let i = 0; i < (r.qty ?? 1); i++) {
        granted.push(createItemForUser(userId, r.templateId));
      }
    }
  }
  return { member, granted };
}

export function getSectOverview(userId) {
  const user = getUserById(userId);
  const member = getSectMember(user);
  const memberDef = member ? memberSectDef(member) : null;
  if (member) ensureDailyTasks(userId);
  return {
    sects: getSectsList().map((s) => ({
      id: s.id,
      name: s.name,
      school: s.school,
      trait: s.trait,
      desc: s.desc,
      backgroundKey: s.backgroundKey,
      backgroundPosition: s.backgroundPosition,
      joinCost: s.joinCost,
    })),
    sect: memberDef,
    member,
    tasks: member ? listDailyTasks(userId) : [],
    dailyTasksMeta: member ? dailyTasksMeta() : null,
    spells: listUserSpells(userId),
    spellCatalog: member ? previewSpellCatalogForSect(member.sectId, userId) : [],
    spellProgression: getConfig().spells.spellProgression,
    donateTiers: memberDef?.donateTiers ?? [],
  };
}
