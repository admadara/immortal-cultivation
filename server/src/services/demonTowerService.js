import { getDb, nowIso } from '../db/index.js';
import { getConfig } from '../config.js';
import { getUserById, addSpiritStones, publicUser } from './userService.js';
import { deductStamina } from './staminaService.js';
import { ensureCultivation, meetsMinRealm, addExp } from './cultivationService.js';
import { startCombat } from './combatService.js';
import {
  exportPuzzleDef,
  validateSlideSolution,
  validatePushSolution,
} from './demonTowerPuzzle.js';
import {
  exportDialogInteract,
  completeDialogTalk,
} from './demonTowerDialog.js';
import { restoreVitals } from './combatVitalsService.js';

export function towerConfig() {
  return getConfig().demonTower;
}

function cellKey(x, y) {
  return `${x},${y}`;
}

function parseKey(key) {
  const [x, y] = key.split(',').map(Number);
  return { x, y };
}

function getFloorDef(floorNum) {
  const cfg = towerConfig();
  const floor = cfg.floors?.find((f) => f.floor === floorNum);
  if (!floor) throw new Error('FLOOR_NOT_FOUND');
  return floor;
}

function buildCellMap(floorDef) {
  const map = new Map();
  for (const c of floorDef.cells ?? []) {
    map.set(cellKey(c.x, c.y), c);
  }
  return map;
}

function getCellAt(floorDef, x, y) {
  const map = buildCellMap(floorDef);
  return map.get(cellKey(x, y)) ?? { x, y, type: 'wall' };
}

function findStartCell(floorDef) {
  const start = (floorDef.cells ?? []).find((c) => c.type === 'start');
  if (!start) throw new Error('FLOOR_NO_START');
  return start;
}

function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function revealAround(revealed, floorDef, x, y, radius) {
  const w = floorDef.grid?.width ?? 7;
  const h = floorDef.grid?.height ?? 7;
  const set = new Set(revealed);
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > radius) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      set.add(cellKey(nx, ny));
    }
  }
  return [...set];
}

function runFromRow(row) {
  if (!row) return null;
  let progress = {};
  try {
    progress = JSON.parse(row.progress_json || '{}');
  } catch {
    progress = {};
  }
  return {
    id: row.id,
    state: row.state,
    floor: row.current_floor,
    x: progress.x,
    y: progress.y,
    revealed: progress.revealed ?? [],
    cleared: new Set(progress.cleared ?? []),
    openDoors: new Set(progress.openDoors ?? []),
    solvedPuzzles: new Set(progress.solvedPuzzles ?? []),
    talkedNpcs: new Set(progress.talkedNpcs ?? []),
    stelesRead: new Set(progress.stelesRead ?? []),
    checkpointFloor: progress.checkpointFloor ?? null,
    fallbackFloor: progress.fallbackFloor ?? progress.checkpointFloor ?? 1,
    floorRetriesUsed: progress.floorRetriesUsed ?? 0,
    pendingCombat: progress.pendingCombat ?? null,
    startedAt: row.started_at,
  };
}

function floorRetriesMax(cfg) {
  const n = cfg.rules?.floorRetriesMax;
  return typeof n === 'number' && n > 0 ? n : 3;
}

function resetFloorProgress(run) {
  const floorDef = getFloorDef(run.floor);
  const start = findStartCell(floorDef);
  const cfg = towerConfig();
  for (const c of floorDef.cells ?? []) {
    const k = cellKey(c.x, c.y);
    run.cleared.delete(k);
    if (c.doorId) run.openDoors.delete(c.doorId);
    if (c.puzzleId) run.solvedPuzzles.delete(c.puzzleId);
  }
  run.x = start.x;
  run.y = start.y;
  run.pendingCombat = null;
  run.revealed = revealAround(
    [],
    floorDef,
    start.x,
    start.y,
    cfg.rules?.fogRevealRadius ?? 1
  );
}

