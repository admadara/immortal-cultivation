import { getDb } from '../db/index.js';

export function getSectMember(userRow) {
  if (!userRow?.sect_json) return null;
  try {
    return JSON.parse(userRow.sect_json);
  } catch {
    return null;
  }
}

export function saveSect(userId, sect) {
  getDb()
    .prepare('UPDATE users SET sect_json = ? WHERE id = ?')
    .run(JSON.stringify(sect), userId);
}
