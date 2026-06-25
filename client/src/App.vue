<script setup>
import { onMounted, onUnmounted, computed, watch, provide } from 'vue'
import { useRoute } from 'vue-router'
import { useUserStore } from './stores/user.js'
import { ROUTE_BGM } from './utils/bgmAssets.js'
import { useGameBgm } from './composables/useGameBgm.js'
import GameChatPanel from './components/GameChatPanel.vue'
import GameChrome from './components/GameChrome.vue'
import GameToastStack from './components/GameToastStack.vue'
import { useGameNotify } from './composables/useGameNotify.js'
import { provideGameConfirm } from './composables/useGameConfirm.js'
import GameConfirmModal from './components/GameConfirmModal.vue'
import { useInventoryShortcut } from './composables/useInventoryShortcut.js'

const gameNotify = useGameNotify()
const gameConfirm = provideGameConfirm()
provide('gameNotify', gameNotify)
const route = useRoute()
const user = useUserStore()
const bgm = useGameBgm()

const isAuthPage = computed(() => route.name === 'splash' || route.name === 'login')
const isScenePage = computed(() =>
  ['world', 'home', 'shop', 'market-fair', 'secret-realm', 'sect', 'demon-tower'].includes(
    route.name
  )
)
const showChrome = computed(() => user.isLoggedIn && !isAuthPage.value && isScenePage.value)
const chromeShowBack = computed(() => route.name !== 'world')
const inventoryShortcutEnabled = computed(() => user.isLoggedIn && !isAuthPage.value)
const { onKeydown: onInventoryKeydown } = useInventoryShortcut({
  enabled: inventoryShortcutEnabled,
})

onMounted(() => {
  user.restore()
  document.addEventListener('keydown', onInventoryKeydown)
})
onUnmounted(() => document.removeEventListener('keydown', onInventoryKeydown))

watch(
  () => [user.isLoggedIn, route.name],
  ([loggedIn, name]) => {
    if (name === 'splash') {
      bgm.stopAll()
      return
    }
    if (name === 'login') {
      bgm.setRoute('login')
      return
    }
    if (!loggedIn) {
      bgm.stopAll()
      return
    }
    bgm.setRoute(ROUTE_BGM[name] ?? null)
  },
  { immediate: true }
)
</script>

<template>
  <div class="app-shell">
    <GameChrome v-if="showChrome" :show-back="chromeShowBack" />
    <main
      class="main xiuxian-scroll"
      :class="{ 'main--scene': isScenePage, 'main--auth': isAuthPage }"
    >
      <RouterView v-slot="{ Component, route: r }">
        <Transition name="game-enter" mode="out-in">
          <component :is="Component" :key="r.path" />
        </Transition>
      </RouterView>
    </main>
    <GameToastStack v-if="user.isLoggedIn && !isAuthPage" />
    <GameChatPanel v-if="user.isLoggedIn && !isAuthPage" />
    <GameConfirmModal
      :show="gameConfirm.state.show"
      :title="gameConfirm.state.title"
      :message="gameConfirm.state.message"
      :confirm-text="gameConfirm.state.confirmText"
      :cancel-text="gameConfirm.state.cancelText"
      @confirm="gameConfirm.onConfirm"
      @cancel="gameConfirm.onCancel"
    />
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  background: #0f0f1a;
  color: #e8e8e8;
}

.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  padding: 1rem 1.25rem 1.5rem;
  overflow: auto;
}

.main--scene {
  padding: 0;
  overflow: hidden;
}

.main--auth {
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.main--auth :deep(> *) {
  flex: 1;
  min-height: 0;
  width: 100%;
}

:deep(.game-enter-enter-active) {
  transition:
    opacity 0.65s ease 0.05s,
    transform 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.05s;
}
:deep(.game-enter-leave-active) {
  transition: opacity 0.35s ease, transform 0.4s ease;
}
:deep(.game-enter-enter-from) {
  opacity: 0;
  transform: scale(1.03);
  filter: brightness(1.15);
}
:deep(.game-enter-leave-to) {
  opacity: 0;
  transform: scale(0.98);
}
</style>
