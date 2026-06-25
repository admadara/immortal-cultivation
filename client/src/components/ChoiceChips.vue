<script setup>
defineProps({
  modelValue: { type: [String, Number], required: true },
  options: { type: Array, default: () => [] },
  label: { type: String, default: '' },
})

const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div class="choice-chips">
    <span v-if="label" class="chip-label">{{ label }}</span>
    <div class="chips" role="group" :aria-label="label">
      <button
        v-for="opt in options"
        :key="String(opt.value)"
        type="button"
        class="chip"
        :class="{ active: modelValue === opt.value, disabled: opt.disabled }"
        :disabled="opt.disabled"
        @click="emit('update:modelValue', opt.value)"
      >
        {{ opt.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.choice-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 0.5rem;
}
.chip-label {
  font-size: 0.82rem;
  color: #aaa;
  min-width: 2.5rem;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.chip {
  padding: 0.35rem 0.7rem;
  border: 1px solid #2a3f5f;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.25);
  color: #ccc;
  font-size: 0.82rem;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    color 0.15s;
}
.chip:hover:not(:disabled) {
  border-color: #3d5a80;
  color: #eee;
}
.chip.active {
  border-color: #c9a227;
  background: rgba(201, 162, 39, 0.18);
  color: #f0e6c8;
}
.chip:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
