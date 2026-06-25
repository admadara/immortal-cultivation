<script setup>
import { computed } from 'vue'
import { resolveTowerFloorBackground } from '../../utils/towerAssets.js'

const props = defineProps({
  floorView: { type: Object, default: null },
  tower: { type: Object, default: null },
  staminaText: { type: String, default: '' },
})

const floorBg = computed(() =>
  props.floorView?.background
    ? resolveTowerFloorBackground(props.floorView.background)
    : null
)

const progressPct = computed(() => {
  const cur = props.floorView?.floor ?? 1
  const total = props.floorView?.floorCount ?? props.tower?.floorCount ?? 5
  return Math.round((cur / total) * 100)
})
</script>

<template>
  <aside v-if="floorView" class="tower-side" :style="floorBg ? { '--floor-accent': 'url(' + floorBg + ')' } : undefined">
    <h2 class="floor-title">{{ floorView.name }}</h2>
    <div class="progress-bar" role="progressbar" :aria-valuenow="progressPct" aria-valuemin="0" aria-valuemax="100">
      <div class="progress-fill" :style="{ width: `${progressPct}%` }" />
      <span class="progress-label">第 {{ floorView.floor }} / {{ floorView.floorCount }} 层</span>
    </div>
    <p v-if="floorView.objective" class="objective">
      <span class="label">目标</span>{{ floorView.objective }}
    </p>
    <p v-if="floorView.lore" class="lore">{{ floorView.lore }}</p>
    <p v-if="floorView.floorRetriesMax" class="retries">
      本层再战
      <strong>{{ floorView.retriesRemaining ?? 0 }}</strong>
      / {{ floorView.floorRetriesMax }} 次
    </p>
    <p v-if="floorView.fallbackFloor && floorView.fallbackFloor < floorView.floor" class="checkpoint">
      战败退路：可退至第 {{ floorView.fallbackFloor }} 层起点
    </p>
    <p v-if="staminaText" class="stamina">体力 {{ staminaText }}</p>
  </aside>
</template>

<style scoped>
.tower-side {
  width: 100%;
  max-width: 280px;
  padding: 0.85rem 1rem;
  border-radius: 10px;
  background: rgba(12, 16, 28, 0.82);
  border: 1px solid rgba(201, 162, 39, 0.35);
  box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.35);
}
.floor-title {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
  color: #e8c547;
  letter-spacing: 0.08em;
}
.progress-bar {
  position: relative;
  height: 1.25rem;
  margin-bottom: 0.65rem;
  border-radius: 6px;
  background: rgba(30, 40, 60, 0.9);
  overflow: hidden;
}
.progress-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: linear-gradient(90deg, #4a3520, #c9a227);
  transition: width 0.35s ease;
}
.progress-label {
  position: relative;
  z-index: 1;
  display: block;
  text-align: center;
  font-size: 0.72rem;
  line-height: 1.25rem;
  color: #f0e6c8;
}
.objective {
  margin: 0 0 0.5rem;
  font-size: 0.8rem;
  color: #cce8e0;
  line-height: 1.45;
}
.objective .label {
  display: inline-block;
  margin-right: 0.35rem;
  padding: 0.05rem 0.35rem;
  border-radius: 4px;
  background: rgba(127, 219, 202, 0.15);
  color: #7fdbca;
  font-size: 0.72rem;
}
.lore {
  margin: 0;
  font-size: 0.75rem;
  color: #999;
  line-height: 1.5;
}
.retries {
  margin: 0.45rem 0 0;
  font-size: 0.78rem;
  color: #e8c080;
}
.retries strong {
  color: #f0e6c8;
  font-size: 0.95rem;
}
.checkpoint {
  margin: 0.35rem 0 0;
  font-size: 0.72rem;
  color: #b8a060;
}
.stamina {
  margin: 0.45rem 0 0;
  font-size: 0.75rem;
  color: #7fdbca;
}
</style>
