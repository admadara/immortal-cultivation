<script setup>
import { ref, computed, watch } from 'vue'
import { resolveTowerNpcPortrait } from '../../utils/towerAssets.js'

const props = defineProps({
  show: { type: Boolean, default: false },
  dialog: { type: Object, default: null },
  busy: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'talk'])

const lineIndex = ref(0)

watch(
  () => props.show,
  (v) => {
    if (v) lineIndex.value = 0
  }
)

const portraitUrl = computed(() =>
  props.dialog?.portrait ? resolveTowerNpcPortrait(props.dialog.portrait) : null
)

const lines = computed(() => props.dialog?.lines ?? [])
const currentLine = computed(() => lines.value[lineIndex.value] ?? '')
const hasMoreLines = computed(() => lineIndex.value < lines.value.length - 1)
const choices = computed(() => props.dialog?.choices ?? [])
const showChoices = computed(() => !hasMoreLines.value && choices.value.length > 0)

function advanceLine() {
  if (hasMoreLines.value) {
    lineIndex.value += 1
    return
  }
  if (showChoices.value) return
  emit('talk', { choiceId: null })
}

function pickChoice(choiceId) {
  emit('talk', { choiceId })
}
</script>

<template>
  <Teleport to="#viewport-stage">
    <div v-if="show && dialog" class="npc-overlay" @click.self="emit('close')">
      <div class="npc-panel" role="dialog" aria-modal="true">
        <div v-if="portraitUrl" class="portrait-wrap">
          <img class="portrait" :src="portraitUrl" :alt="dialog.name" />
        </div>
        <div class="npc-body">
          <p class="npc-name">
            {{ dialog.name }}
            <span v-if="dialog.title" class="npc-title">{{ dialog.title }}</span>
          </p>
          <p class="npc-line">{{ currentLine }}</p>
          <div v-if="showChoices" class="choices">
            <button
              v-for="ch in choices"
              :key="ch.id"
              type="button"
              class="btn choice"
              :disabled="busy"
              @click="pickChoice(ch.id)"
            >
              {{ ch.text }}
            </button>
          </div>
          <div class="actions">
            <button
              v-if="!showChoices"
              type="button"
              class="btn primary"
              :disabled="busy"
              @click="advanceLine"
            >
              {{ hasMoreLines ? '下一句' : '告辞' }}
            </button>
            <button type="button" class="btn ghost" :disabled="busy" @click="emit('close')">关闭</button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.npc-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 1rem;
  background: rgba(4, 8, 16, 0.55);
}
.npc-panel {
  display: flex;
  gap: 1rem;
  width: min(520px, 96vw);
  padding: 1rem 1.1rem;
  border-radius: 12px;
  background: linear-gradient(145deg, rgba(28, 32, 48, 0.98), rgba(16, 20, 36, 0.98));
  border: 1px solid rgba(201, 162, 39, 0.5);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5);
}
.portrait-wrap {
  flex-shrink: 0;
}
.portrait {
  width: 72px;
  height: 72px;
  border-radius: 8px;
  border: 1px solid rgba(201, 162, 39, 0.4);
  object-fit: cover;
}
.npc-body {
  flex: 1;
  min-width: 0;
}
.npc-name {
  margin: 0 0 0.35rem;
  color: #e8c547;
  font-size: 0.95rem;
}
.npc-title {
  display: block;
  font-size: 0.72rem;
  color: #888;
  font-weight: normal;
}
.npc-line {
  margin: 0 0 0.75rem;
  font-size: 0.88rem;
  color: #e8e4d8;
  line-height: 1.55;
  min-height: 2.8em;
}
.choices {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 0.65rem;
}
.btn {
  padding: 0.45rem 0.9rem;
  border-radius: 8px;
  border: none;
  font-size: 0.85rem;
  cursor: pointer;
}
.btn.choice {
  text-align: left;
  background: rgba(60, 80, 120, 0.5);
  color: #d8e8ff;
  border: 1px solid rgba(120, 160, 220, 0.4);
}
.btn.primary {
  background: linear-gradient(180deg, #6b4423, #4a2f18);
  color: #f0e6c8;
  border: 1px solid #c9a227;
}
.btn.ghost {
  background: transparent;
  color: #888;
  border: 1px solid #444;
}
.actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
