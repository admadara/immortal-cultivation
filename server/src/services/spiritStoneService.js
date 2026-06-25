import { getDb } from '../db/index.js';

/**
 * 灵石数量校验：禁止负数扣款/加款，不足时扣款失败。
 */
export function normalizeSpiritStoneAmount(amount) {
  const n = Math.floor(Number(amount));
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export function clampSpiritStones(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, n);
}

export function deductSpiritStones(userId, amount) {
  const cost = normalizeSpiritStoneAmount(amount);
  if (cost == null) return false;
  const user = getDb().prepare('SELECT spirit_stones FROM users WHERE id = ?').get(userId);
  if (!user || clampSpiritStones(user.spirit_stones) < cost) return false;
  getDb()
    .prepare('UPDATE users SET spirit_stones = spirit_stones - ? WHERE id = ?')
    .run(cost, userId);
  const after = getDb().prepare('SELECT spirit_stones FROM users WHERE id = ?').get(userId);
  if (!after || clampSpiritStones(after.spirit_stones) < 0) {
    getDb()
      .prepare('UPDATE users SET spirit_stones = ? WHERE id = ?')
      .run(clampSpiritStones(user.spirit_stones), userId);
    return false;
  }
  return true;
}

export function addSpiritStones(userId, amount) {
  const add = normalizeSpiritStoneAmount(amount);
  if (add == null) return false;
  getDb()
    .prepare('UPDATE users SET spirit_stones = spirit_stones + ? WHERE id = ?')
    .run(add, userId);
  return true;
}
