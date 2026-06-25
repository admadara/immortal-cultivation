<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  push: { type: Object, required: true },
})

const boxes = ref([])
const player = ref({ x: 0, y: 0 })

watch(
  () => props.push,
  (p) => {
    boxes.value = (p?.boxes ?? []).map(([x, y]) => ({ x, y }))
    player.value = { ...(p?.player ?? { x: 0, y: 0 }) }
  },
  { immediate: true }
)

const w = computed(() => props.push?.width ?? 5)
const h = computed(() => props.push?.height ?? 5)

const wallSet = computed(() => {
  const s = new Set()
  for (const [x, y] of props.push?.walls ?? []) s.add(`${x},${y}`)
  return s
})

const targetSet = computed(() => {
  const s = new Set()
  for (const [x, y] of props.push?.targets ?? []) s.add(`${x},${y}`)
  return s
})

function isWall(x, y) {
  return wallSet.value.has(`${x},${y}`)
}

function boxAt(x, y) {
  return boxes.value.find((b) => b.x === x && b.y === y)
}

function cellKind(x, y) {
  if (isWall(x, y)) return 'wall'
  if (player.value.x === x && player.value.y === y) return 'player'
  const b = boxAt(x, y)
  if (b) return targetSet.value.has(`${x},${y}`) ? 'box-ok' : 'box'
  if (targetSet.value.has(`${x},${y}`)) return 'target'
  return 'floor'
}

const cells = computed(() => {
  const out = []
  for (let y = 0; y < h.value; y++) {
    for (let x = 0; x < w.value; x++) {
      out.push({ x, y, kind: cellKind(x, y) })
    }
  }
  return out
})

function tryMove(dir) {
  const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0
  const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0
  const px = player.value.x
  const py = player.value.y
  const nx = px + dx
  const ny = py + dy
  if (nx < 0 || ny < 0 || nx >= w.value || ny >= h.value) return
  if (isWall(nx, ny)) return

  const box = boxAt(nx, ny)
  if (!box) {
    player.value = { x: nx, y: ny }
    return
  }

  const bx = nx + dx
  const by = ny + dy
  if (bx < 0 || by < 0 || bx >= w.value || by >= h.value) return
  if (isWall(bx, by) || boxAt(bx, by)) return

  box.x = bx
  box.y = by
  player.value = { x: nx, y: ny }
}

function onKey(e) {
  const map = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    w: 'up',
    W: 'up',
    s: 'down',
    S: 'down',
    a: 'left',
    A: 'left',
    d: 'right',
    D: 'right',
  }
  const dir = map[e.key]
  if (!dir) return
  e.preventDefault()
  tryMove(dir)
}

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))

function getSolution() {
  return { boxes: boxes.value.map((b) => ({ x: b.x, y: b.y })) }
}

defineExpose({ getSolution })
</script>

<template>
  <div class="push-puzzle">
    <div
      class="board"
      :style="{
        gridTemplateColumns: `repeat(${w}, minmax(28px, 1fr))`,
      }"
    >
      <div
        v-for="c in cells"
        :key="`${c.x}-${c.y}`"
        class="cell"
        :class="c.kind"
      >
        <span v-if="c.kind === 'player'">你</span>
        <span v-else-if="c.kind === 'box' || c.kind === 'box-ok'">箱</span>
        <span v-else-if="c.kind === 'target'">◎</span>
      </div>
    </div>
    <p class="hint">WASD / 方向键移动，将箱子推到 ◎ 目标格即可开锁</p>
  </div>
</template>

<style scoped>
.push-puzzle {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}
.board {
  display: grid;
  gap: 3px;
  max-width: min(280px, 88vw);
  padding: 4px;
  border-radius: 8px;
  background: rgba(8, 12, 24, 0.9);
}
.cell {
  aspect-ratio: 1;
  min-height: 28px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  font-weight: 600;
}
.cell.wall {
  background: #1a1e2a;
}
.cell.floor {
  background: rgba(35, 48, 72, 0.95);
}
.cell.target {
  background: rgba(50, 70, 40, 0.7);
  color: #7fdbca;
}
.cell.player {
  background: rgba(50, 90, 80, 0.85);
  color: #e8f8f4;
}
.cell.box {
  background: rgba(90, 60, 30, 0.9);
  color: #f0e6c8;
}
.cell.box-ok {
  background: rgba(60, 100, 50, 0.9);
  color: #c8f0a0;
}
.hint {
  margin: 0;
  font-size: 0.75rem;
  color: #888;
  text-align: center;
}
</style>
