import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { listWorldMessages, sendWorldMessage } from '../services/chatService.js';

export const chatRouter = Router();

chatRouter.get('/world', requireUser, (_req, res) => {
  res.json({ messages: listWorldMessages(50) });
});

chatRouter.post('/world', requireUser, (req, res) => {
  try {
    const { body } = req.body ?? {};
    const message = sendWorldMessage(req.userId, body);
    res.json({ message });
  } catch (e) {
    const status = e.message === 'MESSAGE_TOO_LONG' ? 400 : 400;
    res.status(status).json({ error: e.message });
  }
});
