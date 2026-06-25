<script setup>
import { ref, computed, onMounted } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import SecretRealmExploreModal from '../components/SecretRealmExploreModal.vue'
import SecretRealmHistoryModal from '../components/SecretRealmHistoryModal.vue'
import RealmMapHotspot from '../components/RealmMapHotspot.vue'
import {
  resolvePageBackground,
  REALM_MAP_HOTSPOTS,
  REALM_SCENE_BG_POSITION,
} from '../utils/gameAssets.js'

const user = useUserStore()
const realms = ref([])
const history = ref([])
const loading = ref(false)
const exploring = ref(null)
const err = ref('')
const modalOpen = ref(false)
const activeExpedition = ref(null)
const clearOk = ref('')
const historyModalOpen = ref(false)

const mapBg = resolvePageBackground('secretRealm')

const realmById = computed(() => {
  const m = {}
  for (const r of realms.value) m[r.id] = r
  return m
})

const mapSpots = computed(() =>
  REALM_MAP_HOTSPOTS.map((spot) => ({
    spot,
    realm: realmById.value[spot.id],
  })).filter((x) => x.realm)
)

const staminaText = () => {
  const u = user.user
  if (!u) return ''
  const max = u.staminaMax ?? 160
  return `${u.stamina ?? 0} / ${max}`
}

const activeInjuries = () => user.user?.cultivation?.injuries ?? []
const injuryClearCost = () => activeInjuries().length * 50

onMounted(() => {
  load()
  loadHistory()
})

async function load() {
  err.value = ''
  loading.value = true
  try {
    const data = await api.secretRealmList()
    realms.value = data.realms
    user.user = data.user
  } catch (e) {
    err.value = e.message
  } finally {
    loading.value = false
  }
}

async function loadHistory() {
  try {
    const data = await api.secretRealmHistory(15)
    history.value = data.history ?? []
  } catch {
    history.value = []
  }
}

async function clearInjuries() {
  err.value = ''
  clearOk.value = ''
  try {
    const r = await api.clearInjuries()
    await user.refresh()
    if (r.cleared > 0) {
      clearOk.value = `已驱散 ${r.cleared} 条负面（花费 ${r.cost} 灵石）`
    } else {
      clearOk.value = '当前无探索负面'
    }
  } catch (e) {
    const map = { NOT_ENOUGH_SPIRIT_STONES: '灵石不足' }
    err.value = map[e.message] || e.message
  }
}

async function explore(realmId) {
  err.value = ''
  exploring.value = realmId
  try {
    const data = await api.secretRealmStart(realmId)
    activeExpedition.value = data.expedition
    modalOpen.value = true
    if (data.user) user.user = data.user
  } catch (e) {
    const map = {
      REALM_LOCKED: '境界不足，无法进入该秘境',
      NOT_ENOUGH_STAMINA: '体力不足',
      REALM_NOT_FOUND: '秘境不存在',
    }
    err.value = map[e.message] || e.message
  } finally {
    exploring.value = null
  }
}

function onExpeditionUpdate(exp) {
  activeExpedition.value = exp
}

async function onExplorationCompleted(r) {
  user.user = r.user
  user.inventory = r.inventory
  await load()
  await loadHistory()
}

function closeModal() {
  modalOpen.value = false
  activeExpedition.value = null
}

function formatHistorySummary(h) {
  const s = h.summary
  if (!s) return '探索记录'
  if (h.state === 'failed' || s.failed) return '探索失败 · 体力已消耗'
  const parts = [`灵石 +${s.spiritStone}`]
  if (s.loot?.length) parts.push(`材料 ×${s.loot.length}`)
  if (s.encounter?.type === 'exp') parts.push(`奇遇修为 +${s.encounter.gained}`)
  if (s.encounter?.type === 'injury') parts.push(`受伤：${s.encounter.debuff}`)
  if (s.encounter?.type === 'rare_drop' && s.encounter.item) {
    parts.push(`获得 ${s.encounter.item.name}`)
  }
  if (s.encounter?.type === 'eq_drop' && s.encounter.item) {
    parts.push(`装备 ${s.encounter.item.name}`)
  }
  return parts.join(' · ')
}

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
</script>

