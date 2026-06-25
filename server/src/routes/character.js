import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { getUserById, publicUser } from '../services/userService.js';
import { allocateStatPoints, getAllocationView } from '../services/characterStatsService.js';
import { deductSpiritStones } from '../services/userService.js';
import { fullRestoreVitals } from '../services/combatVitalsService.js';

const VITALS_RESTORE_COST = 200;

export const characterRouter = Router();

characterRouter.get('/allocation', requireUser, (req, res) => {
  const row = getUserById(req.userId);
  if (!row) return res.status(404).json({ error: 'USER_NOT_FOUND' });
  res.json({ allocation: getAllocationView(row) });
});

characterRouter.post('/restore-vitals', requireUser, (req, res) => {
  try {
    if (!deductSpiritStones(req.userId, VITALS_RESTORE_COST)) {
      return res.status(400).json({ error: 'NOT_ENOUGH_SPIRIT_STONES' });
    }
    const vitals = fullRestoreVitals(req.userId);
    const user = getUserById(req.userId);
    res.json({
      cost: VITALS_RESTORE_COST,
      vitals,
      user: publicUser(user),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

characterRouter.post('/allocate', requireUser, (req, res) => {
  try {
    const deltas = req.body?.deltas ?? req.body ?? {};
    const store = allocateStatPoints(req.userId, deltas);
    const user = getUserById(req.userId);
    res.json({
      allocation: store,
      user: publicUser(user),
    });
  } catch (e) {
    const code =
      e.message === 'NOT_ENOUGH_STAT_POINTS' || e.message === 'INVALID_ALLOCATION'
        ? 400
        : 500;
    res.status(code).json({ error: e.message });
  }
});
