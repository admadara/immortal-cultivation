import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { getConfig } from '../config.js';
import {
  startCombat,
  getCombatSession,
  hydrateCombatSession,
  submitAction,
  submitAutoRepeat,
  submitRoundActions,
  attemptFlee,
  tryCombatCapture,
  endCombatSession,
} from '../services/combatService.js';
import { completeTaskAfterCombat } from '../services/sectService.js';
import { tryCompleteTowerFromCombat } from '../services/demonTowerService.js';
import { publicUser, getUserById } from '../services/userService.js';
import { realmLabel } from '../services/statGenService.js';

function towerResultIfEnded(userId, r) {
  if (!r.ended || r.session?.source !== 'demon_tower') return null;
  try {
    return tryCompleteTowerFromCombat(userId, r.session);
  } catch (e) {
    console.error('[demon-tower] combat sync failed:', e.message);
    return { syncError: e.message };
  }
}

export const combatRouter = Router();

combatRouter.get('/encounters', requireUser, (_req, res) => {
  const raw = getConfig().combat.encounters;
  const encounters = {};
  for (const [id, enc] of Object.entries(raw)) {
    const rl = realmLabel(enc.realmId ?? 0, enc.realmLayer ?? 1);
    encounters[id] = {
      ...enc,
      realmName: rl.realmName,
      realmLabel: rl.label,
    };
  }
  res.json({ encounters });
});

combatRouter.post('/start', requireUser, (req, res) => {
  try {
    const { encounterId, enemyCount, source, sourceRef } = req.body;
    const session = startCombat(req.userId, {
      source: source ?? 'free',
      sourceRef: sourceRef ?? null,
      encounterId,
      enemyCount: enemyCount ?? 1,
    });
    res.json({ session });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

combatRouter.get('/:sessionId', requireUser, (req, res) => {
  try {
    const sessionId = Number(req.params.sessionId);
    const hydrate = req.query.hydrate !== '0';
    const payload = hydrate
      ? hydrateCombatSession(req.userId, sessionId)
      : { session: getCombatSession(sessionId, req.userId), resolved: false, ended: false };
    let towerResult = null;
    if (payload.ended && payload.session?.source === 'demon_tower') {
      towerResult = tryCompleteTowerFromCombat(req.userId, payload.session);
    }
    res.json({
      ...payload,
      towerResult,
      user: publicUser(getUserById(req.userId)),
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

combatRouter.post('/:sessionId/round', requireUser, (req, res) => {
  try {
    const { actions } = req.body;
    const r = submitRoundActions(req.userId, Number(req.params.sessionId), actions);
    let taskResult = null;
    if (r.ended && r.session.source === 'sect_quest' && r.session.sourceRef?.taskId) {
      taskResult = completeTaskAfterCombat(
        req.userId,
        r.session.sourceRef.taskId,
        r.session.id
      );
    }
    const towerResult = towerResultIfEnded(req.userId, r);
    res.json({
      ...r,
      user: publicUser(getUserById(req.userId)),
      taskResult,
      towerResult,
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

combatRouter.post('/:sessionId/auto-repeat', requireUser, (req, res) => {
  try {
    const { unitId, lastAction } = req.body ?? {};
    const r = submitAutoRepeat(req.userId, Number(req.params.sessionId), unitId, lastAction);
    let taskResult = null;
    if (r.ended && r.session.source === 'sect_quest' && r.session.sourceRef?.taskId) {
      taskResult = completeTaskAfterCombat(
        req.userId,
        r.session.sourceRef.taskId,
        r.session.id
      );
    }
    const towerResult = towerResultIfEnded(req.userId, r);
    res.json({
      ...r,
      user: publicUser(getUserById(req.userId)),
      taskResult,
      towerResult,
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

combatRouter.post('/:sessionId/flee', requireUser, (req, res) => {
  try {
    const { unitId } = req.body ?? {};
    const r = attemptFlee(req.userId, Number(req.params.sessionId), unitId);
    let taskResult = null;
    if (r.ended && r.session.source === 'sect_quest' && r.session.sourceRef?.taskId) {
      taskResult = completeTaskAfterCombat(
        req.userId,
        r.session.sourceRef.taskId,
        r.session.id
      );
    }
    const towerResult = towerResultIfEnded(req.userId, r);
    res.json({
      ...r,
      user: publicUser(getUserById(req.userId)),
      taskResult,
      towerResult,
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

combatRouter.post('/:sessionId/action', requireUser, (req, res) => {
  try {
    const { unitId, action } = req.body;
    const r = submitAction(req.userId, Number(req.params.sessionId), unitId, action);
    let taskResult = null;
    if (r.ended && r.session.source === 'sect_quest' && r.session.sourceRef?.taskId) {
      taskResult = completeTaskAfterCombat(
        req.userId,
        r.session.sourceRef.taskId,
        r.session.id
      );
    }
    const towerResult = towerResultIfEnded(req.userId, r);
    res.json({
      ...r,
      user: publicUser(getUserById(req.userId)),
      taskResult,
      towerResult,
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

combatRouter.post('/:sessionId/capture', requireUser, (req, res) => {
  try {
    const r = tryCombatCapture(req.userId, Number(req.params.sessionId));
    res.json(r);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

combatRouter.post('/:sessionId/close', requireUser, (req, res) => {
  try {
    endCombatSession(Number(req.params.sessionId), req.userId);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
