import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import { getItem, deleteItem, restoreItemFromSnapshot } from './itemService.js';
import { deductSpiritStones, addSpiritStones, getUserById } from './userService.js';

function feeRate() {
  return getConfig().economy?.exchange?.feeRate ?? 0.1;
}

function snapshotItem(item) {
  return {
    templateId: item.templateId,
    type: item.type,
    name: item.name,
    rarity: item.rarity,
    attrs: { ...item.attrs },
    fuelRemaining: item.fuelRemaining,
    attributeless: item.attributeless,
    coolPerTick: item.coolPerTick,
    mutated: item.mutated,
    meta: item.meta,
  };
}

function rowToListing(row) {
  const snap = JSON.parse(row.item_snapshot_json);
  const seller = getUserById(row.seller_id);
  return {
    id: row.id,
    sellerId: row.seller_id,
    sellerName: seller?.username ?? '?',
    price: row.price,
    item: {
      templateId: snap.templateId,
      type: snap.type,
      name: snap.name,
      rarity: snap.rarity,
      attrs: snap.attrs,
    },
    createdAt: row.created_at,
  };
}

export function listExchangeListings() {
  const rows = getDb()
    .prepare('SELECT * FROM exchange_listings ORDER BY created_at DESC LIMIT 100')
    .all();
  return rows.map(rowToListing);
}

export function listMyExchangeListings(userId) {
  const rows = getDb()
    .prepare('SELECT * FROM exchange_listings WHERE seller_id = ? ORDER BY created_at DESC')
    .all(userId);
  return rows.map(rowToListing);
}

export function sellOnExchange(userId, itemId, price) {
  const p = Number(price);
  if (!p || p < 1) throw new Error('INVALID_PRICE');

  const item = getItem(itemId, userId);
  if (!item) throw new Error('ITEM_NOT_FOUND');
  if (item.type === '丹药') throw new Error('PILLS_NOT_TRADABLE');

  const snap = snapshotItem(item);
  deleteItem(itemId, userId);

  const ts = nowIso();
  const info = getDb()
    .prepare(
      `INSERT INTO exchange_listings (seller_id, price, item_snapshot_json, created_at) VALUES (?, ?, ?, ?)`
    )
    .run(userId, p, JSON.stringify(snap), ts);

  return { listingId: info.lastInsertRowid, price: p, item: snap };
}

export function buyExchangeListing(buyerId, listingId) {
  const row = getDb().prepare('SELECT * FROM exchange_listings WHERE id = ?').get(listingId);
  if (!row) throw new Error('LISTING_NOT_FOUND');
  if (row.seller_id === buyerId) throw new Error('CANNOT_BUY_OWN_LISTING');

  if (!deductSpiritStones(buyerId, row.price)) throw new Error('NOT_ENOUGH_SPIRIT_STONES');

  const payout = Math.floor(row.price * (1 - feeRate()));
  addSpiritStones(row.seller_id, payout);

  const snap = JSON.parse(row.item_snapshot_json);
  getDb().prepare('DELETE FROM exchange_listings WHERE id = ?').run(listingId);
  const item = restoreItemFromSnapshot(buyerId, snap);

  return {
    listingId,
    spent: row.price,
    sellerPayout: payout,
    fee: row.price - payout,
    item,
  };
}

export function cancelExchangeListing(userId, listingId) {
  const row = getDb().prepare('SELECT * FROM exchange_listings WHERE id = ?').get(listingId);
  if (!row) throw new Error('LISTING_NOT_FOUND');
  if (row.seller_id !== userId) throw new Error('NOT_YOUR_LISTING');

  const snap = JSON.parse(row.item_snapshot_json);
  getDb().prepare('DELETE FROM exchange_listings WHERE id = ?').run(listingId);
  const item = restoreItemFromSnapshot(userId, snap);
  return { listingId, item };
}
