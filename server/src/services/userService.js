import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import { hashPassword, verifyPassword } from './password.js';
import { randomInitialRoots, saveCultivation, ensureCultivation } from './cultivationService.js';
import { emptyAllocationStore, saveAllocationStore } from './characterStatsService.js';
import { syncUnspentPoints } from './characterStatsService.js';
import { getAllocationView } from './characterStatsService.js';
import { buildBattleStats } from './battleStatsService.js';
import { getVitals } from './combatVitalsService.js';
import { getStaminaState } from './staminaService.js';
import {
  clampSpiritStones,
  deductSpiritStones,
  addSpiritStones,
} from './spiritStoneService.js';
import { randomPlayerPortrait, normalizePortrait } from './portraitService.js';

export { deductSpiritStones, addSpiritStones };

function grantStarterSpell(userId, spellId) {
  const known = getConfig().spells?.spells?.some((s) => s.id === spellId);
  if (!known) return;
  getDb()
    .prepare(
      `INSERT INTO user_spells (user_id, spell_id, level) VALUES (?, ?, 1)
       ON CONFLICT(user_id, spell_id) DO NOTHING`
    )
    .run(userId, spellId);
}

export function getUserByUsername(username) {
  return getDb().prepare('SELECT * FROM users WHERE username = ?').get(username);
}

export function getUserById(userId) {
  return getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
}

export function getOrCreateUser(username) {
  const existing = getUserByUsername(username);
  if (existing) return existing;

  const staminaCfg = getConfig().stamina ?? { max: 160 };
  const ts = nowIso();
  const info = getDb()
    .prepare(
      `INSERT INTO users (username, password_hash, spirit_stones, stamina, stamina_updated_at, created_at, portrait)
       VALUES (?, NULL, ?, ?, ?, ?, ?)`
    )
    .run(username, 1000, staminaCfg.max ?? 160, ts, ts, randomPlayerPortrait());
  const user = getUserById(info.lastInsertRowid);
  initCultivationForUser(user.id);
  return user;
}

function initCultivationForUser(userId) {
  saveCultivation(userId, {
    realmId: 0,
    layer: 1,
    exp: 0,
    roots: randomInitialRoots(),
    buffs: {},
  });
  saveAllocationStore(userId, emptyAllocationStore());
  for (const sid of ['spell_body_strike', 'spell_mana_bolt']) {
    grantStarterSpell(userId, sid);
  }
}

export function registerUser(username, password) {
  const name = username.trim();
  if (name.length < 3 || name.length > 32) throw new Error('INVALID_USERNAME');
  if (!password || password.length < 6) throw new Error('PASSWORD_TOO_SHORT');
  if (getUserByUsername(name)) throw new Error('USERNAME_TAKEN');

  const staminaCfg = getConfig().stamina ?? { max: 160 };
  const ts = nowIso();
  const info = getDb()
    .prepare(
      `INSERT INTO users (username, password_hash, spirit_stones, stamina, stamina_updated_at, created_at, portrait)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(name, hashPassword(password), 1000, staminaCfg.max ?? 160, ts, ts, randomPlayerPortrait());
  const user = getUserById(info.lastInsertRowid);
  initCultivationForUser(user.id);
  return user;
}

export function loginUser(username, password) {
  const user = getUserByUsername(username.trim());
  if (!user) throw new Error('INVALID_CREDENTIALS');
  if (!user.password_hash) throw new Error('ACCOUNT_NEEDS_REGISTER');
  if (!verifyPassword(password, user.password_hash)) throw new Error('INVALID_CREDENTIALS');
  return user;
}

export function publicUser(row) {
  const cultivation = ensureCultivation(row);
  const stamina = getStaminaState(row);
  syncUnspentPoints(row.id);
  const battleStats = buildBattleStats(row);
  const vitals = getVitals(row, battleStats);
  const row2 = getDb().prepare('SELECT * FROM users WHERE id = ?').get(row.id);
  const statAllocation = getAllocationView(row2 ?? row);
  return {
    id: row.id,
    username: row.username,
    portrait: normalizePortrait(row.portrait),
    spiritStones: clampSpiritStones(row.spirit_stones),
    stamina: stamina.current,
    staminaMax: stamina.max,
    hasPassword: !!row.password_hash,
    activePetId: row.active_pet_id ?? null,
    cultivation,
    battleStats,
    statAllocation,
    vitals,
    sect: (() => {
      try {
        return row.sect_json ? JSON.parse(row.sect_json) : null;
      } catch {
        return null;
      }
    })(),
  };
}
