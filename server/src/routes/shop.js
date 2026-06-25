import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { getCatalog, buyFromTreasurePavilion, recycleWastePill } from '../services/shopService.js';
import { publicUser, getUserById } from '../services/userService.js';

export const shopRouter = Router();

shopRouter.get('/treasure-pavilion/catalog', (_req, res) => {
  res.json(getCatalog());
});

shopRouter.get('/treasure-pavilion/item/:templateId', (req, res) => {
  const catalog = getCatalog();
  const item = catalog.items.find((i) => i.templateId === req.params.templateId);
  if (!item) return res.status(404).json({ error: 'NOT_FOUND' });
  res.json(item);
});

shopRouter.post('/treasure-pavilion/buy', requireUser, (req, res) => {
  const { templateId, purchaseType } = req.body;
  if (!templateId) return res.status(400).json({ error: 'TEMPLATE_ID_REQUIRED' });
  try {
    const result = buyFromTreasurePavilion(req.userId, templateId, { purchaseType });
    res.json({
      ...result,
      user: publicUser(getUserById(req.userId)),
    });
  } catch (e) {
    const code = e.message === 'INSUFFICIENT_SPIRIT_STONES' ? 402 : 400;
    res.status(code).json({ error: e.message });
  }
});

shopRouter.post('/treasure-pavilion/recycle-waste', requireUser, (req, res) => {
  const { itemId } = req.body;
  if (!itemId) return res.status(400).json({ error: 'ITEM_ID_REQUIRED' });
  try {
    const result = recycleWastePill(req.userId, itemId);
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
