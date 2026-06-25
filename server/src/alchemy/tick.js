import { getConfig } from '../config.js';
import { WUXING_PAIRS } from '../config.js';
import { cloneAttrs, zeroAttrs, highestAttrKey } from './attrs.js';
import { calcHeat, calcCool, calcTMax, isExploded } from './temperature.js';

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function wuxingStep(liquid) {
  const { delta } = getConfig().alchemy.wuxingReaction;
  for (const [ke, bei] of WUXING_PAIRS) {
    if (liquid[ke] >= 1 && liquid[bei] >= 1) {
      const d = clamp(Math.floor(Math.sqrt(liquid[ke] * liquid[bei]) / 5), delta.min, delta.max);
      liquid[bei] = Math.max(0, liquid[bei] - d);
    }
  }
}

function yinyangStep(liquid) {
  const { delta } = getConfig().alchemy.yinyangReaction;
  if (liquid['阴'] >= 1 && liquid['阳'] >= 1) {
    const d = clamp(Math.floor((liquid['阴'] + liquid['阳']) / 20), delta.min, delta.max);
    liquid['阴'] = Math.max(0, liquid['阴'] - d);
    liquid['阳'] = Math.max(0, liquid['阳'] - d);
  }
}

function naturalExtract(cauldron, lost) {
  for (const herb of cauldron) {
    for (const a of Object.keys(herb.attrs)) {
      if (herb.attrs[a] >= 1) {
        herb.attrs[a]--;
        lost[a] = (lost[a] || 0) + 1;
      }
    }
  }
}

function fireDigest(cauldron, pillFire, lost) {
  const cfg = getConfig().alchemy.pillFire.digest;
  const mult = pillFire.attributeless
    ? 1
    : (cfg.highTierFireBonus?.digestMultiplier?.[pillFire.rarity] ?? 1);

  for (const herb of cauldron) {
    const h = highestAttrKey(herb.attrs);
    if (herb.attrs[h] >= 1) {
      herb.attrs[h]--;
      lost[h] = (lost[h] || 0) + 1;
    }

    if (!pillFire.attributeless) {
      for (const a of Object.keys(pillFire.attrs)) {
        const fv = pillFire.attrs[a] ?? 0;
        if (fv >= 1 && herb.attrs[a] >= 1) {
          const extra = clamp(Math.floor(fv / 10), 1, 5);
          const amount = Math.max(1, Math.floor(extra * mult));
          herb.attrs[a] = Math.max(0, herb.attrs[a] - amount);
          lost[a] = (lost[a] || 0) + amount;
        }
      }
    }
  }
}

function transferToLiquid(liquid, lost) {
  for (const [a, v] of Object.entries(lost)) {
    liquid[a] = (liquid[a] || 0) + v;
  }
}

function removeDepleted(cauldron) {
  return cauldron.filter((h) => Object.values(h.attrs).some((v) => v > 0));
}

/**
 * 执行一次炼丹 tick（1 秒）
 * @param {import('./session.js').AlchemySession} session
 * @returns {{ status: string, events: object[] }}
 */
export function runAlchemyTick(session) {
  const events = [];
  const alchemyCfg = getConfig().alchemy;

  if (session.status !== 'active') {
    return { status: session.status, events };
  }

  // 1. 上秒入队的药材本 tick 入鼎
  if (session.pendingHerb) {
    session.cauldron.push(session.pendingHerb);
    session.pendingHerb = null;
    events.push({ type: 'herb_entered' });
  }

  const lost = zeroAttrs();

  // 2. 自然融出 + 丹火融蚀
  naturalExtract(session.cauldron, lost);
  fireDigest(session.cauldron, session.pillFire, lost);

  // 3. 入液
  transferToLiquid(session.liquid, lost);
  if (Object.values(lost).some((v) => v > 0)) {
    events.push({ type: 'liquid_gain', lost: { ...lost } });
  }

  // 4. 五行 / 阴阳
  wuxingStep(session.liquid);
  yinyangStep(session.liquid);

  // 5. 移除耗尽药材
  const before = session.cauldron.length;
  session.cauldron = removeDepleted(session.cauldron);
  if (session.cauldron.length < before) {
    events.push({ type: 'herb_depleted' });
  }

  // 6. 温度
  const TMax = calcTMax(session.cauldronEquip);
  const heat = calcHeat(session.pillFire);
  const cool = calcCool(session.pillFire);
  session.temperature += heat - cool;
  events.push({ type: 'temperature', T: session.temperature, TMax, heat, cool });

  // 7. 火种
  session.pillFire.fuelRemaining -= alchemyCfg.pillFire.fuel.consumePerTick;
  if (session.pillFire.fuelRemaining <= 0) {
    session.status = 'exploded';
    session.explodeReason = 'fuel_empty';
    events.push({ type: 'explode', reason: 'fuel_empty' });
    return { status: session.status, events };
  }

  // 8. 炸炉判定
  if (isExploded(session.temperature, TMax)) {
    session.status = 'exploded';
    session.explodeReason = 'overheat';
    events.push({ type: 'explode', reason: 'overheat', T: session.temperature, TMax });
    return { status: session.status, events };
  }

  session.tick += 1;
  events.push({
    type: 'tick_end',
    tick: session.tick,
    liquid: cloneAttrs(session.liquid),
    cauldronCount: session.cauldron.length,
  });

  return { status: session.status, events };
}
