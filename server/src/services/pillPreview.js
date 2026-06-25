import { getConfig } from '../config.js';
import { getItem } from './itemService.js';
import { getUserById } from './userService.js';
import { ensureCultivation, meetsMinRealm, expNeededForNextLayer } from './cultivationService.js';
import { ATTRS } from '../config.js';
import { computePillBaseExp, yinYangBonusNote } from './pillExpCalc.js';
import { applyCraftBonusesToExp, formatCraftBonusPreviewLines, mergeRootExtraDelta } from './pillCraftBonus.js';

function getPillDef(templateId) {
  return getConfig().pills.pills.find((p) => p.id === templateId);
}

function formatDuration(sec) {
  if (!sec) return '';
  if (sec >= 3600) return `${Math.round(sec / 3600)} 小时`;
  return `${Math.round(sec / 60)} 分钟`;
}

function previewRootEffect(effect, roots) {
  if (effect.mode === 'all') {
    const cap = effect.cap ?? 100;
    return roots.map((r) => {
      const after = Math.min(cap, r.perfection + effect.delta);
      return { icon: 'root', text: `全部灵根：${r.element} ${r.perfection}% → ${after}%` };
    });
  }
  if (effect.mode === 'lowest') {
    const target = roots.reduce((a, b) => (a.perfection <= b.perfection ? a : b));
    const after = Math.min(100, target.perfection + effect.delta);
    return [{ icon: 'root', text: `最低灵根 ${target.element}：${target.perfection}% → ${after}%` }];
  }
  if (effect.mode === 'random_one') {
    const d =
      effect.delta != null
        ? effect.delta
        : `${effect.min}～${effect.max}`;
    return [{ icon: 'root', text: `随机一条灵根 完美度 ${d > 0 ? '+' : ''}${d}%` }];
  }
  return [{ icon: 'root', text: '灵根变化' }];
}

function previewExpEffect(effect, pillDef, item) {
  const base = computePillBaseExp(effect, pillDef, item);
  const yyNote = yinYangBonusNote(effect, pillDef, item);
  const { total, craftExtra } = applyCraftBonusesToExp(base, item.meta?.craftBonuses ?? []);
  const subs = [];
  if (yyNote) subs.push(yyNote);
  if (craftExtra > 0) subs.push(`含药材成丹加成 +${craftExtra}`);
  return [
    {
      icon: 'exp',
      text: `修为经验 +${total}`,
      sub: subs.length ? subs.join('；') : null,
    },
  ];
}

function previewAttrEffect(effect) {
  const parts = [];
  for (const k of ATTRS) {
    if (effect[k] != null && k !== 'type' && k !== 'durationSec') {
      parts.push(`${k} +${effect[k]}`);
    }
  }
  const dur = formatDuration(effect.durationSec ?? 3600);
  return [{ icon: 'attr', text: `属性 ${parts.join('、')}`, sub: dur ? `持续 ${dur}` : null }];
}

export function previewPillConsume(userId, itemId) {
  const item = getItem(itemId, userId);
  if (!item) throw new Error('ITEM_NOT_FOUND');
  if (item.type !== '丹药') throw new Error('NOT_A_PILL');

  const pillDef = getPillDef(item.templateId);
  if (!pillDef) throw new Error('PILL_DEF_NOT_FOUND');

  const userRow = getUserById(userId);
  const cult = ensureCultivation(userRow);
  const minRealm = pillDef.minRealm ?? pillDef.suggestRealm;
  const canConsume = meetsMinRealm(cult.realmId, minRealm);
  const craftBonuses = item.meta?.craftBonuses ?? [];

  const effects = [];
  for (const effect of pillDef.effects ?? []) {
    switch (effect.type) {
      case 'exp':
        effects.push(...previewExpEffect(effect, pillDef, item));
        break;
      case 'root_perfection': {
        const merged = mergeRootExtraDelta(craftBonuses, effect);
        effects.push(...previewRootEffect(merged, cult.roots));
        break;
      }
      case 'attr':
        effects.push(...previewAttrEffect(effect));
        break;
      case 'attr_random':
        effects.push({
          icon: 'attr',
          text: `随机属性 ${effect.delta > 0 ? '+' : ''}${effect.delta ?? 1}（随机一维）`,
          sub: '持续 1 小时',
        });
        break;
      case 'heal_hp': {
        const parts = [];
        if (effect.flat) parts.push(`气血 +${effect.flat}`);
        if (effect.percent) parts.push(`气血 +${Math.round(effect.percent * 100)}%`);
        effects.push({
          icon: 'info',
          text: parts.length ? parts.join('，') : '恢复气血',
          sub: null,
        });
        break;
      }
      case 'heal_mp': {
        const parts = [];
        if (effect.flat) parts.push(`灵力 +${effect.flat}`);
        if (effect.percent) parts.push(`灵力 +${Math.round(effect.percent * 100)}%`);
        effects.push({
          icon: 'info',
          text: parts.length ? parts.join('，') : '恢复灵力',
          sub: null,
        });
        break;
      }
      case 'heal_both': {
        const hp = [];
        const mp = [];
        const hpFlat = effect.hpFlat ?? effect.flat;
        const mpFlat = effect.mpFlat;
        const hpPct = effect.hpPercent ?? effect.percent;
        const mpPct = effect.mpPercent ?? effect.percent;
        if (hpFlat) hp.push(`+${hpFlat}`);
        if (hpPct) hp.push(`+${Math.round(hpPct * 100)}%`);
        if (mpFlat) mp.push(`+${mpFlat}`);
        if (mpPct) mp.push(`+${Math.round(mpPct * 100)}%`);
        effects.push({
          icon: 'info',
          text: `气血 ${hp.join('') || '—'} · 灵力 ${mp.join('') || '—'}`,
          sub: null,
        });
        break;
      }
      case 'clear_flag':
      case 'buff':
        effects.push({ icon: 'info', text: `${effect.type}：暂未实现`, sub: null });
        break;
      default:
        effects.push({ icon: 'info', text: '未知效果', sub: null });
    }
  }

  const craftBonusLines = formatCraftBonusPreviewLines(craftBonuses);

  const warnings = [];
  if (!canConsume) {
    warnings.push(`需要境界：${minRealm}（当前 ${cult.realmName}）`);
  }
  if (item.meta?.isWaste) {
    warnings.push('废丹：也可在百宝阁回收换灵石');
  }

  return {
    item: {
      id: item.id,
      name: item.name,
      rarity: item.rarity,
      templateId: item.templateId,
      isWaste: !!item.meta?.isWaste,
    },
    pill: {
      id: pillDef.id,
      name: pillDef.name,
      rarity: pillDef.rarity,
      minRealm: minRealm ?? null,
    },
    canConsume,
    effects,
    craftBonuses,
    craftBonusLines,
    warnings,
    cultivationSnapshot: {
      realmName: cult.realmName,
      layer: cult.layer,
      exp: cult.exp,
      expToNextLayer: expNeededForNextLayer(cult.realmId, cult.layer),
    },
  };
}
