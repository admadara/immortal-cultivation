import { getDb } from '../db/index.js';
import { fullRestoreVitals } from './combatVitalsService.js';
import { getConfig } from '../config.js';
import { syncUnspentPoints } from './characterStatsService.js';
import { deductSpiritStones } from './spiritStoneService.js';

const ROOT_ELEMENTS = ['金', '木', '水', '火', '土'];

export function randomInitialRoots() {
  const cfg = getConfig().cultivation?.initialRoots ?? { minCount: 1, maxCount: 5 };
  const count =
    cfg.minCount + Math.floor(Math.random() * (cfg.maxCount - cfg.minCount + 1));
  const pool = [...ROOT_ELEMENTS];
  const roots = [];
  for (let i = 0; i < count && pool.length; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    roots.push({
      element: pool.splice(idx, 1)[0],
      perfection: 1 + Math.floor(Math.random() * 100),
    });
  }
  return roots;
}

function realms() {
  return getConfig().realms.realms;
}

export function realmIndexByName(name) {
  const order = getConfig().cultivation?.realmOrder ?? realms().map((r) => r.name);
  const i = order.indexOf(name);
  return i >= 0 ? i : 0;
}

function normalizeBuffs(buffs) {
  if (!buffs.injuries) buffs.injuries = [];
  return buffs;
}

export function pruneInjuries(buffs) {
  const now = Date.now();
  buffs.injuries = (buffs.injuries ?? []).filter(
    (inj) => new Date(inj.expiresAt).getTime() > now
  );
}

export function getExpPenaltyPercent(buffs) {
  pruneInjuries(buffs);
  const sum = (buffs.injuries ?? []).reduce(
    (s, inj) => s + (inj.expPenaltyPercent ?? 0),
    0
  );
  return Math.min(90, sum);
}

export function getActiveInjuries(buffs) {
  pruneInjuries(buffs);
  return [...(buffs.injuries ?? [])];
}

export function applyInjuryDebuff(userId, { name, durationSec, expPenaltyPercent, rootPenalty }) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  let { realmId, layer, exp, roots, buffs } = ensureCultivation(row);
  normalizeBuffs(buffs);
  pruneExpiredBuffs(buffs);
  pruneInjuries(buffs);

  const expiresAt = new Date(Date.now() + durationSec * 1000).toISOString();
  buffs.injuries.push({
    name,
    expPenaltyPercent: expPenaltyPercent ?? 0,
    rootPenalty: rootPenalty ?? 0,
    expiresAt,
  });

  const rootChanges = [];
  if (rootPenalty > 0) {
    for (const root of roots) {
      const before = root.perfection;
      root.perfection = clampPerfection(root.perfection - rootPenalty);
      rootChanges.push({ element: root.element, before, after: root.perfection });
    }
  }

  saveCultivation(userId, { realmId, layer, exp, roots, buffs });
  return { rootChanges };
}

export function parseCultivation(row) {
  const roots = row.roots_json ? JSON.parse(row.roots_json) : randomInitialRoots();
  const buffs = normalizeBuffs(row.buffs_json ? JSON.parse(row.buffs_json) : {});
  pruneInjuries(buffs);
  const realmId = row.realm_id ?? 0;
  const realm = realms()[realmId] ?? realms()[0];
  const layer = row.realm_layer ?? 1;
  const exp = row.exp ?? 0;
  const need = expNeededForNextLayer(realmId, layer);
  const expProgressPercent =
    need != null && need > 0 ? Math.min(100, Math.floor((exp / need) * 100)) : 100;

  return {
    realmId,
    realmName: realm.name,
    layer,
    exp,
    expToNextLayer: need,
    expProgressPercent,
    roots,
    buffs,
    injuries: getActiveInjuries(buffs),
    expPenaltyPercent: getExpPenaltyPercent(buffs),
  };
}

export function expNeededForNextLayer(realmId, layer) {
  const r = realms()[realmId];
  if (!r) return 100;
  if (layer >= r.layers) return null;
  return r.expPerLayerBase * layer;
}

export function saveCultivation(userId, { realmId, layer, exp, roots, buffs }) {
  getDb()
    .prepare(
      `UPDATE users SET realm_id = ?, realm_layer = ?, exp = ?, roots_json = ?, buffs_json = ? WHERE id = ?`
    )
    .run(realmId, layer, exp, JSON.stringify(roots), JSON.stringify(buffs ?? {}), userId);
}

export function ensureCultivation(userRow) {
  if (userRow.roots_json) return parseCultivation(userRow);
  const data = {
    realmId: 0,
    layer: 1,
    exp: 0,
    roots: randomInitialRoots(),
    buffs: {},
  };
  saveCultivation(userRow.id, data);
  return { ...data, realmName: realms()[0].name, expToNextLayer: expNeededForNextLayer(0, 1) };
}

export function getCultivation(userId) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) return null;
  return ensureCultivation(row);
}

export function deductExp(userId, amount) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) throw new Error('USER_NOT_FOUND');
  let { realmId, layer, exp, roots, buffs } = ensureCultivation(row);
  if (exp < amount) throw new Error('NOT_ENOUGH_EXP');
  exp -= amount;
  saveCultivation(userId, { realmId, layer, exp, roots, buffs });
  return getCultivation(userId);
}

