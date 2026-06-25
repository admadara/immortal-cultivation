<script setup>
import { computed, ref, watch } from 'vue'
import { resolvePortraitAsset } from '../utils/gameAssets.js'

const props = defineProps({
  portrait: { type: String, default: '青' },
  size: { type: String, default: 'md' },
  variant: { type: String, default: 'ally' },
  alt: { type: String, default: '' },
})

const asset = computed(() => resolvePortraitAsset(props.portrait))
const label = computed(() => asset.value.label)
const imgFailed = ref(false)

watch(
  () => asset.value.src,
  () => {
    imgFailed.value = false
  }
)

function onImgError() {
  imgFailed.value = true
}
</script>

<template>
  <span
    class="portrait-avatar"
    :class="[`size-${size}`, `variant-${variant}`, { 'has-img': asset.src && !imgFailed }]"
    role="img"
    :aria-label="alt || label"
  >
    <img
      v-if="asset.src && !imgFailed"
      class="portrait-img"
      :src="asset.src"
      alt=""
      loading="lazy"
      decoding="async"
      @error="onImgError"
    />
    <span v-else class="portrait-fallback">{{ label }}</span>
  </span>
</template>

<style scoped>
.portrait-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  background: linear-gradient(145deg, #3d5a80, #1a2a44);
}

.portrait-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.portrait-fallback {
  font-weight: 700;
  color: #f0e6c8;
  line-height: 1;
}

.size-sm {
  width: 40px;
  height: 40px;
}
.size-sm .portrait-fallback {
  font-size: 1rem;
}

.size-md {
  width: 48px;
  height: 48px;
}
.size-md .portrait-fallback {
  font-size: 1.2rem;
}

.size-lg {
  width: 64px;
  height: 64px;
}
.size-lg .portrait-fallback {
  font-size: 1.45rem;
}

.size-combat {
  width: 52px;
  height: 52px;
}
.size-combat .portrait-fallback {
  font-size: 1.35rem;
  color: #1a1a1a;
}

.variant-ally {
  background: linear-gradient(145deg, #7fdbca, #3d8a7a);
  box-shadow: 0 0 10px rgba(127, 219, 202, 0.3);
}

.variant-foe {
  background: linear-gradient(145deg, #e94560, #8b2030);
  box-shadow: 0 0 10px rgba(233, 69, 96, 0.3);
}

.variant-pet {
  background: linear-gradient(145deg, #9b59b6, #5a2d72);
  box-shadow: 0 0 10px rgba(155, 89, 182, 0.25);
}

.variant-player {
  background: linear-gradient(145deg, #3d5a80, #1a2a44);
}

.variant-ally .portrait-fallback,
.variant-player .portrait-fallback {
  color: #f0e6c8;
}
</style>
