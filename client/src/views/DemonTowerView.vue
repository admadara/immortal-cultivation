<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import { useGameNotify } from '../composables/useGameNotify.js'
import { useGameConfirm } from '../composables/useGameConfirm.js'
import {
  resolveTowerBackground,
  resolveTowerEntryImage,
  resolveTowerFloorBackground,
} from '../utils/towerAssets.js'
import DemonTowerGrid from '../components/tower/DemonTowerGrid.vue'
import TowerPuzzleModal from '../components/tower/TowerPuzzleModal.vue'
import TowerSidePanel from '../components/tower/TowerSidePanel.vue'
import TowerNpcDialog from '../components/tower/TowerNpcDialog.vue'
import TowerClearModal from '../components/tower/TowerClearModal.vue'
import CombatModal from '../components/CombatModal.vue'
import TowerGridLegend from '../components/tower/TowerGridLegend.vue'
import { useGameBgm } from '../composables/useGameBgm.js'
import { resolveTowerSceneBgm } from '../utils/bgmAssets.js'

const user = useUserStore()
const bgm = useGameBgm()
const notify = useGameNotify()
const gameConfirm = useGameConfirm()

const loading = ref(false)
const busy = ref(false)
const err = ref('')
const tower = ref(null)
const stats = ref(null)
const activeRun = ref(null)
const floorView = ref(null)
const combatOpen = ref(false)
const combatSession = ref(null)
const combatEntryPlayback = ref(null)
const puzzleOpen = ref(false)
const activePuzzle = ref(null)
const dialogOpen = ref(false)
const activeDialog = ref(null)
const clearModalOpen = ref(false)
const clearRewards = ref(null)
const floorTransition = ref(false)

const bgUrl = computed(() => {
  if (inRun.value && floorView.value?.background) {
    return resolveTowerFloorBackground(floorView.value.background)
  }
  return tower.value?.background
    ? resolveTowerBackground(tower.value.background)
    : resolveTowerBackground()
})
const entryImg = computed(() =>
  tower.value?.entryImage ? resolveTowerEntryImage(tower.value.entryImage) : resolveTowerEntryImage()
)

const inRun = computed(() => !!activeRun.value && !!floorView.value)

const pendingCombat = computed(() => activeRun.value?.pendingCombat ?? null)
const hasPendingCombat = computed(
  () => !!pendingCombat.value?.sessionId && !combatOpen.value
)

const staminaText = computed(() => {
  const u = user.user
  if (!u) return ''
  return `${u.stamina ?? 0} / ${u.staminaMax ?? 160}`
})

onMounted(() => load())

watch(
  () => [inRun.value, floorView.value?.theme, floorView.value?.floor],
  ([running, theme, floor]) => {
    if (running) bgm.setScene(resolveTowerSceneBgm(theme, floor))
    else bgm.clearScene()
  },
  { immediate: true }
)

onUnmounted(() => bgm.clearScene())

async function load() {
  err.value = ''
  loading.value = true
  try {
    const data = await api.demonTowerOverview()
    tower.value = data.tower
    stats.value = data.stats ?? null
    activeRun.value = data.activeRun
    floorView.value = data.floorView
    if (data.user) user.user = data.user
  } catch (e) {
    err.value = e.message
  } finally {
    loading.value = false
  }
}

async function startRun() {
  if (busy.value) return
  err.value = ''
  busy.value = true
  try {
    const r = await api.demonTowerStart()
    activeRun.value = r.run
    floorView.value = r.floorView
    if (r.user) user.user = r.user
    notify.success('已进入锁妖塔，迷雾笼罩前方…')
  } catch (e) {
    const map = {
      TOWER_RUN_ACTIVE: '已有进行中的闯塔',
      NOT_ENOUGH_STAMINA: '体力不足',
      REALM_LOCKED: '境界不足，无法入塔',
    }
    notify.error(map[e.message] || e.message)
  } finally {
    busy.value = false
  }
}

