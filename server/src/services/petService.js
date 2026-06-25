import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import {
  STAT_KEYS,
  defaultStats,
  emptyAllocationStore,
  getDerivedCombat,
} from './characterStatsService.js';
import { realmLabel } from './statGenService.js';
import { deductSpiritStones, getUserById } from './userService.js';
import { getItem, createItemForUser } from './itemService.js';
import { findTemplate } from './itemFactory.js';

function speciesCfg(speciesId) {
  return getConfig().pets.species[speciesId];
}

function pointsPerPetLevel() {
  return getConfig().statProgression?.pointsPerLayer ?? 5;
}

/** 妖兽等级累计应得自由点：1级0点，每升1级+5（与角色每层一致） */
export function totalStatPointsForPetLevel(level) {
  const lv = Math.max(1, level ?? 1);
  return Math.max(0, lv - 1) * pointsPerPetLevel();
}

export function parsePetAllocationStore(petRow) {
  if (!petRow?.stats_json) return emptyAllocationStore();
  try {
    const j = JSON.parse(petRow.stats_json);
    if (j && typeof j === 'object' && j.allocated && typeof j.unspent === 'number') {
      const allocated = { ...Object.fromEntries(STAT_KEYS.map((k) => [k, 0])), ...j.allocated };
      return { allocated, unspent: Math.max(0, j.unspent) };
    }
    const base = defaultStats();
    const allocated = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
    let legacySum = 0;
    for (const k of STAT_KEYS) {
      if (typeof j[k] === 'number') {
        allocated[k] = Math.max(0, Math.floor(j[k]) - (base[k] ?? 0));
        legacySum += allocated[k];
      }
    }
    const earned = totalStatPointsForPetLevel(petRow.level);
    return { allocated, unspent: Math.max(0, earned - legacySum) };
  } catch {
    return emptyAllocationStore();
  }
}

function savePetAllocationStore(petId, userId, store) {
  getDb()
    .prepare('UPDATE pets SET stats_json = ? WHERE id = ? AND user_id = ?')
    .run(JSON.stringify(store), petId, userId);
}

export function syncPetUnspentPoints(petId, userId) {
  const row = getDb()
    .prepare('SELECT * FROM pets WHERE id = ? AND user_id = ?')
    .get(petId, userId);
  if (!row) return null;
  const store = parsePetAllocationStore(row);
  const earned = totalStatPointsForPetLevel(row.level);
  const spent = STAT_KEYS.reduce((s, k) => s + (store.allocated[k] ?? 0), 0);
  store.unspent = Math.max(0, earned - spent);
  savePetAllocationStore(petId, userId, store);
  return store;
}

export function computePetStats(petRow) {
  const store = parsePetAllocationStore(petRow);
  const base = defaultStats();
  const stats = { ...base };
  for (const k of STAT_KEYS) {
    stats[k] = (base[k] ?? 0) + (store.allocated[k] ?? 0);
  }
  return stats;
}

export function petCombatStats(petRow) {
  const stats = computePetStats(petRow);
  return { ...stats, ...getDerivedCombat(stats) };
}

function levelToRealm(level) {
  const lv = Math.max(1, level);
  return { realmId: Math.floor((lv - 1) / 10), realmLayer: ((lv - 1) % 10) + 1 };
}

export function parsePetRow(row) {
  if (!row) return null;
  syncPetUnspentPoints(row.id, row.user_id);
  const fresh = getDb().prepare('SELECT * FROM pets WHERE id = ?').get(row.id);
  const stats = computePetStats(fresh);
  const statAllocation = parsePetAllocationStore(fresh);
  const derived = getDerivedCombat(stats);
  const sp = speciesCfg(fresh.species_id);
  const { realmId, realmLayer } = levelToRealm(fresh.level);
  const rl = realmLabel(realmId, realmLayer);
  return {
    id: fresh.id,
    userId: fresh.user_id,
    speciesId: fresh.species_id,
    name: fresh.name,
    level: fresh.level,
    realmId,
    realmLayer,
    realmName: rl.realmName,
    realmLabel: rl.label,
    exp: fresh.exp,
    portrait: sp?.portrait ?? '兽',
    stats,
    statAllocation,
    maxHp: derived.maxHp,
    maxMp: derived.maxMp,
    skills: sp?.skills ?? [],
  };
}

export function listPets(userId) {
  const rows = getDb()
    .prepare('SELECT * FROM pets WHERE user_id = ? ORDER BY id DESC')
    .all(userId);
  return rows.map(parsePetRow);
}

export function getPet(petId, userId) {
  const row = getDb()
    .prepare('SELECT * FROM pets WHERE id = ? AND user_id = ?')
    .get(petId, userId);
  return parsePetRow(row);
}

