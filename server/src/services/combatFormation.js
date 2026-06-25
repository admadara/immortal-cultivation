/** @typedef {{ formationRow?: number, formationCol?: number, linkedOwnerUnitId?: string }} FormationUnit */

export const FORMATION_COLS = 5;
export const ENEMY_FORMATION_ROWS = 2;
export const PARTY_FORMATION_ROWS = 2;

/** 敌方：每排从中间向两侧排列（与己方一致） */
export function assignEnemyFormation(enemies) {
  const n = enemies.length;
  if (!n) return enemies;
  if (n <= FORMATION_COLS) {
    const startCol = Math.max(0, Math.floor((FORMATION_COLS - n) / 2));
    enemies.forEach((e, i) => {
      e.formationRow = 0;
      e.formationCol = startCol + i;
    });
    return enemies;
  }
  const row0Count = Math.ceil(n / 2);
  const row1Count = n - row0Count;
  const start0 = Math.max(0, Math.floor((FORMATION_COLS - row0Count) / 2));
  const start1 = Math.max(0, Math.floor((FORMATION_COLS - row1Count) / 2));
  enemies.forEach((e, i) => {
    if (i < row0Count) {
      e.formationRow = 0;
      e.formationCol = start0 + i;
    } else {
      e.formationRow = 1;
      e.formationCol = start1 + (i - row0Count);
    }
  });
  return enemies;
}

/**
 * 己方：后排玩家(row=1)，前排妖兽(row=0) 与所属玩家同列
 * @param {FormationUnit[]} party
 */
export function assignPartyFormation(party) {
  const players = party.filter((u) => u.type === 'player');
  const pets = party.filter((u) => u.type === 'pet');
  const hasPet = pets.length > 0;
  const startCol = Math.max(0, Math.floor((FORMATION_COLS - players.length) / 2));

  /** 无妖兽时玩家占前排，避免战场下方空一排且被裁切 */
  players.forEach((p, i) => {
    p.formationRow = hasPet ? 1 : 0;
    p.formationCol = Math.min(FORMATION_COLS - 1, startCol + i);
  });

  const playerByOwner = new Map();
  for (const p of players) {
    if (p.ownerId != null) playerByOwner.set(p.ownerId, p);
    if (p.unitId?.startsWith('p_')) {
      const id = Number(p.unitId.slice(2));
      if (!Number.isNaN(id)) playerByOwner.set(id, p);
    }
  }

  let extraCol = 0;
  for (const u of party) {
    if (u.type === 'player') continue;
    if (u.type === 'pet') {
      const owner =
        playerByOwner.get(u.ownerId) ??
        players.find((p) => p.unitId === `p_${u.ownerId}`);
      const col = owner?.formationCol ?? Math.min(FORMATION_COLS - 1, extraCol++);
      u.formationRow = 0;
      u.formationCol = col;
      if (owner) u.linkedOwnerUnitId = owner.unitId;
      continue;
    }
    u.formationRow = 0;
    u.formationCol = Math.min(FORMATION_COLS - 1, extraCol++);
  }
  return party;
}
