<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  src: { type: String, default: '' },
  label: { type: String, default: '' },
})

const showImg = ref(!!props.src)
const failed = ref(false)

watch(
  () => props.src,
  (s) => {
    failed.value = false
    showImg.value = !!s
  },
  { immediate: true }
)

function onError() {
  failed.value = true
  showImg.value = false
}
</script>

<template>
  <span class="nav-icon" aria-hidden="true">
    <img v-if="showImg && !failed" :src="src" alt="" @error="onError" />
    <span v-else class="nav-fallback">{{ label.charAt(0) }}</span>
  </span>
</template>

<style scoped>
.nav-icon {
  width: 1.15rem;
  height: 1.15rem;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.nav-icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.4));
}
.nav-fallback {
  font-size: 0.7rem;
  font-weight: 700;
  color: #c9a227;
  line-height: 1;
}
</style>
