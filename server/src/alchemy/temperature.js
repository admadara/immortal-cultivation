import { getConfig } from '../config.js';

export function calcTMax(cauldron) {
  const { temperature } = getConfig().alchemy;
  const base = temperature.cauldronBaseMax[cauldron.rarity] ?? 80;
  const fire = cauldron.attrs['火'] ?? 0;
  const earth = cauldron.attrs['土'] ?? 0;
  return base + Math.floor(fire * temperature.cauldronMaxBonus['火']) + Math.floor(earth * temperature.cauldronMaxBonus['土']);
}

export function calcHeat(pillFire) {
  const { heatPerTick } = getConfig().alchemy.temperature;
  if (pillFire.attributeless) {
    return heatPerTick.attributelessFire.heat;
  }
  const a = pillFire.attrs;
  const scale = heatPerTick.attributedFire.rarityHeatScale[pillFire.rarity] ?? 1;
  const raw =
    heatPerTick.attributedFire.base +
    Math.floor((a['火'] ?? 0) * heatPerTick.attributedFire['from火']) +
    Math.floor((a['阳'] ?? 0) * heatPerTick.attributedFire['from阳']);
  return Math.floor(raw * scale);
}

export function calcCool(pillFire) {
  return pillFire.coolPerTick ?? getConfig().alchemy.temperature.coolPerTick.default ?? 0;
}

export function isExploded(T, TMax) {
  const buffer = getConfig().alchemy.temperature.allowOverheatBuffer ?? 50;
  return T > TMax + buffer;
}

export function isOverheat(T, TMax) {
  return T > TMax;
}
