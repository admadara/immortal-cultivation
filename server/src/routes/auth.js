import { Router } from 'express';
import {
  getOrCreateUser,
  registerUser,
  loginUser,
  publicUser,
} from '../services/userService.js';
import { createAuthToken, revokeAuthToken } from '../services/authToken.js';
import { requireUser } from '../middleware/auth.js';

export const authRouter = Router();

function authResponse(user) {
  const { token, expiresAt } = createAuthToken(user.id);
  return {
    user: publicUser(user),
    token,
    expiresAt,
  };
}

authRouter.post('/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'USERNAME_PASSWORD_REQUIRED' });
  }
  try {
    const user = registerUser(username, password);
    res.status(201).json(authResponse(user));
  } catch (e) {
    const status =
      e.message === 'USERNAME_TAKEN' ? 409 : e.message === 'PASSWORD_TOO_SHORT' ? 400 : 400;
    res.status(status).json({ error: e.message });
  }
});

authRouter.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'USERNAME_PASSWORD_REQUIRED' });
  }
  try {
    const user = loginUser(username, password);
    res.json(authResponse(user));
  } catch (e) {
    res.status(401).json({ error: e.message });
  }
});

authRouter.post('/logout', requireUser, (req, res) => {
  if (req.authToken) revokeAuthToken(req.authToken);
  res.json({ ok: true });
});

/** 演示登录（无密码，仅开发） */
authRouter.post('/demo', (req, res) => {
  const username = (req.body.username || '道友').trim().slice(0, 32);
  const user = getOrCreateUser(username);
  res.json(authResponse(user));
});
