import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { listRealmsForUser } from '../services/secretRealmService.js';
import {
  startExploration,
  chooseExpedition,
  completeExploration,
  listExpeditionHistory,
  syncExpeditionProgress,
  markExpeditionCombatResolved,
} from '../services/secretRealmExpeditionService.js';
import { publicUser, getUserById } from '../services/userService.js';
import { listInventory } from '../services/itemService.js';

export const secretRealmRouter = Router();

secretRealmRouter.get('/realms', requireUser, (req, res) => {
  const realms = listRealmsForUser(req.userId);
  const user = getUserById(req.userId);
  res.json({
    realms,
    user: publicUser(user),
  });
});

secretRealmRouter.get('/history', requireUser, (req, res) => {
  const limit = Math.min(50, Number(req.query.limit) || 20);
  res.json({ history: listExpeditionHistory(req.userId, limit) });
});

secretRealmRouter.post('/:realmId/explore/start', requireUser, (req, res) => {
  try {
    const result = startExploration(req.userId, req.params.realmId);
    const user = getUserById(req.userId);
    res.json({
      ...result,
      user: publicUser(user),
    });
  } catch (e) {
    sendRealmError(res, e);
  }
});

secretRealmRouter.post('/expedition/:id/combat-done', requireUser, (req, res) => {
  try {
    const combatSessionId = Number(req.body?.combatSessionId ?? req.body?.sessionId);
    if (!combatSessionId) {
      return res.status(400).json({ error: 'COMBAT_SESSION_REQUIRED' });
    }
    const expedition = markExpeditionCombatResolved(
      req.userId,
      Number(req.params.id),
      combatSessionId
    );
    const user = getUserById(req.userId);
    res.json({ expedition, user: publicUser(user) });
  } catch (e) {
    sendRealmError(res, e);
  }
});

secretRealmRouter.post('/expedition/:id/progress', requireUser, (req, res) => {
  try {
    const { nodeIndex } = req.body ?? {};
    const result = syncExpeditionProgress(req.userId, Number(req.params.id), nodeIndex);
    res.json(result);
  } catch (e) {
    sendRealmError(res, e);
  }
});

secretRealmRouter.post('/expedition/:id/choice', requireUser, (req, res) => {
  try {
    const { nodeId, choiceId } = req.body ?? {};
    const result = chooseExpedition(req.userId, Number(req.params.id), nodeId, choiceId);
    const user = getUserById(req.userId);
    res.json({
      ...result,
      user: publicUser(user),
    });
  } catch (e) {
    sendRealmError(res, e);
  }
});

secretRealmRouter.post('/expedition/:id/complete', requireUser, (req, res) => {
  try {
    const result = completeExploration(req.userId, Number(req.params.id));
    res.json(result);
  } catch (e) {
    sendRealmError(res, e);
  }
});

/** @deprecated 使用 explore/start + expedition/complete */
secretRealmRouter.post('/:realmId/explore', requireUser, (req, res) => {
  res.status(410).json({
    error: 'USE_EXPEDITION_FLOW',
    message: '请使用分步探索接口 explore/start',
  });
});

function sendRealmError(res, e) {
  const map = {
    REALM_NOT_FOUND: 404,
    REALM_LOCKED: 403,
    NOT_ENOUGH_STAMINA: 400,
    EXPEDITION_NOT_FOUND: 404,
    EXPEDITION_NOT_ACTIVE: 400,
    NOT_A_CHOICE_NODE: 400,
    CHOICE_ALREADY_MADE: 400,
    INVALID_CHOICE: 400,
    CHOICE_REQUIRED: 400,
    COMBAT_REQUIRED: 400,
    COMBAT_ALREADY_WON: 400,
    COMBAT_ALREADY_RESOLVED: 400,
  };
  const status = map[e.message] ?? 400;
  res.status(status).json({ error: e.message });
}
