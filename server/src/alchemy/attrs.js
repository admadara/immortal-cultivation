import { ATTRS, ATTR_PRIORITY } from '../config.js';

export function zeroAttrs() {
  return Object.fromEntries(ATTRS.map((a) => [a, 0]));
}

export function cloneAttrs(o) {
  return Object.fromEntries(ATTRS.map((a) => [a, o[a] ?? 0]));
}

export function sumAttrs(o) {
  return ATTRS.reduce((s, a) => s + (o[a] || 0), 0);
}

export function highestAttrKey(herb) {
  let best = ATTR_PRIORITY[0];
  let v = herb[best] ?? 0;
  for (const a of ATTR_PRIORITY) {
    if ((herb[a] ?? 0) > v) {
      v = herb[a];
      best = a;
    }
  }
  return best;
}

export function wuxingSum(liquid) {
  return liquid['金'] + liquid['木'] + liquid['水'] + liquid['火'] + liquid['土'];
}
