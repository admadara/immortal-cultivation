import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  getSpiritFieldOverview,
  plantSeed,
  harvestPlot,
} from '../services/spiritFieldService.js';
import { publicUser, getUserById } from '../services/userService.js';

export const spiritFieldRouter = Router();

spiritFieldRouter.get('/overview', requireUser, (req, res) => {
  res.json(getSpiritFieldOverview(req.userId));
});

spiritFieldRouter.post('/plant', requireUser, (req, res) => {
  try {
    const { plotIndex, itemId } = req.body;
    const overview = plantSeed(req.userId, plotIndex, itemId);
    res.json({ overview, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

spiritFieldRouter.post('/harvest', requireUser, (req, res) => {
  try {
    const { plotIndex } = req.body;
    const r = harvestPlot(req.userId, plotIndex);
    res.json({ ...r, user: publicUser(getUserById(req.userId)) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
