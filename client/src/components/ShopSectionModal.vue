<script setup>
import { provide, computed } from 'vue'

const props = defineProps({
  show: Boolean,
  title: { type: String, default: '' },
  hint: { type: String, default: '' },
  headerImage: { type: String, default: '' },
  /** default | wide | xlarge */
  size: { type: String, default: 'default' },
  /** 头图半透明（交易会地摊/交易所） */
  bannerBlend: { type: Boolean, default: false },
})

const emit = defineEmits(['close'])

const hasBanner = computed(() => !!props.headerImage)

/** 弹窗内道具格详情挂到 body，避免被滚动区裁切 */
provide('itemSlotTeleportDetail', true)
</script>

<template>
  <Transition name="fade">
    <div v-if="show" class="backdrop" @click.self="emit('close')">
      <div
        class="panel"
        :class="{
          'panel--banner': hasBanner,
          'panel--wide': hasBanner || size === 'wide',
          'panel--xlarge': size === 'xlarge',
        }"
        role="dialog"
        :aria-label="title"
      >
        <div v-if="!hasBanner" class="panel-frame" aria-hidden="true" />

        <template v-if="hasBanner">
          <div class="banner-wrap">
            <img
              class="head-banner"
              :class="{ 'head-banner--blend': bannerBlend }"
              :src="headerImage"
              alt=""
            />
            <button type="button" class="x x--banner" aria-label="关闭" @click="emit('close')">
              ×
            </button>
          </div>
          <header class="panel-head panel-head--below-banner">
            <div class="head-text">
              <h3>{{ title }}</h3>
              <p v-if="hint" class="hint">{{ hint }}</p>
            </div>
          </header>
        </template>

        <header v-else class="panel-head">
          <div class="head-ornament" aria-hidden="true" />
          <div class="head-text">
            <h3>{{ title }}</h3>
            <p v-if="hint" class="hint">{{ hint }}</p>
          </div>
          <button type="button" class="x" aria-label="关闭" @click="emit('close')">×</button>
        </header>

        <div class="panel-scroll-wrap">
          <div v-if="hasBanner" class="panel-frame panel-frame--body" aria-hidden="true" />
          <div class="panel-scroll xiuxian-scroll">
            <div class="panel-body">
              <slot />
            </div>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  background: rgba(8, 10, 22, 0.72);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.panel {
  position: relative;
  width: 100%;
  max-width: 620px;
  max-height: min(90vh, 800px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 14px;
  background: linear-gradient(165deg, #1a2238 0%, #12182a 48%, #0f1424 100%);
  border: 1px solid rgba(201, 162, 39, 0.42);
  box-shadow:
    0 0 0 1px rgba(255, 255, 255, 0.04) inset,
    0 16px 48px rgba(0, 0, 0, 0.55),
    0 0 32px rgba(201, 162, 39, 0.08);
}

.panel--wide {
  max-width: min(94vw, 820px);
  width: min(94vw, 820px);
}

.panel--xlarge {
  max-width: min(96vw, 920px);
  width: min(96vw, 920px);
}

.panel--banner {
  border-radius: 12px;
}

.panel-frame {
  position: absolute;
  inset: 6px;
  border-radius: 10px;
  border: 1px solid rgba(201, 162, 39, 0.12);
  pointer-events: none;
  z-index: 1;
}

.panel-frame--body {
  inset: 0;
  border-radius: 0;
  border: none;
  border-top: 1px solid rgba(201, 162, 39, 0.1);
}

.banner-wrap {
  position: relative;
  flex-shrink: 0;
  width: 100%;
  margin: 0;
  padding: 0;
  line-height: 0;
  overflow: hidden;
}

.head-banner {
  display: block;
  width: 100%;
  height: auto;
  min-height: 140px;
  max-height: 220px;
  object-fit: cover;
  object-position: center;
  vertical-align: top;
}

.head-banner--blend {
  opacity: 0.72;
}

.x--banner {
  position: absolute;
  top: 0.65rem;
  right: 0.65rem;
  z-index: 3;
}

.panel-head--below-banner {
  padding: 0.75rem 1.25rem 0.8rem;
  border-bottom: 1px solid rgba(201, 162, 39, 0.22);
  background: linear-gradient(
    180deg,
    rgba(32, 42, 68, 0.95) 0%,
    rgba(22, 30, 52, 0.88) 100%
  );
}

.panel-head {
  position: relative;
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 1rem 1.25rem 0.95rem;
  background: linear-gradient(
    180deg,
    rgba(32, 42, 68, 0.95) 0%,
    rgba(22, 30, 52, 0.88) 100%
  );
  border-bottom: 1px solid rgba(201, 162, 39, 0.22);
}

.head-ornament {
  position: absolute;
  left: 50%;
  top: 0;
  transform: translateX(-50%);
  width: 5rem;
  height: 3px;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(232, 200, 74, 0.85) 20%,
    rgba(201, 162, 39, 1) 50%,
    rgba(232, 200, 74, 0.85) 80%,
    transparent
  );
  border-radius: 0 0 4px 4px;
}

.head-text {
  min-width: 0;
  flex: 1;
  padding-top: 0.15rem;
}

.panel-head h3 {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 600;
  color: #f0e6c8;
  letter-spacing: 0.06em;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.5);
}

.hint {
  margin: 0.4rem 0 0;
  font-size: 0.82rem;
  color: rgba(200, 200, 210, 0.65);
  line-height: 1.45;
}

.panel-scroll-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.panel-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-gutter: stable;
}

.panel-body {
  padding: 1rem 1.25rem 1.25rem;
}

.x {
  flex-shrink: 0;
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid rgba(201, 162, 39, 0.35);
  background: rgba(12, 14, 28, 0.55);
  color: #c9a227;
  font-size: 1.35rem;
  line-height: 1;
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s,
    color 0.15s;
}

.x:hover {
  background: rgba(201, 162, 39, 0.15);
  border-color: rgba(232, 200, 74, 0.6);
  color: #f0e6c8;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.22s ease;
}

.fade-enter-active .panel,
.fade-leave-active .panel {
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.fade-enter-from .panel,
.fade-leave-to .panel {
  transform: translateY(10px) scale(0.98);
  opacity: 0;
}
</style>