/** 本层重来次数用尽后，退至 fallbackFloor 起点 */
function resetToFallbackFloor(run) {
  const target = run.fallbackFloor ?? 1;
  if (target >= run.floor) return false;
  const cfg = towerConfig();
  run.floor = target;
  run.floorRetriesUsed = 0;
  run.cleared = new Set();
  run.openDoors = new Set();
  run.solvedPuzzles = new Set();
  run.pendingCombat = null;
  const floorDef = getFloorDef(target);
  const start = findStartCell(floorDef);
  run.x = start.x;
  run.y = start.y;
  run.revealed = revealAround(
    [],
    floorDef,
    start.x,
    start.y,
    cfg.rules?.fogRevealRadius ?? 1
  );
  return true;
}

function applyTowerDefeat(run, cfg) {
  const policy = cfg.rules?.defeatPolicy ?? 'retry_floor';
  if (policy === 'end_run') return { endRun: true };

  const max = floorRetriesMax(cfg);
  run.floorRetriesUsed = (run.floorRetriesUsed ?? 0) + 1;

  if (run.floorRetriesUsed < max) {
    resetFloorProgress(run);
    return {
      floorRetried: true,
      retriesRemaining: max - run.floorRetriesUsed,
    };
  }

  if (resetToFallbackFloor(run)) {
    return {
      checkpointFallback: true,
      fallbackFloor: run.floor,
      retriesRemaining: max,
    };
  }

  return { endRun: true };
}

