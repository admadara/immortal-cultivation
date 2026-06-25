import { getConfig } from '../config.js';
import { cloneAttrs, zeroAttrs } from './attrs.js';
import {
  getSessionFromDb,
  getActiveSessionForUser,
  insertSession,
  saveSession,
  markSessionEnded,
} from '../services/alchemyPersist.js';

export function getSessionForUser(userId) {
  return getActiveSessionForUser(userId);
}

export function getSession(sessionId) {
  return getSessionFromDb(sessionId);
}

export function createSession({ userId, cauldronEquip, pillFire, cauldronItemId, pillFireItemId }) {
  if (getSessionForUser(userId)) {
    throw new Error('ALREADY_ALCHEMYING');
  }

  const alchemy = getConfig().alchemy;
  const id = `alchemy_${userId}_${Date.now()}`;
  const session = {
    id,
    userId,
    status: 'active',
    tick: 0,
    liquid: zeroAttrs(),
    cauldron: [],
    pendingHerb: null,
    cauldronEquip: {
      instanceId: cauldronEquip.instanceId,
      templateId: cauldronEquip.templateId,
      rarity: cauldronEquip.rarity,
      attrs: cloneAttrs(cauldronEquip.attrs),
    },
    pillFire: {
      instanceId: pillFire.instanceId,
      templateId: pillFire.templateId,
      rarity: pillFire.rarity,
      attributeless: !!pillFire.attributeless,
      attrs: cloneAttrs(pillFire.attrs),
      coolPerTick: pillFire.coolPerTick ?? 0,
      fuelRemaining: pillFire.fuelRemaining,
    },
    cauldronItemId,
    pillFireItemId,
    temperature: alchemy.temperature.initial ?? 20,
    herbsUsedCounts: {},
    sessionHerbCost: 0,
  };

  insertSession(session);
  return session;
}

export function queueHerb(session, herb, herbMaterialValue = 0) {
  if (session.status !== 'active') throw new Error('SESSION_NOT_ACTIVE');
  if (session.pendingHerb) throw new Error('PENDING_HERB_EXISTS');
  session.pendingHerb = {
    instanceId: herb.instanceId,
    templateId: herb.templateId,
    attrs: cloneAttrs(herb.attrs),
  };
  session.herbsUsedCounts[herb.templateId] = (session.herbsUsedCounts[herb.templateId] ?? 0) + 1;
  session.sessionHerbCost = (session.sessionHerbCost ?? 0) + herbMaterialValue;
  saveSession(session);
  return session;
}

export function persistSession(session) {
  saveSession(session);
  return session;
}

export function endSession(session) {
  markSessionEnded(session);
}
