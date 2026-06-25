/**
 * 补根丹模拟 — 每秒 1 味药
 * node scripts/simulate-bugen.mjs
 */
import { writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const attrs = ['金', '木', '水', '火', '土', '阴', '阳'];
const PAIRS = [
  ['金', '木'],
  ['木', '土'],
  ['土', '水'],
  ['水', '火'],
  ['火', '金'],
];
const PRIORITY = attrs;
const HERBS = {
  tu: { name: '厚土参', 金: 3, 木: 2, 水: 2, 火: 2, 土: 12, 阴: 1, 阳: 1 },
  jin: { name: '金针草', 金: 12, 木: 2, 水: 2, 火: 2, 土: 3, 阴: 0, 阳: 1 },
  shui: { name: '寒水芝', 金: 2, 木: 2, 水: 12, 火: 1, 土: 3, 阴: 2, 阳: 0 },
};
const TARGET = { 金: 15, 木: 0, 水: 0, 火: 0, 土: 25, 阴: 0, 阳: 0 };

function clone(o) {
  return Object.fromEntries(attrs.map((a) => [a, o[a]]));
}
function zero() {
  return Object.fromEntries(attrs.map((a) => [a, 0]));
}
function highestAttr(herb) {
  let best = PRIORITY[0],
    v = herb[best];
  for (const a of PRIORITY) {
    if (herb[a] > v) {
      v = herb[a];
      best = a;
    }
  }
  return best;
}
function wuxingStep(L) {
  for (const [ke, bei] of PAIRS) {
    if (L[ke] >= 1 && L[bei] >= 1) {
      const d = Math.min(3, Math.max(1, Math.floor(Math.sqrt(L[ke] * L[bei]) / 5)));
      L[bei] = Math.max(0, L[bei] - d);
    }
  }
}
function yinyangStep(L) {
  if (L['阴'] >= 1 && L['阳'] >= 1) {
    const d = Math.min(3, Math.max(1, Math.floor((L['阴'] + L['阳']) / 20)));
    L['阴'] -= d;
    L['阳'] -= d;
  }
}
function fireDigest(herb, lost) {
  const h = highestAttr(herb);
  if (herb[h] >= 1) {
    herb[h]--;
    lost[h]++;
  }
}
function tick(state, add) {
  if (add) state.cauldron.push(clone(add));
  const lost = zero();
  for (const herb of state.cauldron) {
    for (const a of attrs) {
      if (herb[a] >= 1) {
        herb[a]--;
        lost[a]++;
      }
    }
    fireDigest(herb, lost);
  }
  for (const a of attrs) state.liquid[a] += lost[a];
  wuxingStep(state.liquid);
  yinyangStep(state.liquid);
  state.cauldron = state.cauldron.filter((h) => attrs.some((a) => h[a] > 0));
  state.tick++;
}
function dist(L) {
  return attrs.reduce((s, a) => s + Math.abs(L[a] - TARGET[a]), 0);
}
function matches(L) {
  return dist(L) === 0;
}

function runGreedy(maxTick = 80) {
  const state = { cauldron: [], liquid: zero(), tick: 0 };
  const timeline = [];
  let best = { d: 999, tick: 0, liquid: null };
  for (let t = 1; t <= maxTick; t++) {
    const L = state.liquid;
    let add = null;
    if (L['火'] > 0) add = HERBS.shui;
    else if (L['土'] < 25) add = HERBS.tu;
    else if (L['金'] < 15) add = HERBS.jin;
    tick(state, add);
    if (add) timeline.push({ t: state.tick, herb: add.name });
    const d = dist(state.liquid);
    if (d < best.d) best = { d, tick: state.tick, liquid: clone(state.liquid) };
    if (matches(state.liquid)) return { ok: true, tick: state.tick, liquid: state.liquid, timeline };
  }
  return { ok: false, best, final: state.liquid, timeline };
}

const r = runGreedy();
console.log(r.ok ? `精确命中 t=${r.tick}` : `未命中，最近距离=${r.best.d} @t${r.best.tick}`);
console.log(r.ok ? r.liquid : r.best.liquid);
