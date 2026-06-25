<script setup>
import { ref, computed } from 'vue'
import { api } from '../api/client.js'

const STAT_KEYS = ['力量', '耐力', '敏捷', '灵力', '精神']

const props = defineProps({
  pet: { type: Object, required: true },
})

const emit = defineEmits(['updated'])

const err = ref('')
const ok = ref('')
const busy = ref(false)

const allocation = computed(
  () => props.pet.statAllocation ?? { unspent: 0, allocated: {} }
)
const unspent = computed(() => allocation.value.unspent ?? 0)

async function addPoint(key) {
  if (unspent.value < 1 || busy.value) return
  err.value = ''
  ok.value = ''
  busy.value = true
  try {
    const data = await api.petsAllocate(props.pet.id, { [key]: 1 })
    emit('updated', data.pet)
    ok.value = `已分配 1 点${key}`
  } catch (e) {
    err.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="alloc">
    <p class="unspent">
      未分配：<strong>{{ unspent }}</strong>
      <span class="hint">（每升 1 级 +5）</span>
    </p>
    <div v-if="unspent > 0" class="alloc-grid">
      <div v-for="k in STAT_KEYS" :key="k" class="alloc-cell">
        <span class="k">{{ k }}</span>
        <span class="v">已投 {{ allocation.allocated?.[k] ?? 0 }}</span>
        <button
          type="button"
          class="plus"
          :disabled="unspent < 1 || busy"
          @click="addPoint(k)"
        >
          +1
        </button>
      </div>
    </div>
    <p v-else-if="(pet.level ?? 1) > 1" class="muted">属性点已分配完毕</p>
    <p v-if="ok" class="ok">{{ ok }}</p>
    <p v-if="err" class="err">{{ err }}</p>
  </div>
</template>

<style scoped>
.alloc {
  margin-top: 0.5rem;
  text-align: left;
}
.unspent {
  margin: 0 0 0.35rem;
  font-size: 0.75rem;
  color: #7fdbca;
}
.unspent strong {
  color: #e8f5f0;
}
.hint {
  color: #666;
  font-size: 0.68rem;
}
.alloc-grid {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.alloc-cell {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.72rem;
}
.alloc-cell .k {
  min-width: 2rem;
  color: #ccc;
}
.alloc-cell .v {
  flex: 1;
  color: #888;
}
.plus {
  padding: 0.15rem 0.45rem;
  border: 1px solid #3d5a80;
  border-radius: 4px;
  background: #2a3f5f;
  color: #eee;
  font-size: 0.68rem;
  cursor: pointer;
}
.plus:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.muted {
  font-size: 0.68rem;
  color: #666;
  margin: 0;
}
.ok {
  margin: 0.25rem 0 0;
  color: #7fdbca;
  font-size: 0.68rem;
}
.err {
  margin: 0.25rem 0 0;
  color: #f88;
  font-size: 0.68rem;
}
</style>
