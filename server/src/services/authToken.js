import { randomBytes } from 'crypto';
import { getDb, nowIso } from '../db/index.js';
import { getUserById } from './userService.js';

const TOKEN_DAYS = 7;

export function createAuthToken(userId) {
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + TOKEN_DAYS * 864e5).toISOString();
  getDb()
    .prepare('INSERT INTO auth_tokens (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(token, userId, expires, nowIso());
  return { token, expiresAt: expires };
}

export function resolveAuthToken(token) {
  if (!token) return null;
  const row = getDb().prepare('SELECT * FROM auth_tokens WHERE token = ?').get(token);
  if (!row) return null;
  if (new Date(row.expires_at) < new Date()) {
    getDb().prepare('DELETE FROM auth_tokens WHERE token = ?').run(token);
    return null;
  }
  return getUserById(row.user_id);
}

export function revokeAuthToken(token) {
  getDb().prepare('DELETE FROM auth_tokens WHERE token = ?').run(token);
}
