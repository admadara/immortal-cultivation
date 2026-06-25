import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  getSectOverview,
  joinSect,
  donate,
  acceptTask,
  submitTaskItem,
  startTaskCombat,
} from '../services/sectService.js';
import { learnSpell, upgradeSpell, listUserSpells } from '../services/spellService.js';
import { getSectMember, saveSect } from '../services/sectService.js';
import { getUserById, publicUser } from '../services/userService.js';
import { getConfig } from '../config.js';

export const sectRouter = Router();

sectRouter.get('/overview', requireUser, (req, res) => {
  res.json(getSectOverview(req.userId));
});

sectRouter.post('/join', requireUser, (req, res) => {
  try {
    const { sectId } = req.body ?? {};
    const member = joinSect(req.userId, sectId);
    res.json({ member, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

sectRouter.post('/donate', requireUser, (req, res) => {
  try {
    const { tierIndex } = req.body;
    const r = donate(req.userId, tierIndex);
    res.json({ ...r, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

sectRouter.post('/tasks/:taskId/accept', requireUser, (req, res) => {
  try {
    const task = acceptTask(req.userId, req.params.taskId);
    res.json({ task });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

sectRouter.post('/tasks/:taskId/submit', requireUser, (req, res) => {
  try {
    const { itemId } = req.body;
    const r = submitTaskItem(req.userId, req.params.taskId, itemId);
    res.json({ ...r, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

sectRouter.post('/tasks/:taskId/combat', requireUser, (req, res) => {
  try {
    const session = startTaskCombat(req.userId, req.params.taskId);
    res.json({ session });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

sectRouter.post('/learn-spell', requireUser, (req, res) => {
  try {
    const { spellId } = req.body;
    const user = getUserById(req.userId);
    const member = getSectMember(user);
    if (!member) return res.status(400).json({ error: 'NOT_IN_SECT' });
    const r = learnSpell(req.userId, spellId, member);
    saveSect(req.userId, member);
    res.json({
      ...r,
      spells: listUserSpells(req.userId),
      member,
      user: publicUser(getUserById(req.userId)),
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

sectRouter.post('/upgrade-spell', requireUser, (req, res) => {
  try {
    const { spellId } = req.body;
    const user = getUserById(req.userId);
    const member = getSectMember(user);
    if (!member) return res.status(400).json({ error: 'NOT_IN_SECT' });
    const r = upgradeSpell(req.userId, spellId, member);
    saveSect(req.userId, member);
    res.json({
      ...r,
      spells: listUserSpells(req.userId),
      member,
      user: publicUser(getUserById(req.userId)),
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

sectRouter.get('/spells', requireUser, (_req, res) => {
  res.json({ catalog: getConfig().spells.spells });
});