function saveRun(runId, patch) {
  const ts = nowIso();
  getDb()
    .prepare(
      `UPDATE demon_tower_runs SET state = ?, current_floor = ?, progress_json = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(patch.state, patch.floor, JSON.stringify(patch.progress), ts, runId);
}

function serializeCellForClient(cell, cleared, revealed, openDoors, solvedPuzzles) {
  const key = cellKey(cell.x, cell.y);
  const isWall = cell.type === 'wall';
  const isRevealed = revealed.includes(key);
  const doorOpen = cell.type === 'door' && openDoors.has(cell.doorId);
  const puzzleSolved = cell.type === 'puzzle' && solvedPuzzles.has(cell.puzzleId);
  return {
    x: cell.x,
    y: cell.y,
    type: isWall ? 'wall' : cell.type,
    revealed: isRevealed,
    cleared: cleared.has(key) || puzzleSolved,
    doorOpen,
    doorId: cell.doorId ?? null,
    label: cell.label ?? null,
    encounterId: cell.encounterId ?? null,
    enemyCount: cell.enemyCount ?? null,
    targetFloor: cell.targetFloor ?? null,
    puzzleId: cell.puzzleId ?? null,
    puzzleKind: cell.puzzleKind ?? null,
    puzzleSolved,
    npcId: cell.npcId ?? null,
    steleId: cell.steleId ?? null,
  };
}

function buildFloorView(run) {
  const floorDef = getFloorDef(run.floor);
  const w = floorDef.grid.width;
  const h = floorDef.grid.height;
  const cells = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const cell = getCellAt(floorDef, x, y);
      cells.push(
        serializeCellForClient(cell, run.cleared, run.revealed, run.openDoors, run.solvedPuzzles)
      );
    }
  }
  const cfg = towerConfig();
  return {
    floor: run.floor,
    name: floorDef.name,
    lore: floorDef.lore ?? '',
    objective: floorDef.objective ?? '',
    theme: floorDef.theme ?? 'stone',
    background: floorDef.background ?? null,
    floorCount: cfg.floors?.length ?? 0,
    checkpointFloor: run.checkpointFloor ?? null,
    fallbackFloor: run.fallbackFloor ?? 1,
    floorRetriesUsed: run.floorRetriesUsed ?? 0,
    floorRetriesMax: floorRetriesMax(cfg),
    retriesRemaining: Math.max(0, floorRetriesMax(cfg) - (run.floorRetriesUsed ?? 0)),
    grid: { width: w, height: h },
    cells,
    player: { x: run.x, y: run.y },
  };
}

function getTowerStats(userId) {
  const db = getDb();
  const clearCount =
    db
      .prepare(
        `SELECT COUNT(*) AS n FROM demon_tower_runs WHERE user_id = ? AND state = 'cleared'`
      )
      .get(userId)?.n ?? 0;
  const lastCleared = db
    .prepare(
      `SELECT current_floor, updated_at FROM demon_tower_runs
       WHERE user_id = ? AND state = 'cleared' ORDER BY id DESC LIMIT 1`
    )
    .get(userId);
  const bestRow = db
    .prepare(`SELECT MAX(current_floor) AS bestFloor FROM demon_tower_runs WHERE user_id = ?`)
    .get(userId);
  const lastFailed = db
    .prepare(
      `SELECT current_floor, updated_at FROM demon_tower_runs
       WHERE user_id = ? AND state = 'failed' ORDER BY id DESC LIMIT 1`
    )
    .get(userId);
  return {
    clearCount,
    bestFloor: bestRow?.bestFloor ?? 0,
    lastClearedAt: lastCleared?.updated_at ?? null,
    lastFailedFloor: lastFailed?.current_floor ?? null,
    lastFailedAt: lastFailed?.updated_at ?? null,
  };
}

export function getTowerOverview(userId) {
  const cfg = towerConfig();
  const row = getDb()
    .prepare(
      `SELECT * FROM demon_tower_runs WHERE user_id = ? AND state = 'active' ORDER BY id DESC LIMIT 1`
    )
    .get(userId);
  const run = runFromRow(row);
  return {
    tower: {
      id: cfg.id,
      name: cfg.name,
      desc: cfg.entry?.desc,
      floorCount: cfg.floors?.length ?? 0,
      entryImage: cfg.entry?.image,
      background: cfg.entry?.background,
      staminaCost: cfg.entry?.staminaCost ?? 0,
      minPlayerRealm: cfg.entry?.minPlayerRealm,
      rulesText: cfg.entry?.rulesText ?? [],
      defeatPolicy: cfg.rules?.defeatPolicy ?? 'retry_floor',
      floorRetriesMax: floorRetriesMax(cfg),
    },
    activeRun: run
      ? {
          id: run.id,
          floor: run.floor,
          state: run.state,
          pendingCombat: run.pendingCombat ?? null,
        }
      : null,
    floorView: run ? buildFloorView(run) : null,
    stats: getTowerStats(userId),
  };
}

export function startTowerRun(userId) {
  const cfg = towerConfig();
  const existing = getDb()
    .prepare(`SELECT id FROM demon_tower_runs WHERE user_id = ? AND state = 'active'`)
    .get(userId);
  if (existing) throw new Error('TOWER_RUN_ACTIVE');

  const user = getUserById(userId);
  const cult = ensureCultivation(user);
  if (!meetsMinRealm(cult.realmId, cfg.entry?.minPlayerRealm ?? '练气')) {
    throw new Error('REALM_LOCKED');
  }
  const cost = cfg.entry?.staminaCost ?? 0;
  if (cost > 0 && !deductStamina(userId, cost)) throw new Error('NOT_ENOUGH_STAMINA');

  const floorDef = getFloorDef(1);
  const start = findStartCell(floorDef);
  const radius = cfg.rules?.fogRevealRadius ?? 1;
  const revealed = revealAround([], floorDef, start.x, start.y, radius);

  const progress = {
    x: start.x,
    y: start.y,
    revealed,
    cleared: [],
    openDoors: [],
    solvedPuzzles: [],
    talkedNpcs: [],
    stelesRead: [],
    checkpointFloor: 1,
    fallbackFloor: 1,
    floorRetriesUsed: 0,
    pendingCombat: null,
  };
  const ts = nowIso();
  const r = getDb()
    .prepare(
      `INSERT INTO demon_tower_runs (user_id, tower_id, state, current_floor, progress_json, started_at, updated_at)
       VALUES (?, ?, 'active', 1, ?, ?, ?)`
    )
    .run(userId, cfg.id, JSON.stringify(progress), ts, ts);

  const run = runFromRow(
    getDb().prepare('SELECT * FROM demon_tower_runs WHERE id = ?').get(r.lastInsertRowid)
  );
  return { run: { id: run.id, floor: 1 }, floorView: buildFloorView(run) };
}

export function getTowerRun(userId, runId) {
  const row = getDb()
    .prepare('SELECT * FROM demon_tower_runs WHERE id = ? AND user_id = ?')
    .get(runId, userId);
  const run = runFromRow(row);
  if (!run) throw new Error('RUN_NOT_FOUND');
  if (run.state !== 'active') throw new Error('RUN_NOT_ACTIVE');
  return {
    run: { id: run.id, floor: run.floor, pendingCombat: run.pendingCombat ?? null },
    floorView: buildFloorView(run),
  };
}

function isDoorOpen(cell, openDoors) {
  return cell.type === 'door' && cell.doorId && openDoors.has(cell.doorId);
}

function isPassable(cell, cleared, openDoors, solvedPuzzles) {
  const key = cellKey(cell.x, cell.y);
  if (cell.type === 'wall') return false;
  if (cell.type === 'door') return isDoorOpen(cell, openDoors);
  if (cell.type === 'puzzle') return solvedPuzzles.has(cell.puzzleId);
  if (cell.type === 'combat' || cell.type === 'boss') {
    return cleared.has(key);
  }
  return ['empty', 'start', 'chest', 'stairs', 'heal', 'switch', 'npc', 'stele'].includes(
    cell.type
  );
}

function applySwitch(cell, run) {
  const key = cellKey(cell.x, cell.y);
  if (cell.type !== 'switch' || run.cleared.has(key)) return [];
  for (const id of cell.opensDoorIds ?? []) {
    run.openDoors.add(id);
  }
  run.cleared.add(key);
  return cell.opensDoorIds ?? [];
}

function findPuzzleCellOnFloor(floorDef, puzzleId) {
  return (floorDef.cells ?? []).find((c) => c.type === 'puzzle' && c.puzzleId === puzzleId);
}

function grantChestRewards(userId, rewards) {
  if (!rewards) return [];
  const granted = [];
  if (rewards.spiritStone) {
    const [a, b] = rewards.spiritStone;
    const amount = a + Math.floor(Math.random() * (b - a + 1));
    addSpiritStones(userId, amount);
    granted.push({ kind: 'spirit_stones', amount });
  }
  return granted;
}

function applyCellEffect(userId, run, cell) {
  const key = cellKey(cell.x, cell.y);
  const cfg = towerConfig();
  const granted = [];

  if (cell.type === 'chest' && !run.cleared.has(key)) {
    granted.push(...grantChestRewards(userId, cell.rewards));
    run.cleared.add(key);
  }

  if (cell.type === 'heal' && !run.cleared.has(key)) {
    restoreVitals(userId, { hpPct: 0.28, mpPct: 0.22 });
    run.cleared.add(key);
    granted.push({ kind: 'heal' });
  }

  if (cell.type === 'stairs') {
    const next = cell.targetFloor ?? run.floor + 1;
    const maxFloor = cfg.floors?.length ?? 5;
    if (next > maxFloor) {
      return { type: 'clear_tower', granted };
    }
    run.fallbackFloor = run.floor;
    run.checkpointFloor = next;
    const floorDef = getFloorDef(next);
    const start = findStartCell(floorDef);
    run.floor = next;
    run.floorRetriesUsed = 0;
    run.x = start.x;
    run.y = start.y;
    run.cleared = new Set();
    run.openDoors = new Set();
    run.solvedPuzzles = new Set();
    const radius = cfg.rules?.fogRevealRadius ?? 1;
    run.revealed = revealAround([], floorDef, start.x, start.y, radius);
    return { type: 'floor_up', floor: next, granted };
  }

  if (cell.type === 'boss') {
    const maxFloor = cfg.floors?.length ?? 5;
    if (run.floor >= maxFloor) {
      return { type: 'clear_tower', granted };
    }
  }

  return { type: 'none', granted };
}

export function stepTowerCell(userId, runId, targetX, targetY) {
  const row = getDb()
    .prepare('SELECT * FROM demon_tower_runs WHERE id = ? AND user_id = ?')
    .get(runId, userId);
  const run = runFromRow(row);
  if (!run) throw new Error('RUN_NOT_FOUND');
  if (run.state !== 'active') throw new Error('RUN_NOT_ACTIVE');
  if (run.pendingCombat) throw new Error('COMBAT_IN_PROGRESS');

  const floorDef = getFloorDef(run.floor);
  const target = getCellAt(floorDef, targetX, targetY);
  const from = { x: run.x, y: run.y };

  if (manhattan(from, { x: targetX, y: targetY }) !== 1) {
    throw new Error('NOT_ADJACENT');
  }

  if (target.type === 'wall') throw new Error('BLOCKED');

  const tKey = cellKey(targetX, targetY);
  const cfg = towerConfig();
  const radius = cfg.rules?.fogRevealRadius ?? 1;

  if (target.type === 'door' && !isDoorOpen(target, run.openDoors)) {
    throw new Error('DOOR_LOCKED');
  }

  if (target.type === 'puzzle' && !run.solvedPuzzles.has(target.puzzleId)) {
    return {
      puzzleInteract: true,
      puzzle: exportPuzzleDef(target),
      floorView: buildFloorView(run),
    };
  }

  if (target.type === 'npc' || target.type === 'stele') {
    const openedDoors = applySwitch(target, run);
    run.x = targetX;
    run.y = targetY;
    run.revealed = revealAround(run.revealed, floorDef, run.x, run.y, radius);
    const effect = applyCellEffect(userId, run, target);
    const dialog = exportDialogInteract(target, cfg, run.talkedNpcs, run.stelesRead);
    saveRun(runId, {
      state: 'active',
      floor: run.floor,
      progress: progressPayload(run),
    });
    const fresh = runFromRow(
      getDb().prepare('SELECT * FROM demon_tower_runs WHERE id = ?').get(runId)
    );
    return {
      dialogInteract: true,
      dialog,
      openedDoors,
      effect,
      granted: effect.granted,
      floorView: buildFloorView(fresh),
    };
  }

  if ((target.type === 'combat' || target.type === 'boss') && !run.cleared.has(tKey)) {
    const session = startCombat(
      userId,
      {
        source: 'demon_tower',
        sourceRef: { runId, x: targetX, y: targetY, cellKey: tKey },
        encounterId: target.encounterId,
        enemyCount: target.enemyCount ?? 1,
      },
      { trustedSource: true }
    );
    run.pendingCombat = {
      sessionId: session.id,
      x: targetX,
      y: targetY,
      cellKey: tKey,
      encounterId: target.encounterId,
    };
    saveRun(runId, {
      state: 'active',
      floor: run.floor,
      progress: progressPayload(run),
    });
    return {
      combatStarted: true,
      session,
      floorView: buildFloorView(
        runFromRow(getDb().prepare('SELECT * FROM demon_tower_runs WHERE id = ?').get(runId))
      ),
    };
  }

  if (!isPassable(target, run.cleared, run.openDoors, run.solvedPuzzles)) {
    throw new Error('BLOCKED');
  }

  const openedDoors = applySwitch(target, run);

  run.x = targetX;
  run.y = targetY;
  run.revealed = revealAround(run.revealed, floorDef, run.x, run.y, radius);

  const effect = applyCellEffect(userId, run, target);
  let towerCleared = false;
  let clearRewards = null;

  if (effect.type === 'clear_tower') {
    const c = towerConfig();
    clearRewards = { spiritStone: 0, exp: 0 };
    if (c.clearReward?.spiritStone) {
      addSpiritStones(userId, c.clearReward.spiritStone);
      clearRewards.spiritStone = c.clearReward.spiritStone;
    }
    if (c.clearReward?.exp) {
      const expR = addExp(userId, c.clearReward.exp);
      clearRewards.exp = c.clearReward.exp;
      clearRewards.levelUps = expR.levelUps;
    }
    saveRun(runId, {
      state: 'cleared',
      floor: run.floor,
      progress: { ...progressPayload(run), clearedAt: nowIso() },
    });
    towerCleared = true;
  } else {
    saveRun(runId, {
      state: 'active',
      floor: run.floor,
      progress: progressPayload(run),
    });
  }

  const fresh = runFromRow(getDb().prepare('SELECT * FROM demon_tower_runs WHERE id = ?').get(runId));
  return {
    combatStarted: false,
    effect,
    granted: effect.granted,
    openedDoors,
    towerCleared,
    clearRewards,
    floorView: fresh.state === 'active' ? buildFloorView(fresh) : null,
  };
}

function progressPayload(run) {
  return {
    x: run.x,
    y: run.y,
    revealed: run.revealed,
    cleared: [...run.cleared],
    openDoors: [...run.openDoors],
    solvedPuzzles: [...run.solvedPuzzles],
    talkedNpcs: [...run.talkedNpcs],
    stelesRead: [...run.stelesRead],
    checkpointFloor: run.checkpointFloor ?? null,
    fallbackFloor: run.fallbackFloor ?? 1,
    floorRetriesUsed: run.floorRetriesUsed ?? 0,
    pendingCombat: run.pendingCombat,
  };
}

export function solveTowerPuzzle(userId, runId, puzzleId, solution) {
  const row = getDb()
    .prepare('SELECT * FROM demon_tower_runs WHERE id = ? AND user_id = ?')
    .get(runId, userId);
  const run = runFromRow(row);
  if (!run) throw new Error('RUN_NOT_FOUND');
  if (run.state !== 'active') throw new Error('RUN_NOT_ACTIVE');
  if (run.solvedPuzzles.has(puzzleId)) throw new Error('PUZZLE_ALREADY_SOLVED');

  const floorDef = getFloorDef(run.floor);
  const cell = findPuzzleCellOnFloor(floorDef, puzzleId);
  if (!cell) throw new Error('PUZZLE_NOT_FOUND');

  let ok = false;
  if (cell.puzzleKind === 'push') {
    ok = validatePushSolution(cell, solution?.boxes);
  } else {
    ok = validateSlideSolution(cell, solution?.tiles);
  }
  if (!ok) throw new Error('PUZZLE_SOLUTION_INVALID');

  run.solvedPuzzles.add(puzzleId);
  const opened = [];
  for (const id of cell.opensDoorIds ?? []) {
    run.openDoors.add(id);
    opened.push(id);
  }
  const pKey = cellKey(cell.x, cell.y);
  run.cleared.add(pKey);

  saveRun(runId, {
    state: 'active',
    floor: run.floor,
    progress: progressPayload(run),
  });

  const fresh = runFromRow(getDb().prepare('SELECT * FROM demon_tower_runs WHERE id = ?').get(runId));
  return {
    solved: true,
    openedDoors: opened,
    floorView: buildFloorView(fresh),
  };
}

export function completeTowerCombat(userId, runId, combatSessionId) {
  const row = getDb()
    .prepare('SELECT * FROM demon_tower_runs WHERE id = ? AND user_id = ?')
    .get(runId, userId);
  const run = runFromRow(row);
  if (!run) throw new Error('RUN_NOT_FOUND');
  if (run.state !== 'active') throw new Error('RUN_NOT_ACTIVE');

  const combatRow = getDb()
    .prepare('SELECT * FROM combat_sessions WHERE id = ? AND leader_user_id = ?')
    .get(combatSessionId, userId);
  if (!combatRow) throw new Error('COMBAT_NOT_FOUND');
  if (combatRow.state !== 'ended') throw new Error('COMBAT_NOT_ENDED');

  const result = combatRow.result_json ? JSON.parse(combatRow.result_json) : null;
  const pending = run.pendingCombat;
  const pendingMismatch =
    !pending || Number(pending.sessionId) !== Number(combatSessionId);

  if (pendingMismatch) {
    if (result?.outcome === 'flee' && result?.flee?.success) {
      run.pendingCombat = null;
      saveRun(runId, {
        state: 'active',
        floor: run.floor,
        progress: progressPayload(run),
      });
      const fresh = runFromRow(
        getDb().prepare('SELECT * FROM demon_tower_runs WHERE id = ?').get(runId)
      );
      return {
        completed: false,
        fled: true,
        runFailed: false,
        floorView: buildFloorView(fresh),
      };
    }
    throw new Error('COMBAT_MISMATCH');
  }
  const outcome = result?.outcome;
  const won = outcome === 'win';

  if (outcome === 'flee' && result?.flee?.success) {
    run.pendingCombat = null;
    saveRun(runId, {
      state: 'active',
      floor: run.floor,
      progress: progressPayload(run),
    });
    const fresh = runFromRow(
      getDb().prepare('SELECT * FROM demon_tower_runs WHERE id = ?').get(runId)
    );
    return {
      completed: false,
      fled: true,
      runFailed: false,
      floorView: buildFloorView(fresh),
    };
  }

  if (!won) {
    const cfg = towerConfig();
    const defeat = applyTowerDefeat(run, cfg);
    run.pendingCombat = null;
    if (defeat.endRun) {
      saveRun(runId, {
        state: 'failed',
        floor: run.floor,
        progress: { ...progressPayload(run), failedAt: nowIso() },
      });
      return { completed: false, runFailed: true };
    }
    saveRun(runId, {
      state: 'active',
      floor: run.floor,
      progress: progressPayload(run),
    });
    const fresh = runFromRow(
      getDb().prepare('SELECT * FROM demon_tower_runs WHERE id = ?').get(runId)
    );
    return {
      completed: false,
      runFailed: false,
      floorRetried: !!defeat.floorRetried,
      checkpointFallback: !!defeat.checkpointFallback,
      fallbackFloor: defeat.fallbackFloor ?? null,
      retriesRemaining: defeat.retriesRemaining ?? null,
      floorView: buildFloorView(fresh),
    };
  }

  run.pendingCombat = null;
  run.cleared.add(pending.cellKey);
  run.x = pending.x;
  run.y = pending.y;

  const floorDef = getFloorDef(run.floor);
  const cfg = towerConfig();
  const radius = cfg.rules?.fogRevealRadius ?? 1;
  run.revealed = revealAround(run.revealed, floorDef, run.x, run.y, radius);

  const cell = getCellAt(floorDef, pending.x, pending.y);
  const effect = applyCellEffect(userId, run, cell);
  let towerCleared = false;
  let clearRewards = null;

  if (effect.type === 'clear_tower') {
    const c = towerConfig();
    clearRewards = {};
    if (c.clearReward?.spiritStone) {
      addSpiritStones(userId, c.clearReward.spiritStone);
      clearRewards.spiritStone = c.clearReward.spiritStone;
    }
    if (c.clearReward?.exp) {
      const expR = addExp(userId, c.clearReward.exp);
      clearRewards.exp = c.clearReward.exp;
      clearRewards.levelUps = expR.levelUps;
    }
    saveRun(runId, {
      state: 'cleared',
      floor: run.floor,
      progress: { ...progressPayload(run), clearedAt: nowIso() },
    });
    towerCleared = true;
  } else {
    saveRun(runId, {
      state: 'active',
      floor: run.floor,
      progress: progressPayload(run),
    });
  }

  const fresh = runFromRow(getDb().prepare('SELECT * FROM demon_tower_runs WHERE id = ?').get(runId));
  return {
    completed: true,
    effect,
    granted: effect.granted,
    towerCleared,
    clearRewards,
    floorView: fresh.state === 'active' ? buildFloorView(fresh) : null,
  };
}

export function talkTowerDialog(userId, runId, choiceId) {
  const row = getDb()
    .prepare('SELECT * FROM demon_tower_runs WHERE id = ? AND user_id = ?')
    .get(runId, userId);
  const run = runFromRow(row);
  if (!run) throw new Error('RUN_NOT_FOUND');
  if (run.state !== 'active') throw new Error('RUN_NOT_ACTIVE');

  const floorDef = getFloorDef(run.floor);
  const cell = getCellAt(floorDef, run.x, run.y);
  if (cell.type !== 'npc' && cell.type !== 'stele') throw new Error('NOT_ON_DIALOG_CELL');

  const cfg = towerConfig();
  const { granted, hint } = completeDialogTalk(userId, cfg, run, cell, choiceId ?? null);

  saveRun(runId, {
    state: 'active',
    floor: run.floor,
    progress: progressPayload(run),
  });

  const fresh = runFromRow(
    getDb().prepare('SELECT * FROM demon_tower_runs WHERE id = ?').get(runId)
  );
  return { granted, hint, floorView: buildFloorView(fresh) };
}

export function abandonTowerRun(userId, runId) {
  const row = getDb()
    .prepare('SELECT * FROM demon_tower_runs WHERE id = ? AND user_id = ?')
    .get(runId, userId);
  if (!row) throw new Error('RUN_NOT_FOUND');
  saveRun(runId, {
    state: 'abandoned',
    floor: row.current_floor,
    progress: row.progress_json ? JSON.parse(row.progress_json) : {},
  });
}

/** 供 combat 路由挂载 */
export function tryCompleteTowerFromCombat(userId, session) {
  if (session.source !== 'demon_tower') return null;
  const runId = session.sourceRef?.runId;
  if (!runId) return null;
  return completeTowerCombat(userId, runId, session.id);
}
