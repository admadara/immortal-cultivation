import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import { getStallForUser, buyStallSlot } from '../services/marketStallService.js';
import {
  listExchangeListings,
  listMyExchangeListings,
  sellOnExchange,
  buyExchangeListing,
  cancelExchangeListing,
} from '../services/exchangeService.js';
import { publicUser, getUserById } from '../services/userService.js';
import { listInventory } from '../services/itemService.js';
import { clearInjuries } from '../services/cultivationService.js';
import { getConfig } from '../config.js';

export const marketRouter = Router();

marketRouter.get('/stall', requireUser, (req, res) => {
  res.json(getStallForUser(req.userId));
});

marketRouter.post('/stall/buy', requireUser, (req, res) => {
  const { slotId } = req.body;
  if (slotId == null) return res.status(400).json({ error: 'SLOT_ID_REQUIRED' });
  try {
    const result = buyStallSlot(req.userId, slotId);
    const user = getUserById(req.userId);
    res.json({
      ...result,
      user: publicUser(user),
      inventory: listInventory(req.userId),
    });
  } catch (e) {
    const status = e.message === 'NOT_ENOUGH_SPIRIT_STONES' ? 400 : 400;
    res.status(status).json({ error: e.message });
  }
});

marketRouter.get('/exchange/listings', requireUser, (req, res) => {
  res.json({
    listings: listExchangeListings(),
    mine: listMyExchangeListings(req.userId),
    feeRate: getConfig().economy?.exchange?.feeRate ?? 0.1,
  });
});

marketRouter.post('/exchange/sell', requireUser, (req, res) => {
  const { itemId, price } = req.body;
  if (!itemId) return res.status(400).json({ error: 'ITEM_ID_REQUIRED' });
  try {
    const result = sellOnExchange(req.userId, itemId, price);
    res.json({
      ...result,
      user: publicUser(getUserById(req.userId)),
      inventory: listInventory(req.userId),
      mine: listMyExchangeListings(req.userId),
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

marketRouter.post('/exchange/buy', requireUser, (req, res) => {
  const { listingId } = req.body;
  if (!listingId) return res.status(400).json({ error: 'LISTING_ID_REQUIRED' });
  try {
    const result = buyExchangeListing(req.userId, listingId);
    res.json({
      ...result,
      user: publicUser(getUserById(req.userId)),
      inventory: listInventory(req.userId),
      listings: listExchangeListings(),
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

marketRouter.post('/exchange/cancel', requireUser, (req, res) => {
  const { listingId } = req.body;
  if (!listingId) return res.status(400).json({ error: 'LISTING_ID_REQUIRED' });
  try {
    const result = cancelExchangeListing(req.userId, listingId);
    res.json({
      ...result,
      inventory: listInventory(req.userId),
      mine: listMyExchangeListings(req.userId),
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

marketRouter.post('/clear-injuries', requireUser, (req, res) => {
  try {
    const result = clearInjuries(req.userId);
    res.json({
      ...result,
      user: publicUser(getUserById(req.userId)),
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
