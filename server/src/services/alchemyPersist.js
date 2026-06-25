import { getDb, nowIso } from '../db/index.js';
import { cloneAttrs, zeroAttrs } from '../alchemy/attrs.js';
import { normalizeHerbsUsedCounts } from './pillCraftBonus.js';

const memoryCache = new Map();

export function hydrateSession(row) {
  if (!row) return null;
  const session = {
    id: row.id,
    userId: row.user_id,
    status: row.status,
    tick: row.tick,
    liquid: JSON.parse(row.liquid_json),
    cauldron: JSON.parse(row.cauldron_json),
    pendingHerb: row.pending_herb_json ? JSON.parse(row.pending_herb_json) : null,
    cauldronEquip: JSON.parse(row.cauldron_snapshot_json),
    pillFire: JSON.parse(row.pill_fire_snapshot_json),
    cauldronItemId: row.cauldron_item_id,
    pillFireItemId: row.pill_fire_item_id,
    temperature: row.temperature,
    herbsUsedCounts: normalizeHerbsUsedCounts(JSON.parse(row.herbs_used_json)),
    sessionHerbCost: row.session_herb_cost ?? 0,
    resultPillId: row.result_pill_id,
    explodeReason: row.explode_reason,
  };
  memoryCache.set(session.id, session);
  return session;
}

export function saveSession(session) {
  const ts = nowIso();
  getDb()
    .prepare(
      `UPDATE alchemy_sessions SET
        status = ?, tick = ?, liquid_json = ?, cauldron_json = ?, pending_herb_json = ?,
        pill_fire_snapshot_json = ?, temperature = ?, herbs_used_json = ?,
        session_herb_cost = ?, result_pill_id = ?, explode_reason = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(
      session.status,
      session.tick,
      JSON.stringify(session.liquid),
      JSON.stringify(session.cauldron),
      session.pendingHerb ? JSON.stringify(session.pendingHerb) : null,
      JSON.stringify(session.pillFire),
      session.temperature,
      JSON.stringify(session.herbsUsedCounts ?? {}),
      session.sessionHerbCost ?? 0,
      session.resultPillId ?? null,
      session.explodeReason ?? null,
      ts,
      session.id
    );
  memoryCache.set(session.id, session);
}

export function insertSession(session) {
  const ts = nowIso();
  getDb()
    .prepare(
      `INSERT INTO alchemy_sessions (
        id, user_id, status, tick, liquid_json, cauldron_json, pending_herb_json,
        cauldron_snapshot_json, pill_fire_snapshot_json, cauldron_item_id, pill_fire_item_id,
        temperature, herbs_used_json, session_herb_cost, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      session.id,
      session.userId,
      session.status,
      session.tick,
      JSON.stringify(session.liquid),
      JSON.stringify(session.cauldron),
      null,
      JSON.stringify(session.cauldronEquip),
      JSON.stringify(session.pillFire),
      session.cauldronItemId,
      session.pillFireItemId,
      session.temperature,
      JSON.stringify(session.herbsUsedCounts ?? {}),
      session.sessionHerbCost ?? 0,
      ts,
      ts
    );
  memoryCache.set(session.id, session);
}

export function getSessionFromDb(sessionId) {
  if (memoryCache.has(sessionId)) return memoryCache.get(sessionId);
  const row = getDb().prepare('SELECT * FROM alchemy_sessions WHERE id = ?').get(sessionId);
  return hydrateSession(row);
}

export function getActiveSessionForUser(userId) {
  for (const s of memoryCache.values()) {
    if (s.userId === userId && s.status === 'active') return s;
  }
  const row = getDb()
    .prepare(`SELECT * FROM alchemy_sessions WHERE user_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 1`)
    .get(userId);
  return hydrateSession(row);
}

export function markSessionEnded(session) {
  const ts = nowIso();
  getDb()
    .prepare(`UPDATE alchemy_sessions SET status = ?, result_pill_id = ?, explode_reason = ?, updated_at = ? WHERE id = ?`)
    .run(session.status, session.resultPillId ?? null, session.explodeReason ?? null, ts, session.id);
  memoryCache.delete(session.id);
}
