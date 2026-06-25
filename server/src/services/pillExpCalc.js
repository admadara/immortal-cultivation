import { getConfig } from '../config.js';
import { applyCraftBonusesToExp } from './pillCraftBonus.js';

/** 丹方 exp 效果：基础 + 阴阳药液加成（不含药材成丹加成） */
export function computePillBaseExp(effect, pillDef, item) {
  let amount = effect.base ?? 0;
  if (!effect.yinYangBonus || !item.meta?.craftLiquid || !pillDef.liquid) {
    return amount;
  }
  const liq = item.meta.craftLiquid;
  const declared = pillDef.liquid ?? {};
  let yin = 0;
  let yang = 0;
  if (declared['阴'] != null) yin = liq['阴'] ?? 0;
  if (declared['阳'] != null) yang = liq['阳'] ?? 0;
  const cap = getConfig().alchemy?.yinyangReaction?.expBonusOnPill?.cap ?? 500;
  const coeff =
    getConfig().alchemy?.yinyangReaction?.expBonusOnPill?.pillRarityCoeff?.[pillDef.rarity] ?? 0;
  const bonus = Math.min(cap, Math.floor((yin + yang) * 2 * (1 + coeff)));
  return amount + bonus;
}

export function computePillTotalExp(effect, pillDef, item) {
  const base = computePillBaseExp(effect, pillDef, item);
  return applyCraftBonusesToExp(base, item.meta?.craftBonuses ?? []).total;
}

export function yinYangBonusNote(effect, pillDef, item) {
  if (!effect.yinYangBonus || !item.meta?.craftLiquid || !pillDef.liquid) return null;
  const baseOnly = effect.base ?? 0;
  const withYy = computePillBaseExp(effect, pillDef, item);
  const bonus = withYy - baseOnly;
  return bonus > 0 ? `含阴阳加成 +${bonus}` : null;
}
