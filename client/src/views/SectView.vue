<script setup>
import { ref, computed, onMounted } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import CombatModal from '../components/CombatModal.vue'
import ShopSectionModal from '../components/ShopSectionModal.vue'
import SectJoinPanel from '../components/sect/SectJoinPanel.vue'
import SectSpellsPanel from '../components/sect/SectSpellsPanel.vue'
import SectDonatePanel from '../components/sect/SectDonatePanel.vue'
import SectTasksPanel from '../components/sect/SectTasksPanel.vue'
import {
  resolveSectBackground,
  resolveSectZoneImage,
  sectSceneBgPosition,
  SECT_HOTSPOTS,
} from '../utils/gameAssets.js'
import { useGameNotify } from '../composables/useGameNotify.js'

const user = useUserStore()
const notify = useGameNotify()
const sectBg = computed(() =>
  resolveSectBackground(isMember.value ? overview.value?.member?.sectId : null)
)
const sceneBgPosition = computed(() =>
  isMember.value
    ? sectSceneBgPosition(overview.value?.sect)
    : 'center 40%'
)
const overview = ref(null)
const combatOpen = ref(false)
const combatSession = ref(null)
const activeModal = ref(null)

const ERR_MAP = {
  NOT_ENOUGH_EXP: '修炼经验不足',
  NOT_ENOUGH_CONTRIB: '贡献不足',
  NOT_ENOUGH_SPIRIT_STONES: '灵石不足',
  ALREADY_LEARNED: '已学习该术法',
  NOT_LEARNED: '请先学习该术法',
  SPELL_MAX_LEVEL: '术法已满级',
  NOT_IN_SECT: '尚未拜入宗门',
  SECT_ID_REQUIRED: '请选择门派',
  SECT_NOT_FOUND: '门派不存在',
  SECT_CANNOT_SWITCH: '已拜入门派，终身不可改派',
  ALREADY_IN_SECT: '你已拜入宗门',
  SPELL_NOT_IN_SECT: '该术法不属于本门',
}

const isMember = computed(() => !!overview.value?.member)

const modalHeaderImage = computed(() => {
  if (!activeModal.value) return ''
  const sectId = isMember.value ? overview.value?.member?.sectId : null
  return resolveSectZoneImage(sectId, activeModal.value) ?? ''
})

const modalMeta = computed(() => {
  const map = {
    join: {
      title: '山门拜师',
      hint: '三派择一，拜师后不可改派',
      size: 'wide',
    },
    spells: {
      title: '传功殿',
      hint: '消耗贡献、灵石或经验学习术法',
      size: 'wide',
    },
    donate: {
      title: '功德殿',
      hint: '捐献灵石换取宗门贡献',
      size: 'default',
    },
    tasks: {
      title: '任务榜',
      hint: '每日 12:00 刷新 10 条随机任务，奖励大量经验与贡献',
      size: 'wide',
    },
  }
  return map[activeModal.value] ?? null
})

const activeTasks = computed(
  () => overview.value?.tasks?.filter((t) => t.status === 'active').length ?? 0
)

const spellActionCount = computed(() => {
  const learned = overview.value?.spells ?? []
  const catalog = overview.value?.spellCatalog ?? []
  let n = 0
  for (const sp of catalog) {
    const row = learned.find((s) => s.spellId === sp.id)
    if (!row) n++
    else if (row.level < (sp.maxLevel ?? overview.value?.spellProgression?.maxLevel ?? 10)) n++
  }
  return n
})

const hotspots = computed(() => {
  if (!isMember.value) {
    return SECT_HOTSPOTS.filter((h) => h.id === 'join').map((h) => ({ ...h, disabled: false, badge: null }))
  }
  return SECT_HOTSPOTS.filter((h) => h.id !== 'join').map((h) => {
    let badge = null
    if (h.id === 'tasks' && activeTasks.value) badge = activeTasks.value
    if (h.id === 'spells' && spellActionCount.value) badge = spellActionCount.value
    return { ...h, disabled: false, badge }
  })
})

onMounted(load)

async function load() {
  try {
    overview.value = await api.sectOverview()
    await user.refresh()
  } catch (e) {
    notify.error(e.message)
  }
}

function openModal(id) {
  const spot = hotspots.value.find((h) => h.id === id)
  if (spot?.disabled) return
  activeModal.value = id
}

