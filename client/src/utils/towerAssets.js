import { publicAssetUrl } from './publicAsset.js'

const TOWER_BASE = publicAssetUrl('/assets/ui/tower')

export const TOWER_TILES = {
  wall: `${TOWER_BASE}/tower-tile-wall.png`,
  chest: `${TOWER_BASE}/tower-tile-chest.png`,
  floor: `${TOWER_BASE}/tower-tile-floor.png`,
  doorClosed: `${TOWER_BASE}/tower-tile-door-closed.png`,
  doorOpen: `${TOWER_BASE}/tower-tile-door-open.png`,
  switch: `${TOWER_BASE}/tower-tile-switch.png`,
  npc: `${TOWER_BASE}/tower-tile-npc.svg`,
  stele: `${TOWER_BASE}/tower-tile-stele.svg`,
  heal: `${TOWER_BASE}/tower-tile-heal.svg`,
  combat: `${TOWER_BASE}/tower-tile-combat.svg`,
  boss: `${TOWER_BASE}/tower-tile-boss.svg`,
  stairs: `${TOWER_BASE}/tower-tile-stairs.svg`,
}

export function resolveTowerEntryImage(file) {
  if (!file) return `${TOWER_BASE}/demon-tower-entry.svg`
  return `${TOWER_BASE}/${file}`
}

export function resolveTowerBackground(file) {
  if (!file) return `${TOWER_BASE}/demon-tower-hall.svg`
  return `${TOWER_BASE}/${file}`
}

export function resolveTowerFloorBackground(file) {
  if (!file) return null
  return `${TOWER_BASE}/${file}`
}

export function resolveTowerNpcPortrait(file) {
  if (!file) return `${TOWER_BASE}/tower-npc-guardian.svg`
  return `${TOWER_BASE}/${file}`
}

export function tileStyleForCell(cell) {
  if (!cell.revealed) return {}
  if (cell.type === 'wall') {
    return { backgroundImage: `url(${TOWER_TILES.wall})` }
  }
  if (cell.type === 'chest' && !cell.cleared) {
    return { backgroundImage: `url(${TOWER_TILES.chest})` }
  }
  if (cell.type === 'door') {
    const img = cell.doorOpen ? TOWER_TILES.doorOpen : TOWER_TILES.doorClosed
    return { backgroundImage: `url(${img})` }
  }
  if (cell.type === 'switch' && !cell.cleared) {
    return { backgroundImage: `url(${TOWER_TILES.switch})` }
  }
  if (cell.type === 'npc') {
    return { backgroundImage: `url(${TOWER_TILES.npc})` }
  }
  if (cell.type === 'stele') {
    return { backgroundImage: `url(${TOWER_TILES.stele})` }
  }
  if (cell.type === 'heal' && !cell.cleared) {
    return { backgroundImage: `url(${TOWER_TILES.heal})` }
  }
  if (cell.type === 'boss' && !cell.cleared) {
    return { backgroundImage: `url(${TOWER_TILES.boss})` }
  }
  if (cell.type === 'combat' && !cell.cleared) {
    return { backgroundImage: `url(${TOWER_TILES.combat})` }
  }
  if (cell.type === 'stairs') {
    return { backgroundImage: `url(${TOWER_TILES.stairs})` }
  }
  if (['empty', 'start', 'puzzle'].includes(cell.type)) {
    return { backgroundImage: `url(${TOWER_TILES.floor})` }
  }
  return { backgroundImage: `url(${TOWER_TILES.floor})` }
}