export function allocatePetStatPoints(userId, petId, deltas) {
  const row = getDb()
    .prepare('SELECT * FROM pets WHERE id = ? AND user_id = ?')
    .get(petId, userId);
  if (!row) throw new Error('PET_NOT_FOUND');
  syncPetUnspentPoints(petId, userId);
  const fresh = getDb()
    .prepare('SELECT * FROM pets WHERE id = ? AND user_id = ?')
    .get(petId, userId);
  const store = parsePetAllocationStore(fresh);
  let cost = 0;
  for (const k of STAT_KEYS) {
    const d = deltas[k];
    if (d == null || d === 0) continue;
    if (d < 0) throw new Error('INVALID_ALLOCATION');
    cost += d;
    store.allocated[k] = (store.allocated[k] ?? 0) + d;
  }
  if (cost > store.unspent) throw new Error('NOT_ENOUGH_STAT_POINTS');
  store.unspent -= cost;
  savePetAllocationStore(petId, userId, store);
  return getPet(petId, userId);
}

export function setActivePet(userId, petId) {
  if (petId != null) {
    const p = getPet(petId, userId);
    if (!p) throw new Error('PET_NOT_FOUND');
  }
  getDb().prepare('UPDATE users SET active_pet_id = ? WHERE id = ?').run(petId, userId);
}

function insertPet(userId, speciesId, name) {
  const statsJson = JSON.stringify(emptyAllocationStore());
  const ts = nowIso();
  const r = getDb()
    .prepare(
      `INSERT INTO pets (user_id, species_id, name, level, exp, stats_json, created_at)
       VALUES (?, ?, ?, 1, 0, ?, ?)`
    )
    .run(userId, speciesId, name, statsJson, ts);
  return getPet(r.lastInsertRowid, userId);
}

export function hatchEgg(userId, itemId) {
  const item = getItem(itemId, userId);
  if (!item || item.type !== '妖兽蛋') throw new Error('NOT_AN_EGG');
  const speciesId = item.meta?.speciesId;
  if (!speciesId) throw new Error('INVALID_EGG');

  const cfg = getConfig().pets.hatch;
  if (cfg.spiritStone && !deductSpiritStones(userId, cfg.spiritStone)) {
    throw new Error('NOT_ENOUGH_SPIRIT_STONES');
  }

  getDb().prepare('DELETE FROM items WHERE id = ? AND user_id = ?').run(itemId, userId);

  const sp = speciesCfg(speciesId);
  const pet = insertPet(userId, speciesId, sp.name);
  const user = getUserById(userId);
  if (!user.active_pet_id) setActivePet(userId, pet.id);
  return pet;
}

export function trainPet(userId, petId) {
  const petRow = getDb()
    .prepare('SELECT * FROM pets WHERE id = ? AND user_id = ?')
    .get(petId, userId);
  if (!petRow) throw new Error('PET_NOT_FOUND');

  const cfg = getConfig().pets.train;
  if (!deductSpiritStones(userId, cfg.feedCostSpiritStone ?? 20)) {
    throw new Error('NOT_ENOUGH_SPIRIT_STONES');
  }

  let exp = petRow.exp + (cfg.expPerFeed ?? 25);
  let level = petRow.level;
  const need = level * 40;
  if (exp >= need) {
    exp -= need;
    level += 1;
    getDb()
      .prepare('UPDATE pets SET level = ?, exp = ? WHERE id = ?')
      .run(level, exp, petId);
    syncPetUnspentPoints(petId, userId);
  } else {
    getDb().prepare('UPDATE pets SET exp = ? WHERE id = ?').run(exp, petId);
  }
  return getPet(petId, userId);
}

export function tryCapturePet(userId, speciesId, enemyHpRatio) {
  const cfg = getConfig().pets.capture;
  let chance = cfg.baseChance ?? 0.35;
  if (enemyHpRatio < 0.35) chance += cfg.hpBelowPercentBonus ?? 0.25;
  if (Math.random() > chance) return { captured: false };

  const sp = speciesCfg(speciesId);
  if (!sp) throw new Error('SPECIES_NOT_FOUND');

  const pet = insertPet(userId, speciesId, sp.name);
  return { captured: true, pet };
}

export function createEggItem(userId, templateId) {
  const egg = getConfig().pets.eggTemplates.find((e) => e.templateId === templateId);
  if (!egg) throw new Error('EGG_NOT_FOUND');
  const ts = nowIso();
  const info = getDb()
    .prepare(
      `INSERT INTO items (user_id, template_id, type, name, rarity, attrs_json, meta_json, created_at)
       VALUES (?, ?, '妖兽蛋', ?, ?, '{}', ?, ?)`
    )
    .run(
      userId,
      templateId,
      egg.name,
      egg.rarity,
      JSON.stringify({ speciesId: egg.speciesId }),
      ts
    );
  return getItem(info.lastInsertRowid, userId);
}
