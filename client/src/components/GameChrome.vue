<script setup>
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user.js'
import { useGameBgm } from '../composables/useGameBgm.js'
import PlayerHud from './PlayerHud.vue'

const props = defineProps({
  showBack: { type: Boolean, default: false },
})

const router = useRouter()
const user = useUserStore()
const bgm = useGameBgm()

async function goWorld() {
  if (router.currentRoute.value.name === 'world') return
  try {
    await router.push('/world')
  } catch {
    /* ignore */
  }
}

async function onLogout() {
  await user.logout()
  router.push('/login')
}
</script>

<template>
  <div class="game-chrome">
    <div class="chrome-left">
      <button v-if="showBack" type="button" class="back-btn" @click="goWorld">← 世界</button>
      <PlayerHud />
    </div>
    <div class="chrome-right">
      <span class="stones">{{ user.user?.spiritStones ?? 0 }} 灵石</span>
      <button
        type="button"
        class="bgm-btn"
        :title="bgm.enabled ? '关闭背景音乐' : '开启背景音乐'"
        @click="bgm.setEnabled(!bgm.enabled)"
      >
        {{ bgm.enabled ? '♪' : '♪×' }}
      </button>
      <button type="button" class="logout-btn" @click="onLogout">退出</button>
    </div>
  </div>
</template>

<style scoped>
.game-chrome {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 200;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.45rem 0.65rem;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(8, 12, 24, 0.82) 0%, rgba(8, 12, 24, 0.35) 70%, transparent 100%);
}
.game-chrome > * {
  pointer-events: auto;
}
.chrome-left {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  min-width: 0;
}
.chrome-right {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-shrink: 0;
}
.back-btn {
  padding: 0.35rem 0.65rem;
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 8px;
  background: rgba(15, 22, 40, 0.85);
  color: #e8c547;
  font-size: 0.82rem;
  cursor: pointer;
}
.back-btn:hover {
  border-color: #c9a227;
  background: rgba(201, 162, 39, 0.15);
}
.stones {
  font-size: 0.78rem;
  color: #c9a227;
  white-space: nowrap;
}
.bgm-btn,
.logout-btn {
  padding: 0.3rem 0.5rem;
  border: 1px solid #3d5a80;
  border-radius: 6px;
  background: rgba(15, 22, 40, 0.85);
  color: #c9a227;
  font-size: 0.78rem;
  cursor: pointer;
}
.logout-btn {
  color: #888;
}
.logout-btn:hover {
  color: #ccc;
}
</style>
