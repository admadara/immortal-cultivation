import { resolveSpellCombatStats } from './equipmentService.js';

/** 与 combatService.calcDamage 一致（无抗性时） */
export function estimateSpellDamage(spellDef, level, scalingStatValue) {
  const combat = resolveSpellCombatStats(spellDef, level);
  const scale = Math.max(0, Number(scalingStatValue) || 0);
  const raw = (combat.power ?? 50) * (1 + scale / 80);
  return Math.max(1, Math.floor(raw));
}

function formatDamageDetail(def, level, stats = null) {
  const combat = resolveSpellCombatStats(def, level);
  const statKey = def.scalingStat ?? '灵力';
  const scaleVal = stats?.[statKey] ?? stats?.total ?? 30;
  const dmg = estimateSpellDamage(def, level, scaleVal);
  const power = combat.power ?? def.power ?? 50;
  const hit = Math.round((combat.hitRate ?? def.hitRate ?? 0.9) * 100);
  const statLabel = stats ? `当前${statKey} ${scaleVal}` : `示例${statKey} ${scaleVal}`;
  return [
    `伤害公式：floor(威能 × (1 + ${statKey}/80) × 抗性修正)`,
    `本阶威能 ${power} · ${statLabel} → 对无抗性目标约 ${dmg} 点`,
    `命中 ${hit}% · 耗灵 ${combat.mpCost ?? def.mpCost ?? 0}`,
  ].join(' · ');
}

export function formatSpellEffectLine(def, level = 1, stats = null) {
  const combat = resolveSpellCombatStats(def, level);
  const mp = combat?.mpCost ?? def?.mpCost ?? 0;

  if (def?.passive && def?.effect === 'buff_stat') {
    const stat = combat?.buffStat ?? def.buffStat ?? '—';
    const amt = combat?.buffAmount ?? def.buffBase ?? 2;
    const per = def.buffPerLevel ?? 1;
    return `被动 · 面板 ${stat} +${amt}（每级 +${per}，战斗外生效）`;
  }
  if (def?.passive && def?.effect === 'buff_stat_all') {
    const amt = combat?.buffAmount ?? def.buffBase ?? 1;
    const per = def.buffPerLevel ?? 0.5;
    return `被动 · 面板五维各 +${amt}（每级各 +${per}）`;
  }
  if (def?.effect === 'buff_stat') {
    const stat = combat?.buffStat ?? def.buffStat;
    const amt = combat?.buffAmount ?? def.buffBase ?? 2;
    return `主动 · 战斗内 ${stat} +${amt} · 耗灵 ${mp}`;
  }
  if (def?.effect === 'heal') {
    const ratio = Math.round((combat?.healRatio ?? def.healRatio ?? 0.2) * 100);
    return `疗伤 · 恢复约 ${ratio}% 最大气血 · 耗灵 ${mp}`;
  }
  if (def?.effect === 'shield') {
    const ratio = Math.round((combat?.shieldRatio ?? def.shieldRatio ?? 0.25) * 100);
    return `护体 · 护盾约 ${ratio}% 最大气血 · 耗灵 ${mp}`;
  }
  if (def?.power != null || def.school === 'body' || def.school === 'arcane') {
    return formatDamageDetail(def, level, stats);
  }
  const power = combat?.power ?? def.power ?? '—';
  const hit = Math.round((combat?.hitRate ?? def.hitRate ?? 0) * 100);
  return `威能 ${power} · 耗灵 ${mp} · 命中 ${hit}%`;
}

export function spellDetailBundle(def, level = 1, nextLevel = null, stats = null) {
  const maxLevel = def.maxLevel ?? 10;
  const cur = formatSpellEffectLine(def, level, stats);
  const next =
    nextLevel != null && nextLevel <= maxLevel
      ? formatSpellEffectLine(def, nextLevel, stats)
      : null;
  return {
    desc: def.desc ?? '',
    currentEffect: cur,
    nextLevelEffect: next,
    school: def.school,
    passive: !!def.passive,
  };
}
