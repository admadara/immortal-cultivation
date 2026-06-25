<script setup>
import { ref, nextTick, onUnmounted, useAttrs } from 'vue'
import { computeFloatingPosition } from '../utils/floatingPlacement.js'

defineOptions({ inheritAttrs: false })

const props = defineProps({
  tag: { type: String, default: 'div' },
})

const attrs = useAttrs()

const anchorEl = ref(null)
const tipEl = ref(null)
const tipVisible = ref(false)
const pos = ref({
  top: 0,
  left: 0,
  vertical: 'above',
  align: 'center',
  arrowX: 0,
})

let hideTimer = null

function removeListeners() {
  window.removeEventListener('scroll', reposition, true)
  window.removeEventListener('resize', reposition)
}

async function reposition() {
  if (!anchorEl.value || !tipEl.value) return
  const ar = anchorEl.value.getBoundingClientRect()
  const tr = tipEl.value.getBoundingClientRect()
  if (tr.width < 1) {
    await nextTick()
    return reposition()
  }
  pos.value = computeFloatingPosition(ar, tr.width, tr.height)
}

async function showTip() {
  clearTimeout(hideTimer)
  tipVisible.value = true
  await nextTick()
  await reposition()
  window.addEventListener('scroll', reposition, true)
  window.addEventListener('resize', reposition)
}

function scheduleHide() {
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => {
    tipVisible.value = false
    removeListeners()
  }, 120)
}

function onAnchorEnter() {
  showTip()
}

function onAnchorLeave() {
  scheduleHide()
}

function onTipEnter() {
  clearTimeout(hideTimer)
}

function onTipLeave() {
  scheduleHide()
}

function hide() {
  clearTimeout(hideTimer)
  tipVisible.value = false
  removeListeners()
}

onUnmounted(() => {
  clearTimeout(hideTimer)
  removeListeners()
})

defineExpose({ hide })
</script>

<template>
  <component
    :is="tag"
    ref="anchorEl"
    v-bind="attrs"
    :class="['slot-wrap', attrs.class]"
    @mouseenter="onAnchorEnter"
    @mouseleave="onAnchorLeave"
  >
    <slot />
  </component>

  <Teleport to="body">
    <div
      v-show="tipVisible"
      ref="tipEl"
      class="exchange-float-card"
      :class="[`v-${pos.vertical}`, `h-${pos.align}`]"
      :style="{
        top: `${pos.top}px`,
        left: `${pos.left}px`,
        '--arrow-x': `${pos.arrowX}px`,
      }"
      @mouseenter="onTipEnter"
      @mouseleave="onTipLeave"
      @click.stop
    >
      <slot name="tooltip" />
    </div>
  </Teleport>
</template>

<style scoped>
.slot-wrap {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  width: 100%;
}
</style>

<style>
.exchange-float-card {
  position: fixed;
  z-index: 1100;
  width: max-content;
  max-width: min(260px, calc(100vw - 16px));
  padding: 0.65rem 0.75rem;
  background: #1a2540;
  border: 1px solid #c9a227;
  border-radius: 8px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.55);
  pointer-events: auto;
  text-align: left;
}

.exchange-float-card::after {
  content: '';
  position: absolute;
  left: var(--arrow-x, 50%);
  transform: translateX(-50%);
  border: 6px solid transparent;
}

.exchange-float-card.v-above::after {
  top: 100%;
  border-top-color: #c9a227;
}

.exchange-float-card.v-below::after {
  bottom: 100%;
  border-bottom-color: #c9a227;
}

.exchange-float-card .fc-title {
  margin: 0 0 0.25rem;
  font-weight: 600;
  font-size: 0.9rem;
  color: #eee;
}

.exchange-float-card .fc-meta,
.exchange-float-card .fc-seller {
  margin: 0 0 0.35rem;
  font-size: 0.75rem;
  color: #888;
}

.exchange-float-card .fc-lines {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.1rem 0.45rem;
  font-size: 0.72rem;
  margin: 0 0 0.35rem;
}

.exchange-float-card .fc-lines dt {
  color: #666;
  margin: 0;
}

.exchange-float-card .fc-lines dd {
  margin: 0;
  color: #bbb;
}

.exchange-float-card .fc-price {
  margin: 0 0 0.35rem;
  color: #c9a227;
  font-weight: 600;
  font-size: 0.85rem;
}

.exchange-float-card .fc-hint {
  margin: 0;
  font-size: 0.72rem;
  color: #7fdbca;
}

.exchange-float-card .fc-btn {
  width: 100%;
  padding: 0.35rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.8rem;
  background: transparent;
  border: 1px solid #2a3f5f;
  color: #aaa;
}

.exchange-float-card .fc-btn:hover {
  border-color: #888;
  color: #eee;
}
</style>
