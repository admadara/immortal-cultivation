<script setup>
import { ref, computed } from 'vue'
import { useUserStore } from '../stores/user.js'
import { api } from '../api/client.js'

const STAT_KEYS = ['力量', '耐力', '敏捷', '灵力', '精神']
const user = useUserStore()
const err = ref('')
const ok = ref('')
const busy = ref(false)

const allocation = computed(() => user.user?.statAllocation ?? { unspent: 0, allocated: {} })
const unspent = computed(() => allocation.value.unspent ?? 0)

async function addPoint(key) {
  if (unspent.value < 1 || busy.value) return
  err.value = ''
  ok.value = ''
  busy.value = true
  try {
    const data = await api.characterAllocate({ [key]: 1 })
    if (data.user) user.user = data.user
    await user.refresh()
    ok.value = `已分配 1 点${key}`
  } catch (e) {
    err.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="alloc-panel">
    <h5 class="section-title">自由属性点</h5>
    <p class="hint">每升一层 +5 · 每破大境 +100（练气1层起点不计）</p>
    <p class="unspent">
      未分配：<strong>{{ unspent }}</strong>
    </p>
    <div class="alloc-grid">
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
    <p v-if="ok" class="ok">{{ ok }}</p>
    <p v-if="err" class="err">{{ err }}</p>
  </section>
</template>

<style scoped>
.alloc-panel {
  margin-bottom: 0.75rem;
}
.section-title {
  margin: 0 0 0.4rem;
  font-size: 0.78rem;
  color: #c9a227;
  letter-spacing: 0.06em;
}
.hint {
  margin: 0 0 0.35rem;
  font-size: 0.72rem;
  color: #888;
  line-height: 1.4;
}
.unspent {
  margin: 0 0 0.5rem;
  color: #7fdbca;
  font-size: 0.82rem;
}
.unspent strong {
  color: #e8f5f0;
  font-size: 1rem;
}
.alloc-grid {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.alloc-cell {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.alloc-cell .k {
  min-width: 2.2rem;
  color: #ccc;
}
.alloc-cell .v {
  flex: 1;
  color: #888;
  font-size: 0.75rem;
}
.plus {
  padding: 0.2rem 0.55rem;
  border: 1px solid #3d5a80;
  border-radius: 4px;
  background: #2a3f5f;
  color: #eee;
  font-size: 0.75rem;
  cursor: pointer;
}
.plus:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.ok {
  margin: 0.35rem 0 0;
  color: #7fdbca;
  font-size: 0.75rem;
}
.err {
  margin: 0.35rem 0 0;
  color: #f88;
  font-size: 0.75rem;
}
</style>