async function onStep(x, y) {
  if (!activeRun.value || busy.value) return
  err.value = ''
  busy.value = true
  try {
    const r = await api.demonTowerStep(activeRun.value.id, x, y)
    if (r.user) user.user = r.user

    if (r.puzzleInteract && r.puzzle) {
      activePuzzle.value = r.puzzle
      puzzleOpen.value = true
      return
    }

    if (r.dialogInteract && r.dialog) {
      if (r.floorView) floorView.value = r.floorView
      applyGranted(r.granted)
      activeDialog.value = r.dialog
      dialogOpen.value = true
      return
    }

    if (r.combatStarted && r.session) {
      activeRun.value = {
        ...activeRun.value,
        pendingCombat: { sessionId: r.session.id, ...(r.session.sourceRef ?? {}) },
      }
      combatEntryPlayback.value = null
      combatSession.value = r.session
      combatOpen.value = true
      return
    }

    if (r.floorView) floorView.value = r.floorView
    if (r.openedDoors?.length) notify.success('石门已开启')

    if (r.granted?.length) {
      const g = r.granted.find((x) => x.kind === 'spirit_stones')
      if (g) notify.success(`获得灵石 +${g.amount}`)
    }
    if (r.effect?.type === 'heal' || r.granted?.some((g) => g.kind === 'heal')) {
      notify.success('灵泉滋润，气血恢复')
    }
    if (r.effect?.type === 'floor_up') {
      floorTransition.value = true
      setTimeout(() => {
        floorTransition.value = false
      }, 600)
      notify.success(`进入第 ${r.effect.floor} 层`)
    }
    if (r.towerCleared) {
      handleTowerClear(r.clearRewards)
    }
  } catch (e) {
    const map = {
      NOT_ADJACENT: '只能移动到相邻格子',
      BLOCKED: '无法通过',
      DOOR_LOCKED: '大门紧锁，需先触发机关或解开谜题',
      COMBAT_IN_PROGRESS: '尚有未结束的战斗，请点击「继续战斗」',
    }
    notify.error(map[e.message] || e.message)
  } finally {
    busy.value = false
  }
}

function handleTowerClear(rewards) {
  clearRewards.value = rewards
  clearModalOpen.value = true
}

function onClearModalClose() {
  clearModalOpen.value = false
  clearRewards.value = null
  activeRun.value = null
  floorView.value = null
  load()
}

function applyGranted(granted) {
  if (!granted?.length) return
  for (const g of granted) {
    if (g.kind === 'spirit_stones') notify.success(`获得灵石 +${g.amount}`)
    if (g.kind === 'heal') notify.success('气血灵力已恢复')
  }
}

/** @returns {boolean} 已处理战败/退场，调用方应 return */
function applyTowerDefeatUi(tr) {
  if (tr.checkpointFallback) {
    if (tr.floorView) floorView.value = tr.floorView
    clearPendingCombat()
    const f = tr.fallbackFloor ?? tr.floorView?.floor
    notify.warn(`本层再战已用尽，退至第 ${f} 层起点`)
    return true
  }
  if (tr.floorRetried) {
    if (tr.floorView) floorView.value = tr.floorView
    clearPendingCombat()
    const rem = tr.retriesRemaining ?? tr.floorView?.retriesRemaining ?? 0
    notify.warn(`战败退至本层起点（本层剩余 ${rem} 次）`)
    return true
  }
  if (tr.runFailed) {
    notify.error('闯塔失败，已被传出塔外')
    activeRun.value = null
    floorView.value = null
    return true
  }
  return false
}

function clearPendingCombat() {
  if (activeRun.value) {
    activeRun.value = { ...activeRun.value, pendingCombat: null }
  }
}

async function resumeCombat() {
  const sid = pendingCombat.value?.sessionId
  if (!activeRun.value || !sid || busy.value) return
  busy.value = true
  try {
    const data = await api.combatSession(sid)
    const session = data.session
    if (data.stuck) {
      notify.error('战斗状态异常，请退出闯塔后重试')
      return
    }
    if (session.state === 'ended' || data.ended) {
      combatOpen.value = false
      await onCombatEnded({ session, user: user.user, towerResult: data.towerResult })
      return
    }
    combatEntryPlayback.value = data.roundPlayback ?? null
    combatSession.value = session
    combatOpen.value = true
  } catch (e) {
    notify.error(e.message === 'COMBAT_NOT_FOUND' ? '战斗记录已失效，请退出闯塔后重试' : e.message)
  } finally {
    busy.value = false
  }
}

function onCombatModalClose() {
  combatOpen.value = false
  combatEntryPlayback.value = null
}

async function onCombatModalEnded(r) {
  combatEntryPlayback.value = null
  await onCombatEnded(r)
}

