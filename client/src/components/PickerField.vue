<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import OptionPickerModal from './OptionPickerModal.vue'

const props = defineProps({
  label: { type: String, default: '' },
  modelValue: { type: [String, Number, null], default: null },
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: '点击选择' },
  pickerTitle: { type: String, default: '' },
  emptyText: { type: String, default: '暂无可选项' },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue'])

const route = useRoute()
const open = ref(false)

watch(
  () => route.path,
  () => {
    open.value = false
  }
)

const displayText = computed(() => {
  const hit = props.options.find((o) => o.value === props.modelValue)
  return hit?.label ?? props.placeholder
})

const title = computed(() => props.pickerTitle || props.label || '请选择')

function onSelect(v) {
  emit('update:modelValue', v)
}
</script>

<template>
  <div class="picker-field" :class="{ disabled }">
    <span v-if="label" class="picker-label">{{ label }}</span>
    <button
      type="button"
      class="picker-trigger"
      :disabled="disabled"
      @click="open = true"
    >
      <span class="picker-value" :class="{ placeholder: modelValue == null }">{{ displayText }}</span>
      <span class="picker-chevron" aria-hidden="true">▾</span>
    </button>
    <OptionPickerModal
      :show="open"
      :title="title"
      :options="options"
      :model-value="modelValue"
      :empty-text="emptyText"
      @update:model-value="onSelect"
      @close="open = false"
    />
  </div>
</template>

<style scoped>
.picker-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-bottom: 0.65rem;
}
.picker-field.disabled {
  opacity: 0.55;
}
.picker-label {
  font-size: 0.82rem;
  color: #aaa;
}
.picker-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  width: 100%;
  max-width: 320px;
  padding: 0.5rem 0.75rem;
  border: 1px solid #2a3f5f;
  border-radius: 8px;
  background: linear-gradient(180deg, #1a2a44, #0f1a2e);
  color: #eee;
  cursor: pointer;
  text-align: left;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}
.picker-trigger:hover:not(:disabled) {
  border-color: #c9a227;
  box-shadow: 0 0 10px rgba(201, 162, 39, 0.15);
}
.picker-trigger:disabled {
  cursor: not-allowed;
}
.picker-value.placeholder {
  color: #888;
}
.picker-value {
  flex: 1;
  font-size: 0.88rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.picker-chevron {
  color: #c9a227;
  font-size: 0.75rem;
  flex-shrink: 0;
}
</style>
