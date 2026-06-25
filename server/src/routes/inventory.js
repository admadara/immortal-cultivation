import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { listInventory } from '../services/itemService.js';
import { discardInventoryItem } from '../services/inventoryService.js';
import { publicUser, getUserById } from '../services/userService.js';

export const inventoryRouter = Router();

inventoryRouter.get('/', requireUser, (req, res) => {
  const type = req.query.type || null;
  res.json({ items: listInventory(req.userId, type) });
});

inventoryRouter.post('/:itemId/discard', requireUser, (req, res) => {
  try {
    const { items } = discardInventoryItem(req.userId, Number(req.params.itemId));
    res.json({
      ok: true,
      inventory: items,
      user: publicUser(getUserById(req.userId)),
    });
  } catch (e) {
    const code = e.message === 'ITEM_NOT_FOUND' || e.message === 'ITEM_EQUIPPED' ? 400 : 500;
    res.status(code).json({ error: e.message });
  }
});