async function onCombatEnded(r) {
  if (r.user) user.user = r.user
  combatOpen.value = false

  if (r.towerResult) {
    const tr = r.towerResult
    if (tr.syncError) {
      notify.error(`闯塔进度同步失败：${tr.syncError}`)
      await load()
      return
    }
    if (tr.fled) {
      if (tr.floorView) floorView.value = tr.floorView
      clearPendingCombat()
      notify.info('成功逃脱，可稍后再次挑战该格妖兽')
      await user.refresh()
      return
    }
    if (applyTowerDefeatUi(tr)) {
      await user.refresh()
      if (!activeRun.value) await load()
      return
    }
    if (tr.floorView) floorView.value = tr.floorView
    if (tr.granted?.length) {
      const g = tr.granted.find((x) => x.kind === 'spirit_stones')
      if (g) notify.success(`获得灵石 +${g.amount}`)
    }
    if (tr.effect?.type === 'floor_up') notify.success(`进入第 ${tr.effect.floor} 层`)
    if (tr.towerCleared) handleTowerClear(tr.clearRewards)
    else if (tr.completed) notify.success('击退妖兽')
    clearPendingCombat()
    await user.refresh()
    return
  }

  if (!activeRun.value) return
  try {
    const data = await api.demonTowerCombatDone(activeRun.value.id, r.session?.id)
    if (data.user) user.user = data.user
    if (data.fled) {
      if (data.floorView) floorView.value = data.floorView
      clearPendingCombat()
      notify.info('成功逃脱，可稍后再次挑战该格妖兽')
    } else if (applyTowerDefeatUi(data)) {
      if (!activeRun.value) await load()
    } else {
      if (data.floorView) floorView.value = data.floorView
      if (data.towerCleared) handleTowerClear(data.clearRewards)
      else notify.success('击退妖兽')
      clearPendingCombat()
    }
  } catch (e) {
    notify.error(e.message)
  }
  await user.refresh()
}

async function onPuzzleSubmit(solution) {
  if (!activeRun.value || !activePuzzle.value || busy.value) return
  busy.value = true
  try {
    const r = await api.demonTowerPuzzleSolve(
      activeRun.value.id,
      activePuzzle.value.puzzleId,
      solution
    )
    if (r.user) user.user = r.user
    if (r.floorView) floorView.value = r.floorView
    puzzleOpen.value = false
    activePuzzle.value = null
    notify.success(r.openedDoors?.length ? '谜题解开，石门已开' : '机关已解开')
  } catch (e) {
    const map = {
      PUZZLE_SOLUTION_INVALID: '尚未完成谜题，请继续尝试',
      PUZZLE_ALREADY_SOLVED: '该机关已解开',
      PUZZLE_NOT_FOUND: '机关不存在',
    }
    notify.error(map[e.message] || e.message)
  } finally {
    busy.value = false
  }
}

function closePuzzle() {
  puzzleOpen.value = false
  activePuzzle.value = null
}

function closeDialog() {
  dialogOpen.value = false
  activeDialog.value = null
}

async function onNpcTalk({ choiceId }) {
  if (!activeRun.value || busy.value) return
  busy.value = true
  try {
    const r = await api.demonTowerNpcTalk(activeRun.value.id, choiceId)
    if (r.user) user.user = r.user
    if (r.floorView) floorView.value = r.floorView
    applyGranted(r.granted)
    if (r.hint) notify.info(r.hint)
    closeDialog()
  } catch (e) {
    const map = {
      NOT_ON_DIALOG_CELL: '请站在对话格上再交谈',
      INVALID_CHOICE: '无效选项',
    }
    notify.error(map[e.message] || e.message)
  } finally {
    busy.value = false
  }
}

