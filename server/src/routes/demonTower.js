import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  getTowerOverview,
  startTowerRun,
  getTowerRun,
  stepTowerCell,
  completeTowerCombat,
  abandonTowerRun,
  solveTowerPuzzle,
  talkTowerDialog,
} from '../services/demonTowerService.js';
import { publicUser, getUserById } from '../services/userService.js';

export const demonTowerRouter = Router();

demonTowerRouter.get('/overview', requireUser, (req, res) => {
  try {
    const data = getTowerOverview(req.userId);
    res.json({ ...data, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

demonTowerRouter.post('/start', requireUser, (req, res) => {
  try {
    const r = startTowerRun(req.userId);
    res.json({ ...r, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

demonTowerRouter.get('/run/:runId', requireUser, (req, res) => {
  try {
    const r = getTowerRun(req.userId, Number(req.params.runId));
    res.json({ ...r, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

demonTowerRouter.post('/run/:runId/step', requireUser, (req, res) => {
  try {
    const { x, y } = req.body ?? {};
    const r = stepTowerCell(req.userId, Number(req.params.runId), Number(x), Number(y));
    res.json({ ...r, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

demonTowerRouter.post('/run/:runId/combat-done', requireUser, (req, res) => {
  try {
    const combatSessionId = Number(req.body?.combatSessionId ?? req.body?.sessionId);
    if (!combatSessionId) {
      return res.status(400).json({ error: 'COMBAT_SESSION_REQUIRED' });
    }
    const r = completeTowerCombat(req.userId, Number(req.params.runId), combatSessionId);
    res.json({ ...r, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

demonTowerRouter.post('/run/:runId/npc-talk', requireUser, (req, res) => {
  try {
    const choiceId = req.body?.choiceId ?? null;
    const r = talkTowerDialog(req.userId, Number(req.params.runId), choiceId);
    res.json({ ...r, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

demonTowerRouter.post('/run/:runId/puzzle-solve', requireUser, (req, res) => {
  try {
    const { puzzleId, solution } = req.body ?? {};
    if (!puzzleId) return res.status(400).json({ error: 'PUZZLE_ID_REQUIRED' });
    const r = solveTowerPuzzle(req.userId, Number(req.params.runId), puzzleId, solution);
    res.json({ ...r, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

demonTowerRouter.post('/run/:runId/abandon', requireUser, (req, res) => {
  try {
    abandonTowerRun(req.userId, Number(req.params.runId));
    res.json({ ok: true, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