function closeModal() {
  activeModal.value = null
}

async function join(sectId) {
  try {
    const r = await api.sectJoin(sectId)
    await load()
    notify.success(`已拜入${r.member?.sectName ?? '宗门'}`)
    closeModal()
  } catch (e) {
    notify.error(ERR_MAP[e.message] || e.message)
  }
}

const hudTitle = computed(
  () => overview.value?.sect?.name ?? overview.value?.member?.sectName ?? '宗门'
)

async function donate(i) {
  try {
    const r = await api.sectDonate(i)
    user.user = r.user
    await load()
    notify.success(`捐献成功，贡献 +${r.member.contrib}`)
  } catch (e) {
    notify.error(ERR_MAP[e.message] || e.message)
  }
}

async function learn(spellId) {
  try {
    const r = await api.sectLearnSpell(spellId)
    user.user = r.user
    await load()
    notify.success(`习得术法 · Lv.${r.level ?? 1}`)
  } catch (e) {
    notify.error(ERR_MAP[e.message] || e.message)
  }
}

async function upgrade(spellId) {
  try {
    const r = await api.sectUpgradeSpell(spellId)
    user.user = r.user
    await load()
    notify.success(`术法升级至 Lv.${r.level}`)
  } catch (e) {
    notify.error(ERR_MAP[e.message] || e.message)
  }
}

async function acceptTask(taskId) {
  try {
    await api.sectAcceptTask(taskId)
    await load()
    notify.success('已接取任务')
  } catch (e) {
    notify.error(e.message)
  }
}

async function submitTask(taskId, itemId) {
  try {
    const r = await api.sectSubmitTask(taskId, itemId)
    user.user = r.user
    await load()
    const exp = r.expGained ? `，经验 +${r.expGained}` : ''
    const contrib = r.rewards?.contrib ? `，贡献 +${r.rewards.contrib}` : ''
    notify.success(
      r.equipmentDrop?.item
        ? `任务完成${exp}${contrib}，获得装备：${r.equipmentDrop.item.name}`
        : `任务完成${exp}${contrib}`
    )
  } catch (e) {
    notify.error(e.message)
  }
}

async function startTaskCombat(taskId) {
  try {
    const r = await api.sectTaskCombat(taskId)
    combatSession.value = r.session
    combatOpen.value = true
    closeModal()
  } catch (e) {
    notify.error(e.message)
  }
}

function onCombatEnded(r) {
  if (r.taskResult?.completed) {
    const eq = r.taskResult?.equipmentDrop?.item
    const exp = r.taskResult?.expGained ? `经验 +${r.taskResult.expGained}` : ''
    const contrib = r.taskResult?.rewards?.contrib ? `贡献 +${r.taskResult.rewards.contrib}` : ''
    const extra = [exp, contrib].filter(Boolean).join('，')
    const prefix = extra ? `宗门任务完成！${extra}` : '宗门任务完成！'
    notify.success(eq ? `${prefix}，获得装备：${eq.name}` : prefix)
  }
  if (r.user) user.user = r.user
  load()
}
</script>

