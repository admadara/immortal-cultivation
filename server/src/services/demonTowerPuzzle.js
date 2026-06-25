/** 锁妖塔机关解谜校验 */

export function exportPuzzleDef(cell) {
  if (!cell || cell.type !== 'puzzle') return null;
  return {
    puzzleId: cell.puzzleId,
    puzzleKind: cell.puzzleKind ?? 'slide',
    label: cell.label ?? '开锁机关',
    opensDoorIds: cell.opensDoorIds ?? [],
    slide: cell.slide ?? null,
    push: cell.push ?? null,
  };
}

function arraysEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function validateSlideSolution(cell, tiles) {
  const goal = cell.slide?.goal;
  if (!goal?.length) return false;
  return arraysEqual(tiles, goal);
}

function isWall(push, x, y) {
  return (push.walls ?? []).some(([wx, wy]) => wx === x && wy === y);
}

export function validatePushSolution(cell, boxes) {
  const push = cell.push;
  if (!push?.targets?.length) return false;
  const targets = push.targets.map((t) => `${t[0]},${t[1]}`);
  const pos = (boxes ?? []).map((b) => `${b.x},${b.y}`);
  if (pos.length !== targets.length) return false;
  for (const t of targets) {
    if (!pos.includes(t)) return false;
  }
  return true;
}

/** 校验推箱一步是否合法（用于可选的服务端逐步验证） */
export function canPushBox(push, boxes, fromX, fromY, dir) {
  const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const px = push.player?.x ?? 0;
  const py = push.player?.y ?? 0;
  const bi = boxes.findIndex((b) => b.x === fromX && b.y === fromY);
  if (bi < 0) return null;
  const nx = fromX + dx;
  const ny = fromY + dy;
  const nnx = nx + dx;
  const nny = ny + dy;
  if (nx < 0 || ny < 0 || nx >= push.width || ny >= push.height) return null;
  if (nnx < 0 || nny < 0 || nnx >= push.width || nny >= push.height) return null;
  if (isWall(push, nx, ny) || isWall(push, nnx, nny)) return null;
  if (boxes.some((b, i) => i !== bi && b.x === nx && b.y === ny)) return null;
  if (boxes.some((b) => b.x === nnx && b.y === nny)) return null;
  if (px + dx !== fromX || py + dy !== fromY) return null;
  const next = boxes.map((b, i) => (i === bi ? { x: nx, y: ny } : { ...b }));
  return { boxes: next, player: { x: px + dx, y: py + dy } };
}
