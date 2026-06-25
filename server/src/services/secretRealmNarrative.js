import { findTemplate } from './itemFactory.js';
import { getConfig } from '../config.js';

function encounterName(encounterId) {
  return getConfig().combat.encounters[encounterId]?.name ?? '妖兽';
}

function pick(arr) {
  if (!arr?.length) return '';
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickWeighted(table) {
  if (!table?.length) return null;
  const sum = table.reduce((s, e) => s + (e.weight ?? 1), 0);
  let r = Math.random() * sum;
  for (const entry of table) {
    r -= entry.weight ?? 1;
    if (r <= 0) return entry;
  }
  return table[table.length - 1];
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function rollD20() {
  return randInt(1, 20);
}

function tierFromRoll(value, thresholds = { great: 17, good: 12, normal: 6 }) {
  if (value >= thresholds.great) return 'great';
  if (value >= thresholds.good) return 'good';
  if (value >= thresholds.normal) return 'normal';
  return 'poor';
}

const TIER_LABEL = { great: '大吉', good: '吉', normal: '平', poor: '凶' };

function pool(cfg, key, realmId) {
  const byRealm = cfg[`${key}ByRealm`]?.[realmId];
  if (byRealm?.length) return byRealm;
  return cfg[key] ?? [];
}

function fmt(template, vars) {
  if (!template) return '';
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

/** 预掷奇遇（仅数值，不写入用户） */
export function preRollEncounter(encounter) {
  if (!encounter || encounter.type === 'none') {
    return { type: 'none', teaser: pick(['风平浪静', '一路无事', '灵气平和']) };
  }
  if (encounter.type === 'exp') {
    const gained = randInt(encounter.exp.min, encounter.exp.max);
    return { type: 'exp', gained, teaser: `灵气涌动（预估 ${encounter.exp.min}～${encounter.exp.max}）` };
  }
  if (encounter.type === 'injury') {
    return {
      type: 'injury',
      debuff: encounter.debuff,
      durationSec: encounter.durationSec,
      expPenaltyPercent: encounter.expPenaltyPercent ?? 0,
      teaser: `凶险征兆：${encounter.debuff}`,
    };
  }
  if (encounter.type === 'rare_drop') {
    const tpl = findTemplate(encounter.itemTemplateId);
    return {
      type: 'rare_drop',
      itemTemplateId: encounter.itemTemplateId,
      itemName: tpl?.name ?? '未知宝物',
      rarity: tpl?.rarity,
      teaser: `异光隐现，似有 ${tpl?.name ?? '宝物'} 之兆`,
    };
  }
  if (encounter.type === 'eq_drop') {
    return {
      type: 'eq_drop',
      realmMin: encounter.realmMin,
      maxRarity: encounter.maxRarity,
      teaser: '岩缝中有法器灵光一闪，或可在深处觅得',
    };
  }
  return { type: 'none' };
}

export function encounterRevealText(pre) {
  if (!pre || pre.type === 'none') return pick([
    '行至此处，四周寂静，未见异常。',
    '你屏息片刻，确认并无追兵或陷阱。',
    '灵风平缓，此次路段平安度过。',
  ]);
  if (pre.type === 'exp') {
    return pick([
      `丹田一热，修为 +${pre.gained}！`,
      `灵光灌体，你得了 ${pre.gained} 点修为。`,
      `吐纳之间，+${pre.gained} 经验入账。`,
    ]);
  }
  if (pre.type === 'injury') return `不妙！${pre.debuff}（经验 -${pre.expPenaltyPercent ?? 0}%）`;
  if (pre.type === 'rare_drop') {
    return pick([
      `天幸！意外获得 ${pre.itemName}。`,
      `残匣崩裂，${pre.itemName} 滚落而出！`,
      `你捞到 ${pre.itemName}，心中一喜。`,
    ]);
  }
  if (pre.type === 'eq_drop') {
    const name = pre.item?.name ?? pre.itemName ?? '法器'
    return pick([
      `天幸！意外获得 ${name}。`,
      `残匣中 ${name} 光华大盛，落入你手！`,
      `你拾得 ${name}，此行不虚。`,
    ]);
  }
  return '奇遇难测……';
}

export function pickChoiceResultText(choice) {
  if (Array.isArray(choice?.resultTexts) && choice.resultTexts.length) {
    return pick(choice.resultTexts);
  }
  return choice?.resultText ?? '你做出了选择。';
}

export function generateExplorationNodes(realm, pending, explorationCfg) {
  const cfg = explorationCfg ?? {};
  const nodes = [];
  let seq = 0;
  const nid = () => `n${seq++}`;
  const realmId = realm.id;

  const enterPool = pool(cfg, 'enterTexts', realmId);
  nodes.push({
    id: nid(),
    kind: 'narration',
    title: pick(['踏入秘境', '界门开启', '初入秘域']),
    text: fmt(pick(enterPool) || '你御气踏入【{realm}】。{desc}', {
      realm: realm.name,
      desc: realm.desc ?? '',
    }),
  });

  const travelCount = randInt(
    cfg.travelSegmentMin ?? 1,
    cfg.travelSegmentMax ?? 3
  );
  const travelUsed = new Set();
  for (let t = 0; t < travelCount; t++) {
    const travelPool = pool(cfg, 'travelTexts', realmId);
    let text = pick(travelPool);
    for (let guard = 0; guard < 8 && travelUsed.has(text); guard++) {
      text = pick(travelPool);
    }
    travelUsed.add(text);
    nodes.push({
      id: nid(),
      kind: 'narration',
      title: pick(['深入', '探路', '前行', '迂回']),
      text: text || '林深雾重，你步步为营。',
    });

    if (Math.random() < (cfg.microEventChance ?? 0.42)) {
      const micro = pickWeighted(cfg.microEvents ?? []);
      if (micro) {
        const microText = fmt(pick(micro.texts ?? ['异象一闪而过。']), {
          realm: realm.name,
        });
        if (micro.kind === 'roll' && micro.roll) {
          const value = rollD20();
          const tier = tierFromRoll(value, micro.roll.thresholds);
          const tierKey = tier;
          nodes.push({
            id: nid(),
            kind: 'roll',
            title: micro.title ?? '途中检定',
            text: fmt(pick(micro.roll.resultTexts?.[tierKey] ?? micro.texts), {
              realm: realm.name,
              roll: value,
            }),
            roll: {
              label: micro.roll.label ?? '检定',
              value,
              max: 20,
              tier,
              tierLabel: TIER_LABEL[tier],
            },
          });
          if (micro.roll.recordTier) {
            pending.microRolls = pending.microRolls ?? [];
            pending.microRolls.push({ title: micro.title, tier, value });
          }
        } else {
          nodes.push({
            id: nid(),
            kind: 'narration',
            title: micro.title ?? '途中异状',
            text: microText,
          });
        }
      }
    }
  }

  if (pending.combatEncounter && !pending.combatResolved) {
    const ce = pending.combatEncounter;
    const count = ce.enemyCount ?? 1;
    const name = encounterName(ce.encounterId);
    const text =
      count > 1
        ? `腥风扑面，${count} 头${name} 同时围了上来！需尽数击败方可继续。`
        : `腥风扑面，${name} 拦住了去路！需击败方可继续。`;
    nodes.push({
      id: nid(),
      kind: 'combat',
      title: count > 1 ? '遭遇群兽' : '遭遇妖兽',
      text,
      encounterId: ce.encounterId,
      enemyCount: count,
    });
  }

  if (pending.specialEncounter) {
    const se = pending.specialEncounter;
    const intro = pick(se.intros ?? []) || se.text;
    nodes.push({
      id: nid(),
      kind: 'choice',
      title: se.title,
      text: intro,
      encounterId: se.id,
      choices: se.choices.map((c) => ({ id: c.id, label: c.label })),
    });
  } else if (Math.random() < (cfg.ambientFlavorChance ?? 0.25)) {
    nodes.push({
      id: nid(),
      kind: 'narration',
      title: pick(['灵机', '远望', '息养']),
      text: pick(pool(cfg, 'ambientTexts', realmId)) || '你稍作调息，继续向深处进发。',
    });
  }

  const searchValue = rollD20();
  const searchTier = tierFromRoll(searchValue);
  const searchTexts = cfg.searchRollTexts?.[searchTier] ?? cfg.searchRollTexts?.normal;
  nodes.push({
    id: nid(),
    kind: 'roll',
    title: '搜刮检定',
    text: fmt(pick(searchTexts) || '你蹲下身细细翻找……', { roll: searchValue, realm: realm.name }),
    roll: {
      label: '搜刮',
      value: searchValue,
      max: 20,
      tier: searchTier,
      tierLabel: TIER_LABEL[searchTier],
    },
  });

  nodes.push({
    id: nid(),
    kind: 'narration',
    title: pick(['搜寻', '采撷', '翻检']),
    text: pick(pool(cfg, 'gatherTexts', realmId)) || '你在残迹间搜寻灵物……',
  });

  const stoneTier = pending.spiritStone >= (realm.baseRewards.spiritStone.max * 0.75)
    ? 'great'
    : pending.spiritStone <= (realm.baseRewards.spiritStone.min * 1.15)
      ? 'poor'
      : 'good';
  const stoneTexts = cfg.spiritStoneTexts?.[stoneTier] ?? cfg.spiritStoneTexts?.good;
  nodes.push({
    id: nid(),
    kind: 'reward',
    title: '灵石',
    text: fmt(pick(stoneTexts) || '拾得灵石 {amount} 枚。', {
      amount: pending.spiritStone,
      realm: realm.name,
    }),
    reward: { type: 'spiritStone', amount: pending.spiritStone },
  });

  const lootFindPool = pool(cfg, 'lootFindTexts', realmId);
  pending.lootSpecs.forEach((loot, i) => {
    const lootTier = ['仙珍', '传说', '稀有'].includes(loot.rarity) ? 'great' : loot.rarity === '珍品' ? 'good' : 'normal';
    const byRarity = cfg.lootTexts?.[lootTier] ?? lootFindPool;
    nodes.push({
      id: nid(),
      kind: 'reward',
      title: pick(['材料', '发现', '收获']),
      text: fmt(pick(byRarity) || '发现 {item}，收入囊中。', {
        item: loot.name,
        rarity: loot.rarity,
        realm: realm.name,
      }),
      reward: { type: 'item', item: loot },
    });
  });

  if (Math.random() < (cfg.extraEncounterTeaserChance ?? 0.35)) {
    nodes.push({
      id: nid(),
      kind: 'narration',
      title: '异变先兆',
      text: pending.encounterPre.teaser || pick(pool(cfg, 'encounterTeasers', realmId)),
    });
  }

  nodes.push({
    id: nid(),
    kind: 'encounter',
    title: pick(['途中奇遇', '命运一掷', '因果显现']),
    text: encounterRevealText(pending.encounterPre),
    encounter: pending.encounterPre,
  });

  nodes.push({
    id: nid(),
    kind: 'narration',
    title: pick(['返程', '撤离', '封袋离去']),
    text: pick(pool(cfg, 'returnTexts', realmId)) || '你揣好收获，退出秘境。',
  });

  nodes.push({
    id: nid(),
    kind: 'summary',
    title: '探索结案',
    text: fmt(pick(pool(cfg, 'summaryTexts', realmId)) || '本次探索落幕。', {
      realm: realm.name,
      stones: pending.spiritStone,
      lootCount: pending.lootSpecs.length,
    }),
  });

  return nodes;
}

export { pick, rollD20, tierFromRoll, TIER_LABEL };
