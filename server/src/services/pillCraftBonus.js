import { getConfig } from '../config.js';

function getHerbDef(templateId) {
  return getConfig().itemTemplates.herbs.find((h) => h.id === templateId);
}

/**
 * 根据本炉药材投入次数，汇总成丹附加效果（写入丹药 meta.craftBonuses）
 * @param {Record<string, number>} herbsUsedCounts
 */
export function computeCraftBonuses(herbsUsedCounts = {}) {
  const bonuses = [];
  for (const [herbId, count] of Object.entries(herbsUsedCounts)) {
    const n = Number(count) || 0;
    if (n <= 0) continue;
    const herb = getHerbDef(herbId);
    if (!herb?.pillBonuses?.length) continue;
    for (const raw of herb.pillBonuses) {
      const stack = raw.stack ?? 'once';
      const times = stack === 'per_use' ? n : 1;
      const source = times > 1 ? `${herb.name}×${times}` : herb.name;
      switch (raw.type) {
        case 'exp_flat':
          bonuses.push({
            type: 'exp_flat',
            amount: (raw.amount ?? 0) * times,
            source,
            herbId,
            label: raw.label ?? herb.name,
          });
          break;
        case 'exp_percent':
          bonuses.push({
            type: 'exp_percent',
            percent: raw.percent ?? 0,
            source,
            herbId,
            label: raw.label ?? herb.name,
          });
          break;
        case 'root_extra':
          bonuses.push({
            type: 'root_extra',
            delta: (raw.delta ?? 0) * times,
            mode: raw.mode ?? 'all',
            source,
            herbId,
            label: raw.label ?? herb.name,
          });
          break;
        default:
          break;
      }
    }
  }
  return bonuses;
}

/** 药材加成后的总经验：先加固定值，再按百分比放大（基于加成前基础值） */
export function applyCraftBonusesToExp(baseExp, craftBonuses = []) {
  let flatSum = 0;
  let percentSum = 0;
  for (const b of craftBonuses) {
    if (b.type === 'exp_flat') flatSum += b.amount ?? 0;
    if (b.type === 'exp_percent') percentSum += b.percent ?? 0;
  }
  const afterFlat = baseExp + flatSum;
  const total = Math.floor(afterFlat * (1 + percentSum));
  return {
    total,
    flatSum,
    percentSum,
    craftExtra: total - baseExp,
  };
}

export function mergeRootExtraDelta(craftBonuses = [], effect) {
  if (effect.type !== 'root_perfection') return effect;
  let extra = 0;
  for (const b of craftBonuses) {
    if (b.type !== 'root_extra') continue;
    if (b.mode === 'all' || b.mode === effect.mode) extra += b.delta ?? 0;
  }
  if (!extra) return effect;
  return { ...effect, delta: (effect.delta ?? 0) + extra };
}

export function formatCraftBonusPreviewLines(craftBonuses = []) {
  const lines = [];
  for (const b of craftBonuses) {
    const sub = b.label ? `${b.label}（${b.source}）` : b.source;
    if (b.type === 'exp_flat' && b.amount > 0) {
      lines.push({
        icon: 'herb',
        text: `成丹药引：经验 +${b.amount}`,
        sub,
      });
    } else if (b.type === 'exp_percent' && b.percent > 0) {
      lines.push({
        icon: 'herb',
        text: `成丹药引：经验 +${Math.round(b.percent * 100)}%`,
        sub,
      });
    } else if (b.type === 'root_extra' && b.delta) {
      lines.push({
        icon: 'herb',
        text: `成丹药引：灵根效果 +${b.delta}%`,
        sub,
      });
    }
  }
  return lines;
}

/** 旧会话 herbs_used 可能是 string[] */
export function normalizeHerbsUsedCounts(raw) {
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const counts = {};
    for (const id of raw) counts[id] = (counts[id] ?? 0) + 1;
    return counts;
  }
  if (typeof raw === 'object') return { ...raw };
  return {};
}

export function herbsUsedTemplateIds(counts) {
  return Object.keys(counts).filter((id) => (counts[id] ?? 0) > 0);
}
