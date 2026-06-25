<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  WORLD_HOTSPOTS,
  WORLD_MAP_BG,
  WORLD_SCENE_BG_POSITION,
} from '../utils/worldAssets.js'
import { useGameNotify } from '../composables/useGameNotify.js'

const router = useRouter()
const notify = useGameNotify()

const hotspots = computed(() =>
  WORLD_HOTSPOTS.map((h) => ({
    ...h,
    disabled: !!h.reserved,
  }))
)

async function onHotspot(h) {
  if (h.reserved || h.disabled) {
    notify.info(`${h.label} 尚未开放，敬请期待`)
    return
  }
  if (!h.route) return
  try {
    await router.push(h.route)
  } catch {
    /* ignore */
  }
}
</script>

<template>
  <div class="page-world">
    <div
      class="world-scene"
      :style="{
        backgroundImage: `url(${WORLD_MAP_BG})`,
        backgroundPosition: WORLD_SCENE_BG_POSITION,
      }"
    >
      <div class="world-scrim" />
      <p class="world-title">修仙界</p>
      <p class="world-hint">点击地标前往各处 · 灰点为预留扩展</p>

      <button
        v-for="h in hotspots"
        :key="h.id"
        type="button"
        class="hotspot"
        :class="{ reserved: h.reserved, disabled: h.disabled }"
        :style="{
          left: `${h.left}%`,
          top: `${h.top}%`,
          width: `${h.width}%`,
          height: `${h.height}%`,
        }"
        :title="h.reserved ? `${h.label}（未开放）` : h.label"
        @click="onHotspot(h)"
      >
        <span class="hotspot-label">{{ h.label }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.page-world {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-top: 3.25rem;
}
.world-scene {
  position: relative;
  flex: 1;
  min-height: 0;
  background-size: cover;
  background-repeat: no-repeat;
  overflow: hidden;
}
.world-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(8, 12, 24, 0.25) 0%,
    rgba(8, 12, 24, 0.08) 45%,
    rgba(8, 12, 24, 0.35) 100%
  );
  pointer-events: none;
}
.world-title {
  position: absolute;
  top: 12%;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  font-size: 1.35rem;
  letter-spacing: 0.35em;
  text-indent: 0.35em;
  color: #f0e6c8;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.6);
  pointer-events: none;
  z-index: 2;
}
.world-hint {
  position: absolute;
  top: calc(12% + 2rem);
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  font-size: 0.78rem;
  color: rgba(200, 210, 230, 0.75);
  pointer-events: none;
  z-index: 2;
}
.hotspot {
  position: absolute;
  margin: 0;
  padding: 0;
  border: 1px solid rgba(201, 162, 39, 0.55);
  border-radius: 8px;
  background: rgba(201, 162, 39, 0.12);
  cursor: pointer;
  z-index: 3;
  transition:
    background 0.2s,
    border-color 0.2s,
    box-shadow 0.2s;
}
.hotspot:hover:not(.disabled) {
  background: rgba(201, 162, 39, 0.28);
  border-color: #e8c547;
  box-shadow: 0 0 14px rgba(201, 162, 39, 0.35);
}
.hotspot.reserved,
.hotspot.disabled {
  border-color: rgba(120, 130, 150, 0.4);
  background: rgba(60, 70, 90, 0.2);
  cursor: not-allowed;
}
.hotspot-label {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 4px);
  transform: translateX(-50%);
  padding: 0.12rem 0.4rem;
  border-radius: 4px;
  background: rgba(8, 12, 24, 0.82);
  color: #e8c547;
  font-size: 0.68rem;
  white-space: nowrap;
  pointer-events: none;
  line-height: 1.2;
}
.hotspot.reserved .hotspot-label {
  color: #888;
}
</style>
