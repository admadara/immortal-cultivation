<script setup>
import { ref, computed } from 'vue'
import { resolveRealmBanner } from '../utils/gameAssets.js'

const props = defineProps({
  realm: { type: Object, required: true },
  spot: { type: Object, required: true },
  exploring: { type: Boolean, default: false },
})

const emit = defineEmits(['explore'])

const hover = ref(false)
const tooltipBelow = computed(() => (props.spot.top ?? 0) < 24)
const bannerUrl = computed(() => resolveRealmBanner(props.realm.id))
const bannerOk = ref(!!bannerUrl.value)

function onBannerError() {
  bannerOk.value = false
}

function onClick() {
  if (!props.realm.canEnter || props.exploring) return
  emit('explore', props.realm.id)
}
</script>

<template>
  <div
    class="realm-spot-wrap"
    :style="{
      left: `${spot.left}%`,
      top: `${spot.top}%`,
      width: `${spot.width}%`,
      height: `${spot.height}%`,
    }"
    @mouseenter="hover = true"
    @mouseleave="hover = false"
  >
    <button
      type="button"
      class="realm-spot"
      :class="{
        locked: !realm.canEnter,
        exploring,
        hover,
      }"
      :disabled="!realm.canEnter || exploring"
      :aria-label="realm.name"
      @click="onClick"
    >
      <img
        v-if="bannerOk && bannerUrl"
        class="spot-thumb"
        :src="bannerUrl"
        alt=""
        @error="onBannerError"
      />
      <span class="spot-pin" aria-hidden="true">境</span>
      <span class="spot-label">{{ realm.name }}</span>
    </button>

    <Transition name="tip-fade">
      <div v-if="hover" class="realm-tooltip" :class="{ below: tooltipBelow }" role="tooltip">
        <div
          v-if="bannerOk && bannerUrl"
          class="tip-banner"
          :style="{ backgroundImage: `url(${bannerUrl})` }"
        />
        <div class="tip-body">
          <h4>{{ realm.name }}</h4>
          <p v-if="realm.desc" class="tip-desc">{{ realm.desc }}</p>
          <dl class="tip-meta">
            <div><dt>境界</dt><dd>{{ realm.minPlayerRealm }}</dd></div>
            <div><dt>体力</dt><dd>{{ realm.staminaCost }}</dd></div>
            <div>
              <dt>灵石</dt>
              <dd>{{ realm.spiritStoneRange.min }}～{{ realm.spiritStoneRange.max }}</dd>
            </div>
            <div>
              <dt>掉落</dt>
              <dd>{{ realm.lootRolls.min }}～{{ realm.lootRolls.max }} 件 · 池 {{ realm.lootPoolSize }}</dd>
            </div>
          </dl>
          <p class="tip-action">
            {{
              exploring
                ? '进入中…'
                : realm.canEnter
                  ? '点击进入探索'
                  : '境界不足'
            }}
          </p>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.realm-spot-wrap {
  position: absolute;
  z-index: 2;
}

.realm-spot {
  position: relative;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  background: rgba(127, 219, 202, 0.12);
  cursor: pointer;
  overflow: visible;
  transition:
    border-color 0.2s,
    box-shadow 0.2s,
    background 0.2s;
}

.realm-spot:hover:not(:disabled),
.realm-spot.hover {
  border-color: rgba(201, 162, 39, 0.75);
  background: rgba(201, 162, 39, 0.15);
  box-shadow: 0 0 20px rgba(201, 162, 39, 0.35);
}

.realm-spot.locked {
  opacity: 0.55;
  cursor: not-allowed;
}

.realm-spot.exploring {
  animation: pulse 1s ease infinite;
}

@keyframes pulse {
  50% {
    box-shadow: 0 0 16px rgba(127, 219, 202, 0.5);
  }
}

.spot-thumb {
  position: absolute;
  inset: 8%;
  width: 84%;
  height: 72%;
  object-fit: cover;
  border-radius: 50%;
  opacity: 0.5;
  pointer-events: none;
}

.realm-spot:hover .spot-thumb {
  opacity: 0.85;
}

.spot-pin {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -55%);
  font-size: 0.7rem;
  font-weight: 800;
  color: #e8f5f0;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
  pointer-events: none;
}

.spot-label {
  position: absolute;
  left: 50%;
  bottom: -4px;
  transform: translateX(-50%);
  padding: 0.12rem 0.4rem;
  font-size: 0.62rem;
  font-weight: 600;
  color: #e8f5f0;
  background: rgba(12, 20, 18, 0.82);
  border: 1px solid rgba(127, 219, 202, 0.45);
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
}

.realm-tooltip {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 8px);
  transform: translateX(-50%);
  z-index: 30;
  width: min(280px, 42vw);
  pointer-events: none;
  background: linear-gradient(165deg, #1a2238, #0f1424);
  border: 1px solid rgba(201, 162, 39, 0.5);
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
}

.realm-tooltip.below {
  bottom: auto;
  top: calc(100% + 8px);
}

.tip-banner {
  height: 72px;
  background-size: cover;
  background-position: center 30%;
}

.tip-body {
  padding: 0.65rem 0.75rem 0.7rem;
}

.tip-body h4 {
  margin: 0 0 0.35rem;
  color: #f0e6c8;
  font-size: 0.95rem;
}

.tip-desc {
  margin: 0 0 0.5rem;
  font-size: 0.75rem;
  color: #aaa;
  line-height: 1.4;
}

.tip-meta {
  margin: 0;
  display: grid;
  gap: 0.25rem;
  font-size: 0.72rem;
}

.tip-meta div {
  display: flex;
  gap: 0.35rem;
}

.tip-meta dt {
  color: #888;
  min-width: 2.2rem;
}

.tip-meta dd {
  margin: 0;
  color: #ccc;
}

.tip-action {
  margin: 0.5rem 0 0;
  font-size: 0.72rem;
  color: #7fdbca;
  text-align: center;
}

.tip-fade-enter-active,
.tip-fade-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.tip-fade-enter-from,
.tip-fade-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(4px);
}
</style>