<template>
  <div class="page page-scene page-realm">
    <div class="scene-wrap">
      <div
        class="scene"
        :style="
          mapBg
            ? {
                backgroundImage: `url(${mapBg})`,
                backgroundPosition: REALM_SCENE_BG_POSITION,
              }
            : undefined
        "
      >
        <div class="scene-scrim" aria-hidden="true" />
        <p v-if="loading" class="scene-loading muted">加载秘境…</p>
        <div v-else class="hotspot-layer">
          <RealmMapHotspot
            v-for="{ spot, realm } in mapSpots"
            :key="realm.id"
            :spot="spot"
            :realm="realm"
            :exploring="exploring === realm.id"
            @explore="explore"
          />
        </div>
      </div>
    </div>

    <header class="hud">
      <h2>秘境</h2>
      <p class="guide">
        悬停查看详情 · 点击进入探索
        <span class="sep">·</span>
        体力 <strong>{{ staminaText() }}</strong>
        <span class="sep">·</span>
        灵石 <strong>{{ user.user?.spiritStones ?? 0 }}</strong>
      </p>
      <div class="hud-actions">
        <button type="button" class="history-btn" @click="historyModalOpen = true">
          探险历史
          <span v-if="history.length" class="badge">{{ history.length }}</span>
        </button>
        <button
          v-if="activeInjuries().length"
          type="button"
          class="clear-btn"
          @click="clearInjuries"
        >
          驱散负面（{{ injuryClearCost() }} 灵石）
        </button>
      </div>
      <p v-if="activeInjuries().length" class="injuries">
        <span v-for="(inj, i) in activeInjuries()" :key="i" class="inj-tag">{{ inj.name }}</span>
      </p>
      <p v-if="clearOk" class="ok">{{ clearOk }}</p>
      <p v-if="err" class="err">{{ err }}</p>
    </header>

    <SecretRealmExploreModal
      :show="modalOpen"
      :expedition="activeExpedition"
      @close="closeModal"
      @expedition-update="onExpeditionUpdate"
      @completed="onExplorationCompleted"
    />

    <SecretRealmHistoryModal
      :show="historyModalOpen"
      :history="history"
      :format-summary="formatHistorySummary"
      :format-time="formatTime"
      @close="historyModalOpen = false"
    />
  </div>
</template>

<style scoped>
.page-realm .scene-wrap {
  background: linear-gradient(165deg, #1a2838 0%, #0f1a14 45%, #141828 100%);
}

.page-realm .scene-scrim {
  background: linear-gradient(
    180deg,
    rgba(12, 14, 28, 0.25) 0%,
    rgba(12, 20, 18, 0.08) 40%,
    rgba(12, 14, 28, 0.45) 100%
  );
}

.scene-loading {
  position: absolute;
  left: 50%;
  top: 45%;
  transform: translateX(-50%);
  z-index: 2;
}

.page-realm .hotspot-layer {
  overflow: visible;
}

.hud {
  position: relative;
  z-index: 2;
  max-width: 36rem;
  padding: 1rem 1.25rem 1.5rem;
  pointer-events: none;
}

.hud h2 {
  margin: 0 0 0.35rem;
  color: #e8f5f0;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.85);
}

.guide {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  color: rgba(232, 245, 240, 0.8);
}

.guide strong {
  color: #c9a227;
}

.sep {
  margin: 0 0.3rem;
}

.hud-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
  pointer-events: auto;
}

.history-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.9rem;
  border: 1px solid rgba(201, 162, 39, 0.4);
  border-radius: 8px;
  background: rgba(22, 33, 62, 0.85);
  color: #f0e6c8;
  font-size: 0.88rem;
  cursor: pointer;
}

.history-btn:hover {
  background: rgba(201, 162, 39, 0.12);
  border-color: rgba(232, 200, 74, 0.55);
}

.badge {
  min-width: 1.2rem;
  padding: 0 0.35rem;
  font-size: 0.72rem;
  font-weight: 700;
  line-height: 1.2rem;
  text-align: center;
  color: #1a1a1a;
  background: #e8c84a;
  border-radius: 999px;
}

.clear-btn {
  padding: 0.45rem 0.75rem;
  font-size: 0.82rem;
  background: #3d5a80;
  border: none;
  border-radius: 8px;
  color: #fff;
  cursor: pointer;
}

.injuries {
  font-size: 0.82rem;
  color: #f88;
  margin: 0 0 0.35rem;
  pointer-events: none;
}

.inj-tag {
  display: inline-block;
  margin-right: 0.35rem;
  padding: 0.15rem 0.4rem;
  background: rgba(255, 100, 100, 0.15);
  border-radius: 4px;
}

.err {
  color: #f88;
  font-size: 0.85rem;
}

.ok {
  color: #7fdbca;
  font-size: 0.85rem;
}

.muted {
  color: #888;
}
</style>
