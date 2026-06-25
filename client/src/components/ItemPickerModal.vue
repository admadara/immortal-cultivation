<script setup>
import { provide } from 'vue'
import ItemSlot from './ItemSlot.vue'

provide('itemSlotTeleportDetail', true)

defineProps({
  show: Boolean,
  title: { type: String, default: '选择道具' },
  items: { type: Array, default: () => [] },
  selectedId: { type: [Number, String], default: null },
  emptyText: { type: String, default: '没有可选道具' },
})

const emit = defineEmits(['close', 'select'])

function pick(item) {
  emit('select', item)
  emit('close')
}
</script>

<template>
  <Transition name="fade">
    <div v-if="show" class="backdrop" @click.self="emit('close')">
      <div class="panel" role="dialog" :aria-label="title">
        <header class="panel-head">
          <h3>{{ title }}</h3>
          <button type="button" class="x" aria-label="关闭" @click="emit('close')">×</button>
        </header>

        <div class="panel-body xiuxian-scroll">
          <p v-if="!items.length" class="empty">{{ emptyText }}</p>

          <div v-else class="grid">
            <button
              v-for="item in items"
              :key="item.id"
              type="button"
              class="pick-cell"
              :class="{ selected: selectedId === item.id }"
              @click="pick(item)"
            >
              <ItemSlot :item="item" :rarity="item.rarity" icon-size="md" placement="above" />
              <span class="label">{{ item.name }}</span>
            </button>
          </div>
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
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.panel {
  width: 100%;
  max-width: 480px;
  max-height: min(85vh, 640px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #16213e;
  border: 1px solid #2a3f5f;
  border-radius: 12px;
}
.panel-head {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.15rem;
  border-bottom: 1px solid #2a3f5f;
  background: #16213e;
}
.panel-head h3 {
  margin: 0;
  font-size: 1rem;
  color: #c9a227;
}
.panel-body {
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: 1rem 1.15rem;
}
.x {
  background: none;
  border: none;
  color: #888;
  font-size: 1.5rem;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
}
.empty {
  color: #666;
  text-align: center;
  margin: 2rem 0;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
  gap: 0.65rem;
  width: 100%;
  box-sizing: border-box;
}
.pick-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  min-width: 0;
  padding: 0.45rem 0.25rem;
  border: 2px solid transparent;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.2);
  cursor: pointer;
  color: inherit;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.pick-cell:hover {
  border-color: #3d5a80;
  background: rgba(61, 90, 128, 0.25);
}
.pick-cell.selected {
  border-color: #c9a227;
  background: rgba(201, 162, 39, 0.12);
}
.pick-cell :deep(.item-slot) {
  pointer-events: none;
}
.label {
  margin-top: 0.35rem;
  font-size: 0.72rem;
  font-weight: 600;
  color: #eee;
  line-height: 1.2;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: center;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