export function addExp(userId, amount) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  let { realmId, layer, exp, roots, buffs } = ensureCultivation(row);
  normalizeBuffs(buffs);
  const penalty = getExpPenaltyPercent(buffs);
  const effective =
    penalty > 0 ? Math.max(0, Math.floor(amount * (1 - penalty / 100))) : amount;
  const levelUps = [];

  exp += effective;

  while (true) {
    const r = realms()[realmId];
    const need = expNeededForNextLayer(realmId, layer);
    if (need == null || exp < need) break;

    exp -= need;
    if (layer >= r.layers) {
      if (realmId >= realms().length - 1) {
        exp = Math.min(exp, need - 1);
        break;
      }
      realmId++;
      layer = 1;
      levelUps.push({ realm: realms()[realmId].name, layer: 1 });
    } else {
      layer++;
      levelUps.push({ realm: r.name, layer });
    }
  }

  saveCultivation(userId, { realmId, layer, exp, roots, buffs });
  const statAllocation = syncUnspentPoints(userId);
  let vitals = null;
  if (levelUps.length > 0) {
    vitals = fullRestoreVitals(userId);
  }
  const cult = getCultivation(userId);
  return {
    gained: effective,
    requested: amount,
    expPenaltyPercent: penalty,
    levelUps,
    cultivation: cult,
    statAllocation,
    vitalsRestored: levelUps.length > 0,
    vitals,
  };
}

function clampPerfection(v) {
  const cap = getConfig().cultivation?.perfectionCap ?? 100;
  const floor = getConfig().cultivation?.perfectionFloor ?? 1;
  return Math.max(floor, Math.min(cap, v));
}

export function applyRootPerfection(roots, effect) {
  const changes = [];
  if (effect.mode === 'all') {
    const cap = effect.cap ?? 100;
    for (const root of roots) {
      const before = root.perfection;
      root.perfection = clampPerfection(Math.min(cap, root.perfection + effect.delta));
      changes.push({ element: root.element, before, after: root.perfection });
    }
    return changes;
  }
  if (effect.mode === 'lowest') {
    const target = roots.reduce((a, b) => (a.perfection <= b.perfection ? a : b));
    const before = target.perfection;
    target.perfection = clampPerfection(target.perfection + effect.delta);
    changes.push({ element: target.element, before, after: target.perfection });
    return changes;
  }
  if (effect.mode === 'random_one') {
    const target = roots[Math.floor(Math.random() * roots.length)];
    const before = target.perfection;
    const delta =
      effect.delta != null
        ? effect.delta
        : effect.min + Math.floor(Math.random() * (effect.max - effect.min + 1));
    target.perfection = clampPerfection(target.perfection + delta);
    changes.push({ element: target.element, before, after: target.perfection, delta });
    return changes;
  }
  return changes;
}

export function meetsMinLayer(cult, minLayer) {
  if (!minLayer || minLayer <= 1) return true;
  const tier = (cult.realmId ?? 0) * 10 + (cult.layer ?? 1);
  return tier >= minLayer;
}

export function applyCombatStatBuff(buffs, effect, durationSec = 3600) {
  const expiresAt = new Date(Date.now() + (effect.durationSec ?? durationSec) * 1000).toISOString();
  const entry = { expiresAt };
  for (const k of ['力量', '耐力', '敏捷', '灵力', '精神']) {
    if (effect[k]) entry[k] = effect[k];
  }
  if (!buffs.combat_stats) buffs.combat_stats = [];
  buffs.combat_stats.push(entry);
}

export function applyAttrBuff(buffs, effect, durationSec = 3600) {
  const expiresAt = new Date(Date.now() + durationSec * 1000).toISOString();
  for (const [k, v] of Object.entries(effect)) {
    if (k === 'type' || k === 'durationSec') continue;
    buffs[k] = { value: v, expiresAt };
  }
}

export function pruneExpiredBuffs(buffs) {
  const now = Date.now();
  for (const k of Object.keys(buffs)) {
    if (k === 'injuries' || k === 'combat_stats') continue;
    if (buffs[k]?.expiresAt && new Date(buffs[k].expiresAt).getTime() < now) delete buffs[k];
  }
  if (Array.isArray(buffs.combat_stats)) {
    buffs.combat_stats = buffs.combat_stats.filter(
      (b) => !b.expiresAt || new Date(b.expiresAt).getTime() >= now
    );
    if (!buffs.combat_stats.length) delete buffs.combat_stats;
  }
  pruneInjuries(buffs);
}

/** 灵石驱散探索负面（仅清除 injuries 列表，灵根扣减不恢复） */
export function clearInjuries(userId, { paySpiritStones = true } = {}) {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!row) throw new Error('USER_NOT_FOUND');
  let cult = ensureCultivation(row);
  normalizeBuffs(cult.buffs);
  pruneInjuries(cult.buffs);
  const count = cult.buffs.injuries?.length ?? 0;
  if (count === 0) return { cleared: 0, cost: 0, cultivation: cult };

  const costEach =
    getConfig().cultivation?.injuryClear?.spiritStonePerInjury ?? 50;
  const cost = paySpiritStones ? count * costEach : 0;

  if (paySpiritStones && cost > 0) {
    if (!deductSpiritStones(userId, cost)) throw new Error('NOT_ENOUGH_SPIRIT_STONES');
  }

  const names = cult.buffs.injuries.map((i) => i.name);
  cult.buffs.injuries = [];
  saveCultivation(userId, {
    realmId: cult.realmId,
    layer: cult.layer,
    exp: cult.exp,
    roots: cult.roots,
    buffs: cult.buffs,
  });
  return {
    cleared: count,
    cost,
    names,
    cultivation: getCultivation(userId),
  };
}

export function meetsMinRealm(userRealmId, minRealmName) {
  if (!minRealmName) return true;
  return userRealmId >= realmIndexByName(minRealmName);
}
