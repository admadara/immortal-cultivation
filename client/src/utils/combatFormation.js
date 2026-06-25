export const FORMATION_COLS = 5
export const ENEMY_FORMATION_ROWS = 2
export const PARTY_FORMATION_ROWS = 2

function fallbackPartySlot(units, unit) {
  const players = units.filter((u) => u.type === 'player')
  const pets = units.filter((u) => u.type === 'pet')
  const hasPet = pets.length > 0
  if (unit.type === 'player') {
    const i = players.indexOf(unit)
    const start = Math.max(0, Math.floor((FORMATION_COLS - players.length) / 2))
    return {
      row: hasPet ? 1 : 0,
      col: Math.min(FORMATION_COLS - 1, start + i),
    }
  }
  if (unit.type === 'pet') {
    const owner = players.find(
      (p) => p.ownerId === unit.ownerId || p.unitId === `p_${unit.ownerId}`
    )
    const i = pets.indexOf(unit)
    const col =
      owner?.formationCol ??
      (hasPet ? Math.min(FORMATION_COLS - 1, Math.floor(FORMATION_COLS / 2)) : Math.min(4, i))
    return { row: 0, col }
  }
  return { row: 0, col: 0 }
}

function fallbackEnemySlot(index, list) {
  const n = list.length
  if (n <= FORMATION_COLS) {
    const startCol = Math.max(0, Math.floor((FORMATION_COLS - n) / 2))
    return { row: 0, col: startCol + index }
  }
  const row0Count = Math.ceil(n / 2)
  const row1Count = n - row0Count
  const start0 = Math.max(0, Math.floor((FORMATION_COLS - row0Count) / 2))
  const start1 = Math.max(0, Math.floor((FORMATION_COLS - row1Count) / 2))
  if (index < row0Count) {
    return { row: 0, col: start0 + index }
  }
  return { row: 1, col: start1 + (index - row0Count) }
}

/**
 * @param {object[]} units
 * @param {number} rows
 * @param {'enemy'|'party'} side
 */
export function buildFormationGrid(units, rows, side) {
  const grid = Array.from({ length: rows }, () => Array(FORMATION_COLS).fill(null))
  const list = [...units]
  list.forEach((u, index) => {
    let row = u.formationRow
    let col = u.formationCol
    if (row == null || col == null) {
      const fb =
        side === 'party' ? fallbackPartySlot(list, u) : fallbackEnemySlot(index, list)
      row = fb.row
      col = fb.col
    }
    row = Math.max(0, Math.min(rows - 1, row))
    col = Math.max(0, Math.min(FORMATION_COLS - 1, col))
    let placed = false
    for (let r = row; r < rows && !placed; r++) {
      for (let c = r === row ? col : 0; c < FORMATION_COLS; c++) {
        if (!grid[r][c]) {
          grid[r][c] = u
          placed = true
          break
        }
      }
    }
    if (!placed) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < FORMATION_COLS; c++) {
          if (!grid[r][c]) {
            grid[r][c] = u
            return
          }
        }
      }
    }
  })
  return grid
}

/**
 * 己方展示行：每行仅含单位（按列排序），供 flex 居中排列
 * @param {Array<Array<object|null>>} grid
 * @param {object[]} party
 * @returns {object[][]}
 */
export function buildPartyDisplayRows(grid, party) {
  const hasPet = party.some((u) => u.type === 'pet')
  const rows = []
  for (const line of grid) {
    const units = line.filter(Boolean)
    if (!units.length) continue
    units.sort((a, b) => (a.formationCol ?? 0) - (b.formationCol ?? 0))
    rows.push(units)
  }
  if (!hasPet && rows.length > 1) {
    const merged = rows.flat().sort((a, b) => (a.formationCol ?? 0) - (b.formationCol ?? 0))
    return merged.length ? [merged] : []
  }
  return rows
}

/** 根据 formationCol 计算战场上的横向百分比（5 列网格居中） */
export function formationColToPercent(col) {
  const c = Math.max(0, Math.min(FORMATION_COLS - 1, col ?? 2))
  return ((c + 0.5) / FORMATION_COLS) * 100
}
