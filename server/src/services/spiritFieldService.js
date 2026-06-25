import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import { getUserById } from './userService.js';
import { getItem, deleteItem } from './itemService.js';
import { createItemForUser } from './itemService.js';
import { createSpiritSeedItem } from './itemService.js';
import { getSpiritSeedDef } from './spiritSeedLoot.js';
import { listInventory } from './itemService.js';

function plotCount() {
  return getConfig().spiritField?.plotCount ?? 6;
}

function defaultFieldState() {
  return {
    plots: Array.from({ length: plotCount() }, (_, index) => ({
      index,
      status: 'empty',
      seedTemplateId: null,
      herbTemplateId: null,
      plantedAt: null,
      readyAt: null,
    })),
  };
}

function loadField(userRow) {
  if (!userRow?.spirit_field_json) return defaultFieldState();
  try {
    const parsed = JSON.parse(userRow.spirit_field_json);
    const plots = defaultFieldState().plots.map((p, i) => ({
      ...p,
      ...(parsed.plots?.[i] ?? {}),
      index: i,
    }));
    return { plots: syncPlotStatuses(plots) };
  } catch {
    return defaultFieldState();
  }
}

function syncPlotStatuses(plots) {
  const now = Date.now();
  return plots.map((p) => {
    if (p.status === 'growing' && p.readyAt && now >= new Date(p.readyAt).getTime()) {
      return { ...p, status: 'ready' };
    }
    return p;
  });
}

function saveField(userId, field) {
  getDb()
    .prepare('UPDATE users SET spirit_field_json = ? WHERE id = ?')
    .run(JSON.stringify(field), userId);
}

export function getSpiritFieldOverview(userId) {
  const user = getUserById(userId);
  const field = loadField(user);
  const seeds = listInventory(userId).filter((i) => i.type === '灵种');
  const seedCatalog = getConfig().spiritField?.seeds ?? [];
  return {
    field,
    seeds,
    seedCatalog,
    plotCount: plotCount(),
  };
}

export function plantSeed(userId, plotIndex, seedItemId) {
  const user = getUserById(userId);
  const field = loadField(user);
  const plot = field.plots[plotIndex];
  if (!plot) throw new Error('INVALID_PLOT');
  if (plot.status !== 'empty') throw new Error('PLOT_OCCUPIED');

  const item = getItem(seedItemId, userId);
  if (!item || item.type !== '灵种') throw new Error('NOT_SPIRIT_SEED');
  const seedDef = getSpiritSeedDef(item.templateId);
  if (!seedDef) throw new Error('UNKNOWN_SEED');

  deleteItem(seedItemId, userId);

  const growMs = (seedDef.growMinutes ?? 60) * 60 * 1000;
  const plantedAt = nowIso();
  const readyAt = new Date(Date.now() + growMs).toISOString();

  field.plots[plotIndex] = {
    index: plotIndex,
    status: 'growing',
    seedTemplateId: seedDef.id,
    herbTemplateId: seedDef.herbTemplateId,
    plantedAt,
    readyAt,
    seedName: seedDef.name,
  };
  saveField(userId, field);
  return getSpiritFieldOverview(userId);
}

export function harvestPlot(userId, plotIndex) {
  const user = getUserById(userId);
  const field = loadField(user);
  const plot = field.plots[plotIndex];
  if (!plot) throw new Error('INVALID_PLOT');
  if (plot.status === 'empty') throw new Error('PLOT_EMPTY');
  if (plot.status === 'growing') throw new Error('NOT_READY');

  const herb = createItemForUser(userId, plot.herbTemplateId);
  field.plots[plotIndex] = {
    index: plotIndex,
    status: 'empty',
    seedTemplateId: null,
    herbTemplateId: null,
    plantedAt: null,
    readyAt: null,
  };
  saveField(userId, field);
  return { overview: getSpiritFieldOverview(userId), herb };
}

export function grantSpiritSeed(userId, seedTemplateId) {
  return createSpiritSeedItem(userId, seedTemplateId);
}
