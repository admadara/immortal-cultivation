<script setup>
import { computed, onMounted, onUnmounted } from 'vue'
import { tileStyleForCell } from '../../utils/towerAssets.js'

const props = defineProps({
  floorView: { type: Object, required: true },
  busy: { type: Boolean, default: false },
})

const emit = defineEmits(['step'])

const grid = computed(() => props.floorView.grid)
const player = computed(() => props.floorView.player)

const cellMap = computed(() => {
  const m = new Map()
  for (const c of props.floorView.cells ?? []) {
    m.set(`${c.x},${c.y}`, c)
  }
  return m
})

function isAdjacent(x, y) {
  const p = player.value
  return Math.abs(p.x - x) + Math.abs(p.y - y) === 1
}

function canStep(cell) {
  if (props.busy) return false
  if (!cell.revealed) return false
  if (!isAdjacent(cell.x, cell.y)) return false
  if (cell.type === 'wall') return false
  if (cell.type === 'door' && !cell.doorOpen) return false
  if ((cell.type === 'combat' || cell.type === 'boss') && !cell.cleared) return true
  if (cell.type === 'puzzle' && !cell.puzzleSolved) return true
  if (cell.type === 'npc' || cell.type === 'stele' || cell.type === 'heal') return true
  return true
}

function cellLabel(cell) {
  if (!cell.revealed) return ''
  if (cell.x === player.value.x && cell.y === player.value.y) return '●'
  if (cell.type === 'wall') return ''
  if (cell.cleared && ['combat', 'boss', 'chest', 'heal', 'switch', 'puzzle'].includes(cell.type)) {
    return '✓'
  }
  if (cell.type === 'puzzle' && !cell.puzzleSolved) return '◆'
  if (cell.type === 'door' && !cell.doorOpen) return '▣'
  if (cell.type === 'switch' && !cell.cleared) return '◎'
  return ''
}

function cellStyle(cell) {
  const base = tileStyleForCell(cell)
  return {
    ...base,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  }
}

function onCellClick(cell) {
  if (!canStep(cell)) return
  emit('step', cell.x, cell.y)
}

function stepByDelta(dx, dy) {
  const p = player.value
  const cell = cellMap.value.get(`${p.x + dx},${p.y + dy}`)
  if (!cell || !canStep(cell)) return
  emit('step', p.x + dx, p.y + dy)
}

function onKeydown(e) {
  if (props.busy) return
  const tag = e.target?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return
  const dirs = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    w: [0, -1],
    W: [0, -1],
    s: [0, 1],
    S: [0, 1],
    a: [-1, 0],
    A: [-1, 0],
    d: [1, 0],
    D: [1, 0],
  }
  const d = dirs[e.key]
  if (!d) return
  e.preventDefault()
  stepByDelta(d[0], d[1])
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))

const rows = computed(() => {
  const w = grid.value.width
  const h = grid.value.height
  const out = []
  for (let y = 0; y < h; y++) {
    const row = []
    for (let x = 0; x < w; x++) {
      row.push(cellMap.value.get(`${x},${y}`) ?? { x, y, type: 'wall', revealed: false })
    }
    out.push(row)
  }
  return out
})

const gridMaxWidth = computed(() => {
  const w = grid.value.width ?? 9
  return `min(96vw, ${Math.min(720, w * 48)}px)`
})

const themeClass = computed(() => {
  const t = props.floorView.theme ?? 'stone'
  return `theme-${t}`
})
</script>

<template>
  <div class="tower-grid-wrap" tabindex="0" :class="themeClass">
    <div
      class="tower-grid"
      :style="{
        gridTemplateColumns: `repeat(${grid.width}, minmax(36px, 1fr))`,
        maxWidth: gridMaxWidth,
      }"
    >
      <template v-for="row in rows">
        <button
          v-for="cell in row"
          :key="`${cell.x}-${cell.y}`"
          type="button"
          class="cell"
          :class="{
            wall: cell.type === 'wall',
            fog: !cell.revealed,
            revealed: cell.revealed && cell.type !== 'wall',
            player: cell.x === player.x && cell.y === player.y,
            steppable: canStep(cell),
            combat: cell.revealed && (cell.type === 'combat' || cell.type === 'boss') && !cell.cleared,
            chest: cell.revealed && cell.type === 'chest' && !cell.cleared,
            stairs: cell.revealed && cell.type === 'stairs',
            door: cell.revealed && cell.type === 'door',
            'door-locked': cell.revealed && cell.type === 'door' && !cell.doorOpen,
            switch: cell.revealed && cell.type === 'switch',
            puzzle: cell.revealed && cell.type === 'puzzle' && !cell.puzzleSolved,
            npc: cell.revealed && cell.type === 'npc',
            stele: cell.revealed && cell.type === 'stele',
            heal: cell.revealed && cell.type === 'heal' && !cell.cleared,
            cleared: cell.cleared,
          }"
          :style="cell.revealed ? cellStyle(cell) : undefined"
          :disabled="!canStep(cell)"
          :title="
            !cell.revealed
              ? '迷雾'
              : cell.type === 'wall'
                ? '墙壁'
                : cell.type === 'door' && !cell.doorOpen
                  ? '大门未开'
                  : cell.type === 'puzzle' && !cell.puzzleSolved
                    ? '开锁机关'
                    : cell.type === 'npc'
                      ? '与残魂交谈'
                      : cell.type === 'stele'
                        ? '阅读石碑'
                        : cell.type === 'heal' && !cell.cleared
                          ? '灵泉恢复'
                          : canStep(cell)
                      ? '移动至此'
                      : ''
          "
          @click="onCellClick(cell)"
        >
          <span v-if="cell.revealed && cell.type !== 'wall'" class="cell-inner">{{
            cellLabel(cell)
          }}</span>
          <span v-if="!cell.revealed" class="fog-layer" aria-hidden="true" />
        </button>
      </template>
    </div>
    <p class="hint">WASD / 方向键或点击相邻格移动</p>
  </div>
