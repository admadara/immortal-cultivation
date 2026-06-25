<script setup>
import { ref } from 'vue'
import TowerSlidePuzzle from './TowerSlidePuzzle.vue'
import TowerPushPuzzle from './TowerPushPuzzle.vue'

const props = defineProps({
  show: { type: Boolean, default: false },
  puzzle: { type: Object, default: null },
  busy: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'submit'])

const slideRef = ref(null)
const pushRef = ref(null)

function onSubmit() {
  const kind = props.puzzle?.puzzleKind ?? 'slide'
  const solution =
    kind === 'push' ? pushRef.value?.getSolution() : slideRef.value?.getSolution()
  emit('submit', solution)
}
</script>

<template>
  <Teleport to="body">
    <div v-if="show && puzzle" class="overlay" @click.self="emit('close')">
      <div class="panel" role="dialog" aria-modal="true">
        <header class="head">
          <h3>{{ puzzle.label || '开锁机关' }}</h3>
          <button type="button" class="close" aria-label="关闭" @click="emit('close')">
            ×
          </button>
        </header>
        <TowerSlidePuzzle
          v-if="puzzle.puzzleKind === 'slide' && puzzle.slide"
          ref="slideRef"
          :slide="puzzle.slide"
        />
        <TowerPushPuzzle
          v-else-if="puzzle.puzzleKind === 'push' && puzzle.push"
          ref="pushRef"
          :push="puzzle.push"
        />
        <p v-else class="err">机关配置异常</p>
        <footer class="actions">
          <button type="button" class="btn ghost" :disabled="busy" @click="emit('close')">
            取消
          </button>
          <button type="button" class="btn primary" :disabled="busy" @click="onSubmit">
            {{ busy ? '校验中…' : '尝试开锁' }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(4, 8, 18, 0.82);
  padding: 1rem;
}
.panel {
  width: min(360px, 96vw);
  padding: 1rem 1.1rem 1.1rem;
  border-radius: 12px;
  background: linear-gradient(180deg, #1a2238, #121828);
  border: 1px solid rgba(201, 162, 39, 0.45);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.55);
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;
}
.head h3 {
  margin: 0;
  font-size: 1rem;
  color: #e8c547;
  letter-spacing: 0.08em;
}
.close {
  border: none;
  background: transparent;
  color: #888;
  font-size: 1.4rem;
  line-height: 1;
  cursor: pointer;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1rem;
}
.btn {
  padding: 0.45rem 0.9rem;
  border-radius: 6px;
  font-size: 0.85rem;
  cursor: pointer;
  border: 1px solid transparent;
}
.btn.primary {
  background: linear-gradient(180deg, #6b4423, #4a2f18);
  color: #f0e6c8;
  border-color: #c9a227;
}
.btn.ghost {
  background: transparent;
  color: #aaa;
  border-color: #3d5a80;
}
.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.err {
  color: #e88;
  font-size: 0.85rem;
}
</style>