<template>
  <div class="page page-scene page-sect">
    <div class="scene-wrap">
      <div
        class="scene"
        :style="
          sectBg
            ? {
                backgroundImage: `url(${sectBg})`,
                backgroundPosition: sceneBgPosition,
              }
            : undefined
        "
      >
        <div class="scene-scrim" aria-hidden="true" />
        <div class="hotspot-layer">
          <button
            v-for="spot in hotspots"
            :key="spot.id"
            type="button"
            class="hotspot"
            :class="{ 'has-badge': spot.badge, disabled: spot.disabled }"
            :style="{
              left: `${spot.left}%`,
              top: `${spot.top}%`,
              width: `${spot.width}%`,
              height: `${spot.height}%`,
            }"
            :aria-label="spot.label"
            @click="openModal(spot.id)"
          >
            <span class="hotspot-label">{{ spot.label }}</span>
            <span v-if="spot.badge" class="hotspot-badge">{{ spot.badge }}</span>
          </button>
        </div>
      </div>
    </div>

    <header class="hud">
      <h2>{{ hudTitle }}</h2>
      <p class="guide">
        <template v-if="isMember">
          点击场景建筑打开功能
          <span class="sep">·</span>
          贡献 <strong>{{ overview.member.contrib }}</strong>
          <span class="sep">·</span>
          灵石 <strong>{{ user.user?.spiritStones ?? 0 }}</strong>
        </template>
        <template v-else>点击「山门拜师」择一派入门（终身不可改派）</template>
      </p>
    </header>

    <ShopSectionModal
      :show="!!activeModal && !!modalMeta"
      :title="modalMeta?.title ?? ''"
      :hint="modalMeta?.hint ?? ''"
      :header-image="modalHeaderImage"
      :size="modalMeta?.size ?? 'default'"
      @close="closeModal"
    >
      <SectJoinPanel
        v-if="activeModal === 'join'"
        :sects="overview?.sects ?? []"
        @join="join"
      />
      <SectSpellsPanel
        v-else-if="activeModal === 'spells'"
        :spell-catalog="overview?.spellCatalog ?? []"
        :learned="overview?.spells ?? []"
        :max-level="overview?.spellProgression?.maxLevel ?? 10"
        @learn="learn"
        @upgrade="upgrade"
      />
      <SectDonatePanel
        v-else-if="activeModal === 'donate'"
        :tiers="overview?.donateTiers ?? []"
        @donate="donate"
      />
      <SectTasksPanel
        v-else-if="activeModal === 'tasks'"
        :tasks="overview?.tasks ?? []"
        :daily-meta="overview?.dailyTasksMeta"
        :herbs="user.herbs"
        @accept="acceptTask"
        @submit="submitTask"
        @combat="startTaskCombat"
      />
    </ShopSectionModal>

    <CombatModal
      :show="combatOpen"
      :session="combatSession"
      :user-spells="overview?.spells ?? []"
      @close="combatOpen = false"
      @ended="onCombatEnded"
    />
  </div>
</template>

<style scoped>
.page-sect .scene-wrap {
  background: linear-gradient(165deg, #1a2838 0%, #0f1a14 45%, #141828 100%);
}

.page-sect .scene-scrim {
  background: linear-gradient(
    180deg,
    rgba(255, 248, 230, 0.08) 0%,
    rgba(12, 20, 28, 0.05) 40%,
    rgba(12, 14, 28, 0.35) 100%
  );
}

.hotspot {
  position: absolute;
  margin: 0;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 10px;
  background: rgba(201, 162, 39, 0.08);
  cursor: pointer;
  transition:
    background 0.2s,
    border-color 0.2s,
    box-shadow 0.2s;
}

.hotspot:hover:not(.disabled),
.hotspot:focus-visible {
  background: rgba(201, 162, 39, 0.18);
  border-color: rgba(201, 162, 39, 0.55);
  box-shadow: 0 0 18px rgba(201, 162, 39, 0.25);
  outline: none;
}

.hotspot.disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.hotspot-label {
  position: absolute;
  left: 50%;
  bottom: 6%;
  transform: translateX(-50%);
  padding: 0.2rem 0.5rem;
  font-size: 0.72rem;
  font-weight: 600;
  color: #f0e6c8;
  background: rgba(12, 16, 32, 0.82);
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 5px;
  white-space: nowrap;
  pointer-events: none;
}

.hotspot-badge {
  position: absolute;
  top: 8%;
  right: 8%;
  min-width: 1.1rem;
  padding: 0 0.35rem;
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.2rem;
  text-align: center;
  color: #1a1a1a;
  background: #e8c547;
  border-radius: 999px;
  pointer-events: none;
}

.hud {
  position: relative;
  z-index: 2;
  max-width: 32rem;
  padding: 1rem 1.25rem 1.5rem;
  pointer-events: none;
}

.hud h2 {
  margin: 0 0 0.35rem;
  color: #e8f5f0;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.85);
}

.guide {
  margin: 0;
  font-size: 0.85rem;
  color: rgba(232, 245, 240, 0.8);
}

.guide strong {
  color: #c9a227;
}

.sep {
  margin: 0 0.3rem;
}

.ok {
  color: #7fdbca;
  font-size: 0.85rem;
  margin-top: 0.35rem;
}

.err {
  color: #f88;
  font-size: 0.85rem;
  margin-top: 0.35rem;
}
</style>