</template>

<style scoped>
.tower-grid-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.65rem;
  outline: none;
}
.tower-grid-wrap.theme-frost .tower-grid {
  border-color: rgba(140, 200, 255, 0.4);
}
.tower-grid-wrap.theme-inferno .tower-grid {
  border-color: rgba(220, 120, 60, 0.45);
}
.tower-grid-wrap.theme-core .tower-grid {
  border-color: rgba(200, 80, 200, 0.45);
  box-shadow: 0 0 20px rgba(160, 60, 200, 0.15);
}
.tower-grid {
  display: grid;
  gap: 4px;
  padding: 0.5rem;
  border-radius: 12px;
  background: rgba(8, 12, 24, 0.75);
  border: 1px solid rgba(201, 162, 39, 0.35);
}
.cell {
  position: relative;
  aspect-ratio: 1;
  min-height: 32px;
  padding: 0;
  border: 1px solid rgba(60, 70, 90, 0.5);
  border-radius: 6px;
  background-color: rgba(20, 28, 48, 0.9);
  cursor: default;
  overflow: hidden;
}
.cell.wall {
  background-color: rgba(6, 8, 14, 0.95);
  border-color: rgba(30, 35, 50, 0.8);
}
.cell.fog {
  background: rgba(12, 16, 28, 0.95) !important;
  background-image: none !important;
}
.cell.fog .fog-layer {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    ellipse at center,
    rgba(140, 150, 180, 0.22) 0%,
    rgba(40, 48, 72, 0.92) 55%,
    rgba(8, 10, 18, 0.98) 100%
  );
  box-shadow: inset 0 0 12px rgba(180, 200, 255, 0.08);
}
.cell.revealed:not(.wall) {
  background-color: rgba(22, 30, 50, 0.85);
}
.cell.steppable {
  cursor: pointer;
  border-color: rgba(201, 162, 39, 0.65);
  box-shadow: 0 0 8px rgba(201, 162, 39, 0.2);
}
.cell.steppable:hover {
  border-color: #e8c547;
  transform: scale(1.04);
}
.cell.player {
  border-color: #7fdbca;
  box-shadow: 0 0 14px rgba(127, 219, 202, 0.55);
  animation: player-glow 1.6s ease-in-out infinite;
}
.cell.player .cell-inner {
  color: #7fdbca;
  font-size: 0.85rem;
}
@keyframes player-glow {
  0%,
  100% {
    box-shadow: 0 0 10px rgba(127, 219, 202, 0.35);
  }
  50% {
    box-shadow: 0 0 18px rgba(127, 219, 202, 0.65);
  }
}
.cell.combat:not(.cleared) {
  animation: combat-pulse 2s ease-in-out infinite;
}
@keyframes combat-pulse {
  0%,
  100% {
    filter: brightness(1);
  }
  50% {
    filter: brightness(1.15);
  }
}
.cell.npc {
  border-color: rgba(180, 200, 255, 0.55);
}
.cell.stele {
  border-color: rgba(160, 180, 140, 0.5);
}
.cell.heal:not(.cleared) {
  border-color: rgba(80, 200, 160, 0.55);
}
.cell.combat:not(.cleared) {
  border-color: rgba(200, 80, 80, 0.7);
}
.cell.door-locked {
  border-color: rgba(160, 100, 60, 0.75);
  filter: brightness(0.85);
}
.cell.puzzle:not(.cleared) {
  border-color: rgba(180, 140, 220, 0.65);
}
.cell.switch:not(.cleared) {
  border-color: rgba(120, 180, 220, 0.55);
}
.cell-inner {
  position: relative;
  z-index: 1;
  font-size: 0.7rem;
  color: #f0e6c8;
  font-weight: 600;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
}
.cell:disabled {
  opacity: 1;
}
.hint {
  margin: 0;
  font-size: 0.75rem;
  color: #888;
  text-align: center;
  max-width: 480px;
}
</style>
