<script setup>
defineProps({
  show: Boolean,
  title: { type: String, default: '请选择' },
  options: { type: Array, default: () => [] },
  modelValue: { type: [String, Number, null], default: null },
  emptyText: { type: String, default: '暂无可选项' },
})

const emit = defineEmits(['close', 'select', 'update:modelValue'])

function pick(opt) {
  if (opt.disabled) return
  emit('update:modelValue', opt.value)
  emit('select', opt.value)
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
          <p v-if="!options.length" class="empty">{{ emptyText }}</p>
          <ul v-else class="option-list">
            <li v-for="opt in options" :key="String(opt.value)">
              <button
                type="button"
                class="option-btn"
                :class="{ selected: modelValue === opt.value, disabled: opt.disabled }"
                :disabled="opt.disabled"
                @click="pick(opt)"
              >
                <span class="opt-label">{{ opt.label }}</span>
                <span v-if="opt.hint" class="opt-hint">{{ opt.hint }}</span>
              </button>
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
  z-index: 920;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.panel {
  width: 100%;
  max-width: 420px;
  max-height: min(80vh, 560px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: linear-gradient(165deg, #1a2238, #0f1424);
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 12px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
}
.panel-head {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.85rem 1rem;
  border-bottom: 1px solid rgba(201, 162, 39, 0.25);
}
.panel-head h3 {
  margin: 0;
  font-size: 1rem;
  color: #c9a227;
}
.panel-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0.65rem;
}
.x {
  background: none;
  border: none;
  color: #888;
  font-size: 1.5rem;
  cursor: pointer;
}
.empty {
  color: #666;
  text-align: center;
  margin: 2rem 0;
}
.option-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.option-btn {
  width: 100%;
  text-align: left;
  padding: 0.65rem 0.85rem;
  border: 1px solid #2a3f5f;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.25);
  color: #eee;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.option-btn:hover:not(:disabled) {
  border-color: #3d5a80;
  background: rgba(61, 90, 128, 0.35);
}
.option-btn.selected {
  border-color: #c9a227;
  background: rgba(201, 162, 39, 0.12);
}
.option-btn.disabled,
.option-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.opt-label {
  display: block;
  font-weight: 600;
  font-size: 0.9rem;
}
.opt-hint {
  display: block;
  margin-top: 0.2rem;
  font-size: 0.75rem;
  color: #888;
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
