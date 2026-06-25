<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useUserStore } from '../stores/user.js'
import PersonalProfilePanel from './PersonalProfilePanel.vue'
import PortraitAvatar from './PortraitAvatar.vue'

defineProps({
  inHeader: { type: Boolean, default: false },
})

const route = useRoute()
const user = useUserStore()
const detailOpen = ref(false)

watch(
  () => route.path,
  () => {
    detailOpen.value = false
  }
)

const vitals = computed(() => user.user?.vitals ?? { hp: 0, mp: 0, maxHp: 1, maxMp: 1 })
const hpPct = computed(() =>
  Math.min(100, Math.round((vitals.value.hp / Math.max(1, vitals.value.maxHp)) * 100))
)
const mpPct = computed(() =>
  Math.min(100, Math.round((vitals.value.mp / Math.max(1, vitals.value.maxMp)) * 100))
)
const portrait = computed(() => user.user?.portrait ?? '青')
const realmShort = computed(() => {
  const c = user.user?.cultivation
  if (!c) return ''
  const order = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫']
  return `${order[c.realmId] ?? '练气'}${c.layer}层`
})

function toggleDetail() {
  detailOpen.value = !detailOpen.value
}

function onDocKey(e) {
  if (e.key === 'Escape') detailOpen.value = false
}

onMounted(() => document.addEventListener('keydown', onDocKey))
onUnmounted(() => document.removeEventListener('keydown', onDocKey))
</script>

<template>
  <div class="player-hud-root" :class="{ 'in-header': inHeader }">
    <div class="hud-panel">
      <div class="player-hud">
        <button
          type="button"
          class="avatar-btn"
          :aria-expanded="detailOpen"
          aria-haspopup="dialog"
          :title="`${user.user?.username ?? '道友'} · 点击查看属性`"
          @click="toggleDetail"
        >
          <PortraitAvatar class="avatar" :portrait="portrait" size="md" variant="player" />
          <span v-if="realmShort" class="realm-badge">{{ realmShort }}</span>
        </button>
        <div class="bars" aria-hidden="true">
          <div
            class="bar hp"
            role="progressbar"
            :aria-valuenow="vitals.hp"
            :aria-valuemax="vitals.maxHp"
            title="气血"
          >
            <div class="fill" :style="{ width: `${hpPct}%` }" />
          </div>
          <div
            class="bar mp"
            role="progressbar"
            :aria-valuenow="vitals.mp"
            :aria-valuemax="vitals.maxMp"
            title="灵力"
          >
            <div class="fill" :style="{ width: `${mpPct}%` }" />
          </div>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="pop">
        <div v-if="detailOpen" class="detail-layer">
          <button type="button" class="detail-backdrop" aria-label="关闭属性" @click="detailOpen = false" />
          <div class="detail-pop" role="dialog" aria-label="角色属性" @click.stop>
            <button type="button" class="detail-close" aria-label="关闭" @click="detailOpen = false">×</button>
            <PersonalProfilePanel @open-warehouse="detailOpen = false" />
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.player-hud-root {
  flex-shrink: 0;
}

.player-hud-root.in-header {
  position: relative;
  z-index: 2;
}

.hud-panel {
  padding: 0.3rem 0.45rem;
  border-radius: 10px;
  background: rgba(12, 16, 32, 0.96);
  border: 1px solid rgba(201, 162, 39, 0.35);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.45);
}

.player-hud {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.bars {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  width: 72px;
}

.bar {
  height: 7px;
  background: rgba(8, 12, 24, 0.85);
  border: 1px solid rgba(0, 0, 0, 0.45);
  border-radius: 4px;
  overflow: hidden;
}

.bar .fill {
  height: 100%;
  transition: width 0.25s ease;
}

.bar.hp .fill {
  background: linear-gradient(90deg, #6b2020, #e05050);
}

.bar.mp .fill {
  background: linear-gradient(90deg, #1e3a6e, #4a9fd4);
}

.avatar-btn {
  position: relative;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 2px solid rgba(201, 162, 39, 0.65);
  border-radius: 50%;
  background: linear-gradient(145deg, #3d5a80, #1a2a44);
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
  transition:
    border-color 0.15s,
    transform 0.15s;
}

.avatar-btn:hover {
  border-color: #c9a227;
  transform: scale(1.03);
}

.avatar-btn[aria-expanded='true'] {
  border-color: #e8c547;
  box-shadow: 0 0 12px rgba(201, 162, 39, 0.45);
}

.avatar {
  width: 100%;
  height: 100%;
}

.realm-badge {
  position: absolute;
  right: -2px;
  bottom: -4px;
  padding: 0 4px;
  font-size: 0.5rem;
  line-height: 1.35;
  color: #1a1a1a;
  background: #c9a227;
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
}
</style>

<style>
/* Teleport 到 body，不能 scoped */
.detail-layer {
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  padding: 4.5rem 0 0 0.75rem;
  pointer-events: none;
}

.detail-backdrop {
  position: fixed;
  inset: 0;
  z-index: 0;
  border: none;
  background: rgba(0, 0, 0, 0.35);
  cursor: default;
  pointer-events: auto;
}

.detail-pop {
  position: relative;
  z-index: 1;
  min-width: 300px;
  max-width: min(380px, calc(100vw - 2rem));
  pointer-events: auto;
}

.detail-pop .profile-panel {
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.55);
}

.detail-close {
  position: absolute;
  top: 0.35rem;
  right: 0.4rem;
  z-index: 2;
  border: none;
  background: transparent;
  color: #c9a227;
  font-size: 1.25rem;
  cursor: pointer;
}

.pop-enter-active,
.pop-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

@media (max-width: 720px) {
  .detail-layer {
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
}
</style>
