<script setup>
import { computed, ref, watch } from 'vue'
import { resolveItemIconKind, RARITY_RING } from '../utils/itemIcon.js'
import { resolveItemIconAsset } from '../utils/gameAssets.js'
import ItemIconGlyph from './ItemIconGlyph.vue'

const props = defineProps({
  item: { type: Object, default: null },
  kind: { type: String, default: '' },
  rarity: { type: String, default: '平凡' },
  size: { type: String, default: 'md' },
  /** 强制 SVG，便于对比或缺图时调试 */
  forceSvg: { type: Boolean, default: false },
})

const iconKind = computed(() => props.kind || resolveItemIconKind(props.item))
const asset = computed(() => resolveItemIconAsset(props.item, props.kind))
const ringColor = computed(() => RARITY_RING[props.rarity] || RARITY_RING[props.item?.rarity] || '#8a8a96')

const usePng = ref(false)
const pngFailed = ref(false)

watch(
  () => [asset.value.src, props.forceSvg],
  () => {
    pngFailed.value = false
    usePng.value = !props.forceSvg && asset.value.mode === 'png' && !!asset.value.src
  },
  { immediate: true }
)

function onImgError() {
  pngFailed.value = true
  usePng.value = false
}
</script>

<template>
  <div
    class="item-icon"
    :class="[`size-${size}`, `kind-${iconKind}`, { 'mode-png': usePng && !pngFailed }]"
    :style="{ '--ring': ringColor }"
    role="img"
    :aria-label="item?.name || '道具'"
  >
    <img
      v-if="usePng && !pngFailed"
      class="glyph-img"
      :src="asset.src"
      alt=""
      loading="lazy"
      decoding="async"
      @error="onImgError"
    />
    <ItemIconGlyph v-else :icon-kind="iconKind" />
  </div>
</template>

<style scoped>
.item-icon {
  --glyph: #e8d5a3;
  flex-shrink: 0;
  border-radius: 12px;
  background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.08), transparent 55%),
    linear-gradient(145deg, rgba(30, 40, 70, 0.9), rgba(15, 18, 35, 0.95));
  border: 2px solid var(--ring);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.3), 0 4px 12px rgba(0, 0, 0, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--glyph);
  overflow: hidden;
}

.item-icon.mode-png {
  background: radial-gradient(circle at 35% 25%, rgba(255, 248, 220, 0.12), transparent 50%),
    linear-gradient(160deg, rgba(35, 45, 75, 0.95), rgba(12, 14, 28, 0.98));
}

.glyph-img {
  width: 88%;
  height: 88%;
  object-fit: contain;
  display: block;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35));
  pointer-events: none;
}

.size-sm {
  width: 40px;
  height: 40px;
  border-radius: 8px;
}
.size-md {
  width: 56px;
  height: 56px;
}
.size-lg {
  width: 72px;
  height: 72px;
  border-radius: 14px;
}

.kind-herb-金 {
  --glyph: #e8d48a;
}
.kind-herb-木 {
  --glyph: #7fdbca;
}
.kind-herb-水 {
  --glyph: #6eb5ff;
}
.kind-herb-火 {
  --glyph: #ff9a6b;
}
.kind-herb-土 {
  --glyph: #c4a574;
}
.kind-herb-阴 {
  --glyph: #b8a8d8;
}
.kind-herb-阳 {
  --glyph: #ffe08a;
}
.kind-cauldron {
  --glyph: #b87333;
}
.kind-fire {
  --glyph: #ff7043;
}
.kind-pill {
  --glyph: #f0d060;
}
.kind-pill-waste {
  --glyph: #888;
}
</style>
