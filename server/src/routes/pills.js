import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { getConfig } from '../config.js';
import { consumePill } from '../services/pillConsumeService.js';
import { previewPillConsume } from '../services/pillPreview.js';
import { publicUser, getUserById } from '../services/userService.js';

export const pillsRouter = Router();

const COMBAT_EFFECT_TYPES = new Set(['heal_hp', 'heal_mp', 'heal_both']);

pillsRouter.get('/combat-defs', requireUser, (_req, res) => {
  const pills = getConfig().pills.pills
    .filter(
      (p) =>
        !p.isFallback &&
        !p.deprecated &&
        p.effects?.some((e) => COMBAT_EFFECT_TYPES.has(e.type))
    )
    .map((p) => ({ id: p.id, name: p.name, effects: p.effects }));
  res.json({ pills });
});

pillsRouter.get('/preview/:itemId', requireUser, (req, res) => {
  try {
    const preview = previewPillConsume(req.userId, Number(req.params.itemId));
    res.json(preview);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

pillsRouter.post('/consume', requireUser, (req, res) => {
  const { itemId } = req.body;
  if (!itemId) return res.status(400).json({ error: 'ITEM_ID_REQUIRED' });
  try {
    const result = consumePill(req.userId, itemId);
    res.json({
      ...result,
      user: publicUser(getUserById(req.userId)),
    });
  } catch (e) {
    const status = e.message === 'REALM_TOO_LOW' ? 403 : 400;
    res.status(status).json({ error: e.message });
  }
});
