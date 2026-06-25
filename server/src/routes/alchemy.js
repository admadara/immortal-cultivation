import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  createSession,
  getSession,
  getSessionForUser,
  queueHerb,
  endSession,
  persistSession,
} from '../alchemy/session.js';
import { runAlchemyTick } from '../alchemy/tick.js';
import { consolidate } from '../alchemy/consolidate.js';
import { ATTRS } from '../config.js';
import { applyExplosionReturns } from '../alchemy/explosion.js';
import {
  getItem,
  deleteItem,
  itemToCauldronEquip,
  itemToPillFire,
  itemToHerb,
  createItemWithAttrs,
  createPillItem,
  updateFuel,
} from '../services/itemService.js';
import { getConfig } from '../config.js';
import { calcTMax } from '../alchemy/temperature.js';
import { computeCraftBonuses } from '../services/pillCraftBonus.js';

export const alchemyRouter = Router();

alchemyRouter.use(requireUser);

/** 全部丹方成丹需求（开放查阅） */
alchemyRouter.get('/recipes', (req, res) => {
  const pills = getConfig().pills.pills.filter((p) => !p.isFallback && !p.deprecated);
  const list = pills.map((p) => {
    const target = p.liquid ?? p.liquidVariants?.[0] ?? null;
    const liquidText = target
      ? ATTRS.map((a) => {
          const v = target[a] ?? 0;
          return v > 0 ? `${a}${v}` : a === '阴' || a === '阳' ? `${a}≥0` : null;
        })
          .filter(Boolean)
          .join(' ')
      : p.liquidRange
        ? `五行和 ${p.liquidRange.need_sum_wuxing.min}～${p.liquidRange.need_sum_wuxing.max}`
        : '—';
    return {
      id: p.id,
      name: p.name,
      rarity: p.rarity,
      liquid: target,
      liquidText,
      note: p.note ?? '',
      minRealm: p.minRealm ?? p.suggestRealm ?? null,
      requiredHerbs: p.requiredHerbTemplateIds ?? [],
    };
  });
  res.json({ recipes: list });
});

alchemyRouter.post('/start', (req, res) => {
  const { cauldronItemId, pillFireItemId } = req.body;
  if (!cauldronItemId || !pillFireItemId) {
    return res.status(400).json({ error: 'CAULDRON_AND_FIRE_REQUIRED' });
  }
  try {
    const cauldron = getItem(cauldronItemId, req.userId);
    const fire = getItem(pillFireItemId, req.userId);
    if (!cauldron || cauldron.type !== '药鼎') return res.status(400).json({ error: 'INVALID_CAULDRON' });
    if (!fire || fire.type !== '丹火') return res.status(400).json({ error: 'INVALID_FIRE' });

    const session = createSession({
      userId: req.userId,
      cauldronEquip: itemToCauldronEquip(cauldron),
      pillFire: itemToPillFire(fire),
      cauldronItemId,
      pillFireItemId,
    });
    res.json({ session: publicSession(session, cauldron, fire) });
  } catch (e) {
    res.status(409).json({ error: e.message });
  }
});

alchemyRouter.get('/session', (req, res) => {
  const session = getSessionForUser(req.userId);
  if (!session) return res.status(404).json({ error: 'NO_SESSION' });
  res.json({ session: publicSession(session) });
});

alchemyRouter.post('/:sessionId/add-herb', (req, res) => {
  const session = getSession(req.params.sessionId);
  if (!session || session.userId !== req.userId) return res.status(404).json({ error: 'NOT_FOUND' });

  const itemId = req.body.itemId;
  if (!itemId) return res.status(400).json({ error: 'ITEM_ID_REQUIRED' });

  const herbItem = getItem(itemId, req.userId);
  if (!herbItem || herbItem.type !== '药草') return res.status(400).json({ error: 'INVALID_HERB' });

  const catalog = getConfig().treasureCatalog;
  const catalogEntry = catalog.items.find((i) => i.templateId === herbItem.templateId);
  const materialValue = catalogEntry?.herbMaterialValue ?? 30;

  try {
    const herb = itemToHerb(herbItem);
    deleteItem(itemId, req.userId);
    queueHerb(session, herb, materialValue);
    res.json({ session: publicSession(session) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

alchemyRouter.post('/:sessionId/tick', (req, res) => {
  const session = getSession(req.params.sessionId);
  if (!session || session.userId !== req.userId) return res.status(404).json({ error: 'NOT_FOUND' });

  const result = runAlchemyTick(session);
  if (session.pillFire.fuelRemaining != null) {
    updateFuel(session.pillFireItemId, Math.max(0, session.pillFire.fuelRemaining));
  }

  if (session.status === 'exploded') {
    const returns = applyExplosionReturns(session);
    for (const h of returns.returned) {
      createItemWithAttrs(req.userId, h.templateId, h.attrs);
    }
    persistSession(session);
    endSession(session);
    return res.json({ ...result, returns, session: publicSession(session) });
  }

  persistSession(session);
  res.json({ ...result, session: publicSession(session) });
});

alchemyRouter.post('/:sessionId/consolidate', (req, res) => {
  const session = getSession(req.params.sessionId);
  if (!session || session.userId !== req.userId) return res.status(404).json({ error: 'NOT_FOUND' });
  if (session.status !== 'active') return res.status(400).json({ error: 'SESSION_NOT_ACTIVE' });

  const result = consolidate(session);
  session.status = 'consolidated';
  session.resultPillId = result.pillId;

  const craftBonuses = computeCraftBonuses(session.herbsUsedCounts ?? {});

  const pillItem = createPillItem(req.userId, result.pillId, {
    herbCostBasis: session.sessionHerbCost ?? 0,
    craftLiquid: { ...session.liquid },
    craftBonuses,
  });

  persistSession(session);
  endSession(session);

  if (session.pillFire.fuelRemaining != null) {
    updateFuel(session.pillFireItemId, Math.max(0, session.pillFire.fuelRemaining));
  }

  res.json({
    result: { ...result, craftBonuses },
    pillItem,
    liquid: session.liquid,
    session: publicSession(session),
  });
});

function publicSession(s, cauldron, fire) {
  const TMax = cauldron ? calcTMax(itemToCauldronEquip(cauldron)) : calcTMax(s.cauldronEquip);
  return {
    id: s.id,
    userId: s.userId,
    status: s.status,
    tick: s.tick,
    liquid: s.liquid,
    temperature: s.temperature,
    TMax,
    cauldronCount: s.cauldron.length,
    hasPendingHerb: !!s.pendingHerb,
    fuelRemaining: s.pillFire?.fuelRemaining,
    herbsUsedCounts: s.herbsUsedCounts ?? {},
    sessionHerbCost: s.sessionHerbCost,
    resultPillId: s.resultPillId,
    explodeReason: s.explodeReason,
    cauldronItemId: s.cauldronItemId,
    pillFireItemId: s.pillFireItemId,
  };
}
