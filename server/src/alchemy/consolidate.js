import { getConfig } from '../config.js';
import { ATTRS } from '../config.js';
import { wuxingSum } from './attrs.js';
import { herbsUsedTemplateIds } from '../services/pillCraftBonus.js';
import { listInventory } from '../services/itemService.js';
import { ensureCultivation, meetsMinRealm } from '../services/cultivationService.js';
import { getUserById } from '../services/userService.js';

const DEFAULT_RARITY_TIER = {
  平凡: 1,
  珍品: 1.4,
  稀有: 2,
  传说: 3,
  仙珍: 5,
};

function liquidExactMatch(liquid, target) {
  return ATTRS.every((a) => (liquid[a] ?? 0) === (target[a] ?? 0));
}

function matchRangePill(liquid, pill) {
  const range = pill.liquidRange;
  if (!range?.need_sum_wuxing) return false;
  if (range.otherDimsMustBeZero && (liquid['阴'] !== 0 || liquid['阳'] !== 0)) return false;
  const sum = wuxingSum(liquid);
  const { min, max } = range.need_sum_wuxing;
  return sum >= min && sum <= max;
}

function targetsForPill(pill) {
  if (pill.liquidVariants?.length) return pill.liquidVariants;
  if (pill.liquid) return [pill.liquid];
  return [];
}

/** 药液各维满足丹方要求：七维均为 药液 ≥ 目标（含阴阳；目标为 0 即 ≥0 即可） */
export function liquidSatisfiesExactPill(liquid, pill) {
  const targets = targetsForPill(pill);
  if (!targets.length) return false;
  return targets.some((target) =>
    ATTRS.every((a) => {
      const need = target[a] ?? 0;
      const have = liquid[a] ?? 0;
      return have >= need;
    })
  );
}

export function liquidSatisfiesPill(liquid, pill) {
  if (pill.matchType === 'range') return matchRangePill(liquid, pill);
  return liquidSatisfiesExactPill(liquid, pill);
}

/** 与目标药液的距离，越小越接近 */
export function liquidCloseness(liquid, pill) {
  if (pill.matchType === 'range' && pill.liquidRange?.need_sum_wuxing) {
    const sum = wuxingSum(liquid);
    const { min, max } = pill.liquidRange.need_sum_wuxing;
    const mid = (min + max) / 2;
    let dist = Math.abs(sum - mid);
    if (pill.liquidRange.otherDimsMustBeZero) {
      dist += (liquid['阴'] ?? 0) * 3 + (liquid['阳'] ?? 0) * 3;
    }
    return dist;
  }

  const targets = targetsForPill(pill);
  if (!targets.length) return 999;
  let best = Infinity;
  for (const target of targets) {
    let dist = 0;
    for (const a of ATTRS) {
      const need = target[a] ?? 0;
      const have = liquid[a] ?? 0;
      dist += Math.abs(have - need);
    }
    best = Math.min(best, dist);
  }
  return best;
}

export function getOwnedRecipePillIds(userId) {
  const ids = new Set();
  for (const item of listInventory(userId, '丹方')) {
    const pid = item.meta?.pillTemplateId ?? item.templateId;
    if (typeof pid === 'string' && pid.startsWith('pill_')) ids.add(pid);
  }
  return ids;
}

function rarityTierMap() {
  return getConfig().alchemy?.consolidate?.rarityTier ?? DEFAULT_RARITY_TIER;
}

/** 废丹权重：丹炉+丹火稀有度均值映射 5%～30% */
export function computeWasteWeight(session) {
  const tier = rarityTierMap();
  const cTier = tier[session.cauldronEquip?.rarity] ?? 1;
  const fTier = tier[session.pillFire?.rarity] ?? 1;
  const avg = (cTier + fTier) / 2;
  const minT = 1;
  const maxT = 5;
  const t = Math.min(maxT, Math.max(minT, avg));
  const { wasteWeightMin = 0.05, wasteWeightMax = 0.3 } = getConfig().alchemy?.consolidate ?? {};
  return wasteWeightMin + ((t - minT) / (maxT - minT)) * (wasteWeightMax - wasteWeightMin);
}

function pickWeighted(entries) {
  const total = entries.reduce((s, e) => s + e.weight, 0);
  if (total <= 0) return entries[0]?.pill;
  let r = Math.random() * total;
  for (const e of entries) {
    r -= e.weight;
    if (r <= 0) return e.pill;
  }
  return entries[entries.length - 1]?.pill;
}

/**
 * 凝丹：满足药液条件的已学丹方入池 + 必含废丹；按接近度加权随机，不再精确匹配必成。
 */
export function consolidate(session) {
  const { pills, alchemy } = getConfig();
  const liquid = session.liquid;
  const wasteId = alchemy.consolidate.fallbackPillId ?? 'pill_000';
  const wastePill = pills.pills.find((p) => p.id === wasteId);
  const userRow = getUserById(session.userId);
  const cult = ensureCultivation(userRow);

  const closenessDecay = alchemy.consolidate?.closenessDecay ?? 0.35;
  const candidates = [];

  for (const pill of pills.pills) {
    if (pill.isFallback || pill.deprecated) continue;
    if (!liquidSatisfiesPill(liquid, pill)) continue;

    if (pill.requiredHerbTemplateIds?.length) {
      const used = herbsUsedTemplateIds(session.herbsUsedCounts ?? {});
      const ok = pill.requiredHerbTemplateIds.every((id) => used.includes(id));
      if (!ok) continue;
    }

    const minRealm = pill.minRealm ?? pill.suggestRealm;
    if (minRealm && !meetsMinRealm(cult.realmId, minRealm)) continue;

    const closeness = liquidCloseness(liquid, pill);
    candidates.push({
      pill,
      weight: Math.exp(-closeness * closenessDecay),
    });
  }

  const entries = [
    {
      pill: wastePill ?? { id: wasteId, name: '废丹' },
      weight: computeWasteWeight(session),
    },
    ...candidates,
  ];

  const matched = pickWeighted(entries);

  session.status = 'consolidated';
  session.resultPillId = matched?.id ?? wasteId;
  return {
    pillId: session.resultPillId,
    pillName: matched?.name ?? '废丹',
    poolSize: entries.length,
    candidateCount: candidates.length,
    wasteWeight: entries[0].weight,
  };
}

/** @deprecated 仅测试/兼容引用 */
export function matchExactPill(liquid, pill) {
  const targets = targetsForPill(pill);
  return targets.some((v) => liquidExactMatch(liquid, v));
}
