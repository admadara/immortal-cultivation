<script setup>
import { computed } from 'vue'

const props = defineProps({
  cultivation: { type: Object, default: null },
})

const label = computed(() => {
  const c = props.cultivation
  if (!c) return ''
  return `${c.realmName}${c.layer}层`
})

const need = computed(() => props.cultivation?.expToNextLayer)
const cur = computed(() => props.cultivation?.exp ?? 0)
const pct = computed(() => props.cultivation?.expProgressPercent ?? 0)
const maxed = computed(() => need.value == null)
</script>

<template>
  <span v-if="cultivation" class="cultivation-tip">
    <span class="label">{{ label }}</span>
    <span class="tip" role="tooltip">
      <template v-if="maxed">已达当前境界顶层 · 经验 {{ cur }}</template>
      <template v-else>
        <strong>修炼经验</strong>
        <div class="bar-track">
          <div class="bar-fill" :style="{ width: `${pct}%` }" />
        </div>
        <p>{{ cur }} / {{ need }}（{{ pct }}%）</p>
        <p class="sub">升至下一层还需 {{ Math.max(0, need - cur) }} 经验</p>
      </template>
    </span>
  </span>
</template>

<style scoped>
.cultivation-tip {
  position: relative;
  cursor: help;
  border-bottom: 1px dotted #8a7a40;
}
.label {
  color: inherit;
}
.tip {
  display: none;
  position: absolute;
  left: 0;
  top: calc(100% + 6px);
  z-index: 200;
  min-width: 200px;
  padding: 0.6rem 0.75rem;
  background: #1a1a2e;
  border: 1px solid #c9a227;
  border-radius: 8px;
  color: #e8e8e8;
  font-size: 0.82rem;
  line-height: 1.45;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  pointer-events: none;
}
.cultivation-tip:hover .tip {
  display: block;
}
.bar-track {
  height: 6px;
  background: #2a3f5f;
  border-radius: 3px;
  margin: 0.35rem 0;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #3d5a80, #7fdbca);
  border-radius: 3px;
}
.sub {
  margin: 0.25rem 0 0;
  color: #888;
  font-size: 0.78rem;
}
</style>
