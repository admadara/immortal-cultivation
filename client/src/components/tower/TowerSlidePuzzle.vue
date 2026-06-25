<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  slide: { type: Object, required: true },
})

const tiles = ref([])

watch(
  () => props.slide,
  (s) => {
    tiles.value = [...(s?.initial ?? [])]
  },
  { immediate: true }
)

const size = () => props.slide?.size ?? 3

function idx(x, y) {
  return y * size() + x
}

function emptyIndex() {
  return tiles.value.indexOf(0)
}

function tryMove(index) {
  const empty = emptyIndex()
  const ex = empty % size()
  const ey = Math.floor(empty / size())
  const mx = index % size()
  const my = Math.floor(index / size())
  if (Math.abs(mx - ex) + Math.abs(my - ey) !== 1) return
  const next = [...tiles.value]
  ;[next[index], next[empty]] = [next[empty], next[index]]
  tiles.value = next
}

function getSolution() {
  return { tiles: [...tiles.value] }
}

defineExpose({ getSolution })
</script>

<template>
  <div class="slide-puzzle">
    <div
      class="board"
      :style="{ gridTemplateColumns: `repeat(${size()}, 1fr)` }"
    >
      <button
        v-for="(n, i) in tiles"
        :key="i"
        type="button"
        class="tile"
        :class="{ empty: n === 0 }"
        :disabled="n === 0"
        @click="tryMove(i)"
      >
        {{ n === 0 ? '' : n }}
      </button>
    </div>
    <p class="hint">点击与空格相邻的数字块滑动，拼成 1～8 顺序即可开锁</p>
  </div>
</template>

<style scoped>
.slide-puzzle {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}
.board {
  display: grid;
  gap: 4px;
  width: min(240px, 80vw);
}
.tile {
  aspect-ratio: 1;
  border: 1px solid rgba(201, 162, 39, 0.5);
  border-radius: 6px;
  background: linear-gradient(180deg, #3a4a68, #252d42);
  color: #f0e6c8;
  font-size: 1.1rem;
  font-weight: 700;
  cursor: pointer;
}
.tile.empty {
  background: rgba(12, 16, 28, 0.6);
  border-style: dashed;
  cursor: default;
}
.tile:not(.empty):hover {
  border-color: #e8c547;
}
.hint {
  margin: 0;
  font-size: 0.75rem;
  color: #888;
  text-align: center;
}
</style>
