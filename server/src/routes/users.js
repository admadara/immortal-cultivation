import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { publicUser } from '../services/userService.js';
import { listInventory } from '../services/itemService.js';

export const usersRouter = Router();

usersRouter.get('/me', requireUser, (req, res) => {
  res.json({
    user: publicUser(req.user),
    inventory: listInventory(req.userId),
  });
});
