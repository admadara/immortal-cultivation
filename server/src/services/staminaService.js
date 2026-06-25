import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';

function staminaConfig() {
  return getConfig().stamina ?? { max: 160, recover: { amount: 1, intervalSec: 300 } };
}

/** 按离线时间恢复体力并写库 */
export function syncStamina(userRow) {
  const cfg = staminaConfig();
  const max = cfg.max ?? 160;
  const intervalMs = (cfg.recover?.intervalSec ?? 300) * 1000;
  const perTick = cfg.recover?.amount ?? 1;

  let stamina = userRow.stamina ?? max;
  const updatedAt = new Date(userRow.stamina_updated_at || 0).getTime();
  const elapsed = Date.now() - updatedAt;
  if (elapsed >= intervalMs && stamina < max) {
    const ticks = Math.floor(elapsed / intervalMs);
    stamina = Math.min(max, stamina + ticks * perTick);
    getDb()
      .prepare('UPDATE users SET stamina = ?, stamina_updated_at = ? WHERE id = ?')
      .run(stamina, nowIso(), userRow.id);
    userRow.stamina = stamina;
    userRow.stamina_updated_at = nowIso();
  }
  return stamina;
}

export function getStaminaState(userRow) {
  const cfg = staminaConfig();
  const stamina = syncStamina(userRow);
  return {
    current: stamina,
    max: cfg.max ?? 160,
    recoverEverySec: cfg.recover?.intervalSec ?? 300,
    recoverAmount: cfg.recover?.amount ?? 1,
  };
}

export function deductStamina(userId, amount) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) throw new Error('USER_NOT_FOUND');
  syncStamina(row);
  if (row.stamina < amount) return false;
  const ts = nowIso();
  getDb()
    .prepare('UPDATE users SET stamina = stamina - ?, stamina_updated_at = ? WHERE id = ?')
    .run(amount, ts, userId);
  return true;
}
