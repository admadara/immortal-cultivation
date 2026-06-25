import { getConfig } from '../config.js';
import { cloneAttrs } from './attrs.js';

/**
 * 炸炉：部分返还鼎内药材
 */
export function applyExplosionReturns(session) {
  const cfg = getConfig().alchemy.explosion.herbReturn;
  const rate = cfg.rate ?? 0.5;
  const returned = [];

  for (const herb of session.cauldron) {
    const attrs = cloneAttrs(herb.attrs);
    const totalBefore = Object.values(attrs).reduce((s, v) => s + v, 0);
    if (totalBefore <= 0) continue;

    for (const k of Object.keys(attrs)) {
      attrs[k] = Math.floor(attrs[k] * rate);
    }
    if (Object.values(attrs).some((v) => v > 0)) {
      returned.push({
        templateId: herb.templateId,
        instanceId: herb.instanceId,
        attrs,
      });
    }
  }

  session.cauldron = [];
  session.pendingHerb = null;
  session.liquid = Object.fromEntries(Object.keys(session.liquid).map((k) => [k, 0]));

  return { returned, liquidDiscarded: cfg.liquidDiscard !== false };
}
