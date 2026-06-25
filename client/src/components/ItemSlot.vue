<script setup>
import { ref, computed, inject, nextTick, onUnmounted } from 'vue'
import ItemIcon from './ItemIcon.vue'
import ItemDetailCard from './ItemDetailCard.vue'
import { buildItemDetail, rarityCellClass } from '../utils/itemDetail.js'
import { computeFloatingPosition } from '../utils/floatingPlacement.js'

const props = defineProps({
  item: { type: Object, default: null },
  kind: { type: String, default: '' },
  rarity: { type: String, default: '' },
  iconSize: { type: String, default: 'md' },
  /** above | below */
  placement: { type: String, default: 'above' },
  /** 详情浮层挂到 body，避免被弹窗 overflow 裁切 */
  teleportDetail: { type: Boolean, default: false },
  /** 允许右键菜单 */
  contextMenu: { type: Boolean, default: false },
})

const emit = defineEmits(['contextmenu', 'dblclick'])

const injectTeleport = inject('itemSlotTeleportDetail', false)
const useTeleport = computed(() => props.teleportDetail || injectTeleport)

const anchorEl = ref(null)
const tipEl = ref(null)
const tipVisible = ref(false)
const tipPos = ref({ top: 0, left: 0 })

const detail = computed(() => buildItemDetail(props.item))
const cellClass = computed(() =>
  rarityCellClass(props.rarity || props.item?.rarity || detail.value.rarity)
)
const displayRarity = computed(
  () => props.rarity || props.item?.rarity || detail.value.rarity
)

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
  const preferBelow = props.placement === 'below'
  let result = computeFloatingPosition(ar, tr.width, tr.height, { gap: 8 })
  if (preferBelow && result.vertical === 'above') {
    const belowTop = ar.bottom + 8
    if (belowTop + tr.height <= window.innerHeight - 8) {
      result = { ...result, vertical: 'below', top: belowTop }
    }
  }
  tipPos.value = { top: result.top, left: result.left }
}

async function showTip() {
  if (!useTeleport.value) return
  clearTimeout(hideTimer)
  tipVisible.value = true
  await nextTick()
  await reposition()
  window.addEventListener('scroll', reposition, true)
  window.addEventListener('resize', reposition)
}

function scheduleHide() {
  if (!useTeleport.value) return
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => {
    tipVisible.value = false
    removeListeners()
  }, 100)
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

onUnmounted(() => {
  clearTimeout(hideTimer)
  removeListeners()
})
</script>

<template>
  <div class="item-slot-root">
  <div
    ref="anchorEl"
    class="item-slot"
    :class="[
      cellClass,
      `place-${placement}`,
      `icon-${iconSize}`,
      { 'use-teleport': useTeleport },
    ]"
    tabindex="0"
    @mouseenter="onAnchorEnter"
    @mouseleave="onAnchorLeave"
    @focusin="onAnchorEnter"
    @focusout="onAnchorLeave"
    @contextmenu.prevent="contextMenu && item && emit('contextmenu', item, $event)"
    @dblclick.prevent.stop="item && emit('dblclick', item)"
    @selectstart.prevent
    @dragstart.prevent
  >
    <ItemIcon
      :item="item"
      :kind="kind"
      :rarity="displayRarity"
      :size="iconSize"
      class="slot-icon"
    />

    <div
      v-if="!useTeleport"
      class="detail-popover detail-popover--inline"
      role="tooltip"
      @click.stop
    >
      <ItemDetailCard
        :cell-class="cellClass"
        :detail="detail"
        :display-rarity="displayRarity"
      >
        <template v-if="$slots.detail" #detail>
          <slot name="detail" />
        </template>
        <template v-if="$slots.actions" #actions>
          <slot name="actions" />
        </template>
      </ItemDetailCard>
    </div>
  </div>

  <Teleport to="body">
    <div
      v-if="useTeleport && tipVisible"
      ref="tipEl"
      class="detail-popover detail-popover--fixed"
      role="tooltip"
      :style="{ top: `${tipPos.top}px`, left: `${tipPos.left}px` }"
      @mouseenter="onTipEnter"
      @mouseleave="onTipLeave"
      @click.stop
    >
      <ItemDetailCard
        :cell-class="cellClass"
        :detail="detail"
        :display-rarity="displayRarity"
      >
        <template v-if="$slots.detail" #detail>
          <slot name="detail" />
        </template>
        <template v-if="$slots.actions" #actions>
          <slot name="actions" />
        </template>
      </ItemDetailCard>
    </div>
  </Teleport>
  </div>
</template>

<style scoped>
.item-slot-root {
  display: contents;
}

.item-slot {
  position: relative;
  display: flex;
  z-index: 1;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin: 0;
  padding: 0;
  border-radius: 12px;
  cursor: pointer;
  outline: none;
  box-sizing: border-box;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.item-slot.icon-sm {
  width: 48px;
  height: 48px;
}

.item-slot.icon-md {
  width: 64px;
  height: 64px;
}

.item-slot.icon-lg {
  width: 80px;
  height: 80px;
}

.slot-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
}

.detail-popover--inline {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  z-index: 200;
  width: max-content;
  max-width: min(280px, 90vw);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 0.15s ease,
    visibility 0.15s ease,
    transform 0.15s ease;
}

.place-above .detail-popover--inline {
  bottom: calc(100% + 8px);
  transform: translateX(-50%) translateY(4px);
}

.place-below .detail-popover--inline {
  top: calc(100% + 8px);
  transform: translateX(-50%) translateY(-4px);
}

.item-slot:not(.use-teleport):hover,
.item-slot:not(.use-teleport):focus-within {
  z-index: 300;
}

.item-slot:not(.use-teleport):hover .detail-popover--inline,
.item-slot:not(.use-teleport):focus-within .detail-popover--inline {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}

.item-slot:not(.use-teleport):hover.place-above .detail-popover--inline,
.item-slot:not(.use-teleport):focus-within.place-above .detail-popover--inline {
  transform: translateX(-50%) translateY(0);
}

.item-slot:not(.use-teleport):hover.place-below .detail-popover--inline,
.item-slot:not(.use-teleport):focus-within.place-below .detail-popover--inline {
  transform: translateX(-50%) translateY(0);
}

.detail-popover--fixed {
  position: fixed;
  z-index: 1100;
  width: max-content;
  max-width: min(280px, calc(100vw - 16px));
  pointer-events: auto;
}
</style>
