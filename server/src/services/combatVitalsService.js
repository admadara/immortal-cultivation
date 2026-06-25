import { getDb } from '../db/index.js';
import { buildBattleStats } from './battleStatsService.js';

function vitalsFromRow(userRow, derived) {
  let stored = null;
  if (userRow.combat_vitals_json) {
    try {
      stored = JSON.parse(userRow.combat_vitals_json);
    } catch {
      stored = null;
    }
  }
  const hp = Math.min(derived.maxHp, Math.max(0, stored?.hp ?? derived.maxHp));
  const mp = Math.min(derived.maxMp, Math.max(0, stored?.mp ?? derived.maxMp));
  return { hp, mp, maxHp: derived.maxHp, maxMp: derived.maxMp };
}

/** @param {{ maxHp: number, maxMp: number }} [derived] 已算好的战斗属性时可传入，避免重复计算 */
export function getVitals(userRow, derived = null) {
  const stats = derived ?? buildBattleStats(userRow);
  return vitalsFromRow(userRow, stats);
}

export function saveVitals(userId, hp, mp) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const { maxHp, maxMp } = getVitals(row);
  const payload = {
    hp: Math.min(maxHp, Math.max(0, Math.floor(hp))),
    mp: Math.min(maxMp, Math.max(0, Math.floor(mp))),
  };
  getDb()
    .prepare('UPDATE users SET combat_vitals_json = ? WHERE id = ?')
    .run(JSON.stringify(payload), userId);
  return { ...payload, maxHp, maxMp };
}

export function syncVitalsFromCombatSession(userId, session) {
  const player = session.party?.find((u) => u.type === 'player');
  if (!player) return getVitals(getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId));
  return saveVitals(userId, player.hp, player.mp);
}

export function restoreVitals(userId, { hpPct = 0, mpPct = 0, hpFlat = 0, mpFlat = 0 }) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const cur = getVitals(row);
  const hp = Math.min(cur.maxHp, cur.hp + hpFlat + Math.floor(cur.maxHp * hpPct));
  const mp = Math.min(cur.maxMp, cur.mp + mpFlat + Math.floor(cur.maxMp * mpPct));
  return saveVitals(userId, hp, mp);
}

export function fullRestoreVitals(userId) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const cur = getVitals(row);
  return saveVitals(userId, cur.maxHp, cur.maxMp);
}
