import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function loadJson(name) {
  return JSON.parse(readFileSync(join(root, 'config', name), 'utf8'));
}

let cache;
export function getConfig() {
  if (!cache) {
    cache = {
      alchemy: loadJson('alchemy.json'),
      pills: loadJson('pills.json'),
      itemTemplates: loadJson('item-templates.json'),
      stamina: loadJson('stamina.json'),
      economy: loadJson('economy.json'),
      treasureCatalog: loadJson('treasure-pavilion-catalog.json'),
      cultivation: loadJson('cultivation.json'),
      realms: loadJson('realms.json'),
      secretRealm: loadJson('secret-realm.json'),
      demonTower: loadJson('demon-tower.json'),
      marketStall: loadJson('market-stall.json'),
      economy: loadJson('economy.json'),
      battleStats: loadJson('battle-stats.json'),
      statProgression: loadJson('stat-progression.json'),
      combat: loadJson('combat.json'),
      spells: loadJson('spells.json'),
      pets: loadJson('pets.json'),
      sect: loadJson('sect.json'),
      equipment: loadJson('equipment.json'),
      spiritField: loadJson('spirit-field.json'),
    };
  }
  return cache;
}

export const ATTRS = ['金', '木', '水', '火', '土', '阴', '阳'];
export const WUXING_ORDER = ['金', '木', '土', '水', '火'];
export const WUXING_PAIRS = [
  ['金', '木'],
  ['木', '土'],
  ['土', '水'],
  ['水', '火'],
  ['火', '金'],
];
export const ATTR_PRIORITY = ATTRS;
