import { getDb, nowIso } from '../db/index.js';
import { getUserById } from './userService.js';

const WORLD_LIMIT = 80;

export function listWorldMessages(limit = 50) {
  const rows = getDb()
    .prepare(
      `SELECT id, user_id, username, body, created_at
       FROM chat_messages
       WHERE channel = 'world'
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(Math.min(limit, WORLD_LIMIT));
  return rows.reverse().map((r) => ({
    id: r.id,
    userId: r.user_id,
    username: r.username,
    body: r.body,
    createdAt: r.created_at,
  }));
}

export function sendWorldMessage(userId, body) {
  const text = String(body ?? '').trim();
  if (!text) throw new Error('EMPTY_MESSAGE');
  if (text.length > 200) throw new Error('MESSAGE_TOO_LONG');

  const user = getUserById(userId);
  const ts = nowIso();
  const r = getDb()
    .prepare(
      `INSERT INTO chat_messages (channel, user_id, username, body, created_at)
       VALUES ('world', ?, ?, ?, ?)`
    )
    .run(userId, user.username, text, ts);

  pruneWorld();

  return {
    id: r.lastInsertRowid,
    userId,
    username: user.username,
    body: text,
    createdAt: ts,
  };
}

function pruneWorld() {
  getDb()
    .prepare(
      `DELETE FROM chat_messages
       WHERE channel = 'world' AND id NOT IN (
         SELECT id FROM chat_messages
         WHERE channel = 'world'
         ORDER BY id DESC
         LIMIT ?
       )`
    )
    .run(WORLD_LIMIT);
}
