/**
 * 从 item-templates + treasure-pavilion 公式生成百宝阁价目表
 * node scripts/gen-treasure-catalog.mjs
 */
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const templates = JSON.parse(readFileSync(join(root, 'config/item-templates.json'), 'utf8'));
const pavilion = JSON.parse(readFileSync(join(root, 'config/treasure-pavilion.json'), 'utf8'));

const { baseByType, rarityMultiplier } = pavilion.priceFormula;
const sellRarities = new Set(pavilion.sellRarities);
const attrs = templates.attributes;

function sumBase(item) {
  return attrs.reduce((s, a) => s + (item.base[a] || 0), 0);
}

function price(type, rarity) {
  const base = baseByType[type];
  const mult = rarityMultiplier[rarity];
  return Math.floor(base * mult);
}

/** 废丹回收：药材按模板基准属性总和计价 */
function herbMaterialValue(item) {
  return Math.max(10, sumBase(item) * 2);
}

const catalog = {
  generatedAt: new Date().toISOString(),
  currency: '灵石',
  sellRarities: pavilion.sellRarities,
  items: [],
};

const typeMap = [
  ['herbs', '药草'],
  ['cauldrons', '药鼎'],
  ['pillFires', '丹火'],
];

for (const [key, typeLabel] of typeMap) {
  for (const t of templates[key]) {
    if (!sellRarities.has(t.rarity)) continue;
    const buyPrice = price(typeLabel, t.rarity);
    const materialValue = typeLabel === '药草' ? herbMaterialValue(t) : null;
    catalog.items.push({
      templateId: t.id,
      name: t.name,
      type: typeLabel,
      rarity: t.rarity,
      buyPrice,
      ...(materialValue != null ? { herbMaterialValue: materialValue } : {}),
      ...(t.fuelMax != null ? { fuelMax: t.fuelMax } : {}),
    });
  }
}

catalog.recycle = {
  ...pavilion.recycle,
  note: '废丹回收 = 本炉 herbMaterialValue 之和 × rate',
};

writeFileSync(
  join(root, 'config/treasure-pavilion-catalog.json'),
  JSON.stringify(catalog, null, 2),
  'utf8'
);
console.log(`Wrote ${catalog.items.length} items to config/treasure-pavilion-catalog.json`);