async function abandonRun() {
  if (!activeRun.value) return
  const ok = await gameConfirm.confirm({
    title: '退出锁妖塔',
    message: '确认放弃本次闯塔？进度将丢失，体力不返还。',
    confirmText: '退出',
  })
  if (!ok) return
  busy.value = true
  try {
    await api.demonTowerAbandon(activeRun.value.id)
    activeRun.value = null
    floorView.value = null
    notify.info('已退出锁妖塔')
    await load()
  } catch (e) {
    notify.error(e.message)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div
    class="page page-scene page-demon-tower"
    :style="bgUrl ? { backgroundImage: `url(${bgUrl})` } : undefined"
  >
    <div class="scene-wrap">
      <div class="scrim" />
      <div class="content">
        <header class="head">
          <h1>锁妖塔</h1>
          <p class="sub">{{ tower?.desc }}</p>
          <p v-if="staminaText" class="stamina">体力 {{ staminaText }}</p>
        </header>

        <p v-if="err" class="err">{{ err }}</p>
        <p v-if="loading" class="muted">加载中…</p>

        <template v-else-if="!inRun">
          <div class="entry-card">
            <img class="entry-art" :src="entryImg" alt="锁妖塔" />
            <p class="entry-meta">
              共 {{ tower?.floorCount ?? 5 }} 层 · 迷雾探路 · 对话机缘 · 机关谜题 · 入塔体力
              {{ tower?.staminaCost ?? 0 }}
            </p>
            <ul v-if="tower?.rulesText?.length" class="rules-list">
              <li v-for="(line, i) in tower.rulesText" :key="i">{{ line }}</li>
            </ul>
            <p v-if="stats?.bestFloor" class="entry-stats">
              最高抵达第 <strong>{{ stats.bestFloor }}</strong> 层
              <template v-if="stats.clearCount"> · 累计通关 {{ stats.clearCount }} 次</template>
            </p>
            <button type="button" class="btn primary" :disabled="busy" @click="startRun">
              进入锁妖塔
            </button>
          </div>
        </template>

        <template v-else>
          <div v-if="hasPendingCombat" class="combat-resume-bar" role="status">
            <p>与妖兽交战尚未结束，请先完成战斗</p>
            <button type="button" class="btn resume" :disabled="busy" @click="resumeCombat">
              继续战斗
            </button>
          </div>
          <div class="run-layout" :class="{ 'floor-transition': floorTransition }">
            <TowerSidePanel :floor-view="floorView" :tower="tower" :stamina-text="staminaText" />
            <div class="grid-col">
              <DemonTowerGrid
                :floor-view="floorView"
                :busy="busy || hasPendingCombat"
                @step="onStep"
              />
              <TowerGridLegend />
            </div>
          </div>
          <button type="button" class="btn ghost" :disabled="busy" @click="abandonRun">
            退出闯塔
          </button>
        </template>
      </div>
    </div>

    <TowerPuzzleModal
      :show="puzzleOpen"
      :puzzle="activePuzzle"
      :busy="busy"
      @close="closePuzzle"
      @submit="onPuzzleSubmit"
    />

    <TowerNpcDialog
      :show="dialogOpen"
      :dialog="activeDialog"
      :busy="busy"
      @close="closeDialog"
      @talk="onNpcTalk"
    />

    <TowerClearModal
      :show="clearModalOpen"
      :rewards="clearRewards"
      @close="onClearModalClose"
    />

    <CombatModal
      :show="combatOpen"
      :session="combatSession"
      :entry-playback="combatEntryPlayback"
      @close="onCombatModalClose"
      @ended="onCombatModalEnded"
    />
  </div>
</template>

<style scoped>
.page-demon-tower {
  background-size: cover;
  background-position: center;
}
.scene-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(8, 12, 24, 0.55) 0%,
    rgba(8, 12, 24, 0.35) 50%,
    rgba(8, 12, 24, 0.65) 100%
  );
  pointer-events: none;
}
.content {
  position: relative;
  z-index: 1;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4rem 1rem 1.5rem;
  overflow: auto;
}
.head {
  text-align: center;
  margin-bottom: 1rem;
}
.head h1 {
  margin: 0;
  color: #f0e6c8;
  letter-spacing: 0.35em;
  text-indent: 0.35em;
}
.sub {
  margin: 0.35rem 0 0;
  font-size: 0.85rem;
  color: #aaa;
  max-width: 420px;
}
.stamina {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
  color: #7fdbca;
}
.entry-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  max-width: 420px;
}
.entry-art {
  width: 100%;
  max-width: 360px;
  border-radius: 12px;
  border: 1px solid rgba(201, 162, 39, 0.45);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}
.entry-meta {
  margin: 0;
  font-size: 0.82rem;
  color: #ccc;
  text-align: center;
}
.rules-list {
  margin: 0;
  padding: 0 0 0 1.1rem;
  max-width: 400px;
  font-size: 0.78rem;
  color: #aaa;
  line-height: 1.55;
  text-align: left;
}
.entry-stats {
  margin: 0;
  font-size: 0.8rem;
  color: #b8a060;
}
.entry-stats strong {
  color: #e8c547;
}
.run-layout {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: center;
  gap: 1rem;
  width: 100%;
  max-width: 960px;
  transition: opacity 0.35s ease;
}
.grid-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  flex: 1;
  min-width: min(100%, 320px);
}
.run-layout.floor-transition {
  opacity: 0.35;
}
.btn {
  padding: 0.55rem 1.25rem;
  border: none;
  border-radius: 8px;
  font-size: 0.9rem;
  cursor: pointer;
}
.btn.primary {
  background: linear-gradient(180deg, #6b4423, #4a2f18);
  color: #f0e6c8;
  border: 1px solid #c9a227;
}
.btn.primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn.ghost {
  margin-top: 0.75rem;
  background: transparent;
  color: #888;
  border: 1px solid #3d5a80;
}
.combat-resume-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.65rem 1rem;
  margin-bottom: 0.75rem;
  padding: 0.65rem 1rem;
  max-width: 480px;
  border-radius: 10px;
  background: rgba(80, 30, 30, 0.55);
  border: 1px solid rgba(220, 100, 80, 0.55);
}
.combat-resume-bar p {
  margin: 0;
  font-size: 0.85rem;
  color: #f0d0c8;
}
.btn.resume {
  background: linear-gradient(180deg, #8b3a2a, #5c2418);
  color: #ffe8e0;
  border: 1px solid #e88;
}
.btn.resume:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.err {
  color: #e88;
}
.muted {
  color: #666;
}
</style>
