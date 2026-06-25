import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import { getUserById } from './userService.js';
import { getSectMember, saveSect } from './sectMember.js';
import { addSpiritStones } from './userService.js';
import { addExp } from './cultivationService.js';
import { buildSectCombatPreview } from './combatService.js';

const DAILY_PREFIX = 'daily_';

function dailyCfg() {
  return getConfig().sect?.dailyTasks ?? {
    refreshHour: 12,
    timezone: 'Asia/Shanghai',
    count: 10,
    pool: [],
  };
}

function shanghaiParts(date = new Date()) {
  const tz = dailyCfg().timezone || 'Asia/Shanghai';
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
  };
}

/** 任务榜周期 ID：每日 refreshHour（默认 12:00）后算新一天 */
export function getDailyTaskPeriodId(date = new Date()) {
  const { refreshHour } = dailyCfg();
  const p = shanghaiParts(date);
  let y = p.year;
  let m = p.month;
  let d = p.day;
  if (p.hour < refreshHour) {
    const prev = new Date(Date.UTC(y, m - 1, d - 1));
    y = prev.getUTCFullYear();
    m = prev.getUTCMonth() + 1;
    d = prev.getUTCDate();
  }
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function pickRandom(pool, n) {
  const arr = [...pool];
  const out = [];
  while (out.length < n && arr.length) {
    const i = Math.floor(Math.random() * arr.length);
    out.push(arr.splice(i, 1)[0]);
  }
  return out;
}

function poolForSect(sectId) {
  const pool = dailyCfg().pool ?? [];
  return pool.filter((t) => {
    if (!t.sectIds?.length) return true;
    return t.sectIds.includes(sectId);
  });
}

function deleteDailyTasks(userId) {
  getDb()
    .prepare(
      `DELETE FROM user_sect_tasks WHERE user_id = ? AND task_id LIKE ?`
    )
    .run(userId, `${DAILY_PREFIX}%`);
}

function taskProgressPayload(userId, periodId, template) {
  const progress = { period: periodId, def: template };
  if (template?.type === 'combat') {
    progress.combatPreview = buildSectCombatPreview(userId, template);
  }
  return progress;
}

function insertDailyTask(userId, periodId, index, template) {
  const taskId = `${DAILY_PREFIX}${periodId}_${index}`;
  const ts = nowIso();
  getDb()
    .prepare(
      `INSERT INTO user_sect_tasks (user_id, task_id, status, progress_json, updated_at)
       VALUES (?, ?, 'available', ?, ?)`
    )
    .run(userId, taskId, JSON.stringify(taskProgressPayload(userId, periodId, template)), ts);
  return taskId;
}

function ensureCombatPreviews(userId, rows) {
  const ts = nowIso();
  for (const row of rows) {
    let progress = {};
    let def = {};
    try {
      progress = JSON.parse(row.progress_json || '{}');
      def = progress.def ?? {};
    } catch {
      continue;
    }
    if (def.type !== 'combat' || progress.combatPreview?.enemies?.length) continue;
    const preview = buildSectCombatPreview(userId, def);
    if (!preview) continue;
    progress.combatPreview = preview;
    getDb()
      .prepare(
        `UPDATE user_sect_tasks SET progress_json = ?, updated_at = ? WHERE user_id = ? AND task_id = ?`
      )
      .run(JSON.stringify(progress), ts, userId, row.task_id);
  }
}

/** 若跨刷新周期则重建 10 条随机日常任务 */
export function ensureDailyTasks(userId) {
  const member = getSectMember(getUserById(userId));
  if (!member?.sectId) return { refreshed: false, period: null };

  const period = getDailyTaskPeriodId();
  if (member.dailyTaskPeriod === period) return { refreshed: false, period };

  const pool = poolForSect(member.sectId);
  const count = Math.min(dailyCfg().count ?? 10, pool.length);
  if (!count) return { refreshed: false, period };

  deleteDailyTasks(userId);
  const picked = pickRandom(pool, count);
  const ids = picked.map((t, i) => insertDailyTask(userId, period, i, t));

  member.dailyTaskPeriod = period;
  member.dailyTaskIds = ids;
  member.dailyTaskDefs = picked;
  saveSect(userId, member);
  return { refreshed: true, period, count: ids.length };
}

function parseDailyTaskIndex(taskId) {
  const m = String(taskId).match(/^daily_\d{4}-\d{2}-\d{2}_(\d+)$/);
  return m ? Number(m[1]) : null;
}

/** 接取时曾清空 progress.def 的损坏行，从 member 快照恢复 */
export function repairCorruptedDailyTasks(userId) {
  const member = getSectMember(getUserById(userId));
  if (!member?.sectId) return;

  const rows = getDb()
    .prepare(
      `SELECT * FROM user_sect_tasks WHERE user_id = ? AND task_id LIKE ?`
    )
    .all(userId, `${DAILY_PREFIX}%`);

  const pool = poolForSect(member.sectId);
  const ts = nowIso();

  for (const row of rows) {
    let progress = {};
    try {
      progress = JSON.parse(row.progress_json || '{}');
    } catch {
      progress = {};
    }
    if (progress.def?.type) continue;

    const idx = parseDailyTaskIndex(row.task_id);
    const def =
      idx != null && Array.isArray(member.dailyTaskDefs)
        ? member.dailyTaskDefs[idx]
        : null;

    if (def) {
      const merged = {
        ...progress,
        period: progress.period ?? member.dailyTaskPeriod,
        def,
      };
      if (def.type === 'combat' && !merged.combatPreview) {
        merged.combatPreview = buildSectCombatPreview(userId, def);
      }
      getDb()
        .prepare(
          `UPDATE user_sect_tasks SET progress_json = ?, updated_at = ? WHERE user_id = ? AND task_id = ?`
        )
        .run(JSON.stringify(merged), ts, userId, row.task_id);
      continue;
    }

    if (row.status === 'completed') continue;

    const fallback = pickRandom(pool, 1)[0];
    if (!fallback) continue;

    const status = row.status === 'active' ? 'available' : row.status;
    getDb()
      .prepare(
        `UPDATE user_sect_tasks SET status = ?, progress_json = ?, updated_at = ? WHERE user_id = ? AND task_id = ?`
      )
      .run(
        status,
        JSON.stringify({
          period: member.dailyTaskPeriod ?? getDailyTaskPeriodId(),
          def: fallback,
        }),
        ts,
        userId,
        row.task_id
      );
  }
}

export function isDailyTaskId(taskId) {
  return String(taskId).startsWith(DAILY_PREFIX);
}

export function getDailyTaskDef(userId, taskId) {
  const row = getDb()
    .prepare('SELECT * FROM user_sect_tasks WHERE user_id = ? AND task_id = ?')
    .get(userId, taskId);
  if (!row) return null;
  try {
    const progress = JSON.parse(row.progress_json || '{}');
    return progress.def ?? null;
  } catch {
    return null;
  }
}

export function listDailyTasks(userId) {
  const member = getSectMember(getUserById(userId));
  if (!member) return [];
  ensureDailyTasks(userId);
  repairCorruptedDailyTasks(userId);

  const rows = getDb()
    .prepare(
      `SELECT * FROM user_sect_tasks WHERE user_id = ? AND task_id LIKE ? ORDER BY task_id`
    )
    .all(userId, `${DAILY_PREFIX}%`);

  ensureCombatPreviews(userId, rows);

  return rows.map((row) => {
    let progress = {};
    let def = {};
    try {
      progress = JSON.parse(row.progress_json || '{}');
      def = progress.def ?? {};
    } catch {
      /* ignore */
    }
    return {
      ...def,
      id: row.task_id,
      status: row.status,
      progress,
      combatPreview: progress.combatPreview ?? null,
      daily: true,
      refreshHint: `每日 ${dailyCfg().refreshHour ?? 12}:00 刷新（北京时间）`,
    };
  });
}

export function applyTaskRewards(userId, member, rewards) {
  if (!rewards) return {};
  if (rewards.contrib) member.contrib = (member.contrib ?? 0) + rewards.contrib;
  if (rewards.spiritStone) addSpiritStones(userId, rewards.spiritStone);
  let expResult = null;
  if (rewards.exp) {
    expResult = addExp(userId, rewards.exp);
  }
  saveSect(userId, member);
  return { expResult, expGained: rewards.exp ?? 0 };
}

export function dailyTasksMeta() {
  const period = getDailyTaskPeriodId();
  return {
    period,
    refreshHour: dailyCfg().refreshHour ?? 12,
    timezone: dailyCfg().timezone ?? 'Asia/Shanghai',
    count: dailyCfg().count ?? 10,
  };
}
