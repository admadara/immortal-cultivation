<script setup>
defineProps({
  show: Boolean,
  history: { type: Array, default: () => [] },
  formatSummary: { type: Function, required: true },
  formatTime: { type: Function, required: true },
})

const emit = defineEmits(['close'])
</script>

<template>
  <Transition name="fade">
    <div v-if="show" class="backdrop" @click.self="emit('close')">
      <div class="panel" role="dialog" aria-label="探险历史">
        <div class="panel-frame" aria-hidden="true" />
        <header class="panel-head">
          <div class="head-ornament" aria-hidden="true" />
          <div class="head-text">
            <h3>探险历史</h3>
            <p class="hint">最近完成的秘境探索记录</p>
          </div>
          <button type="button" class="x" aria-label="关闭" @click="emit('close')">×</button>
        </header>
        <div class="panel-scroll xiuxian-scroll">
          <p v-if="!history.length" class="empty">暂无探险记录</p>
          <ul v-else class="history-list">
            <li v-for="h in history" :key="h.id">
              <div class="row-top">
                <span class="h-realm">{{ h.realmName }}</span>
                <span class="h-meta">{{ formatTime(h.completedAt || h.createdAt) }}</span>
              </div>
              <p class="h-sum">{{ formatSummary(h) }}</p>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  background: rgba(8, 10, 22, 0.72);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.panel {
  position: relative;
  width: 100%;
  max-width: 520px;
  max-height: min(85vh, 640px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 14px;
  background: linear-gradient(165deg, #1a2238 0%, #12182a 48%, #0f1424 100%);
  border: 1px solid rgba(201, 162, 39, 0.42);
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.04) inset,
    0 16px 48px rgba(0, 0, 0, 0.55);
}

.panel-frame {
  position: absolute;
  inset: 6px;
  border-radius: 10px;
  border: 1px solid rgba(201, 162, 39, 0.12);
  pointer-events: none;
}

.panel-head {
  position: relative;
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 1rem 1.2rem 0.95rem;
  background: linear-gradient(180deg, rgba(32, 42, 68, 0.95) 0%, rgba(22, 30, 52, 0.88) 100%);
  border-bottom: 1px solid rgba(201, 162, 39, 0.22);
}

.head-ornament {
  position: absolute;
  left: 50%;
  top: 0;
  transform: translateX(-50%);
  width: 5rem;
  height: 3px;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(232, 200, 74, 0.85) 20%,
    rgba(201, 162, 39, 1) 50%,
    rgba(232, 200, 74, 0.85) 80%,
    transparent
  );
}

.panel-head h3 {
  margin: 0;
  font-size: 1.08rem;
  color: #f0e6c8;
  letter-spacing: 0.06em;
}

.hint {
  margin: 0.4rem 0 0;
  font-size: 0.82rem;
  color: rgba(200, 200, 210, 0.65);
}

.panel-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0.85rem 1.2rem 1.2rem;
}

.empty {
  color: #888;
  text-align: center;
  margin: 2rem 0;
}

.history-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.history-list li {
  padding: 0.75rem 0;
  border-bottom: 1px solid rgba(42, 63, 95, 0.55);
}

.history-list li:last-child {
  border-bottom: none;
}

.row-top {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.35rem 0.75rem;
  margin-bottom: 0.35rem;
}

.h-realm {
  font-weight: 600;
  color: #f0e6c8;
}

.h-meta {
  font-size: 0.8rem;
  color: #888;
}

.h-sum {
  margin: 0;
  font-size: 0.85rem;
  color: #7fdbca;
  line-height: 1.45;
}

.x {
  flex-shrink: 0;
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid rgba(201, 162, 39, 0.35);
  background: rgba(12, 14, 28, 0.45);
  color: #c9a227;
  font-size: 1.35rem;
  line-height: 1;
  cursor: pointer;
}

.x:hover {
  background: rgba(201, 162, 39, 0.15);
  color: #f0e6c8;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.22s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
