<script setup>
import { computed, ref } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import { useGameConfirm } from '../composables/useGameConfirm.js'
import { useGameNotify } from '../composables/useGameNotify.js'
import StatAllocatePanel from './StatAllocatePanel.vue'
import PortraitAvatar from './PortraitAvatar.vue'
import { openInventory } from '../composables/useInventoryShortcut.js'
import { useRoute, useRouter } from 'vue-router'

const emit = defineEmits(['open-warehouse'])

const RESTORE_COST = 200
const router = useRouter()
const route = useRoute()

const user = useUserStore()
const gameConfirm = useGameConfirm()
const notify = useGameNotify()
const restoreBusy = ref(false)

const STAT_KEYS = ['力量', '耐力', '敏捷', '灵力', '精神']
const STAT_TIPS = {
  力量: '炼体伤害',
  耐力: '抗炼体',
  敏捷: '闪避',
  灵力: '咒法伤害',
  精神: '抗法术',
}

const REALM_ORDER = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫']

const realmLabel = computed(() => {
  const c = user.user?.cultivation
  if (!c) return '—'
  const name = c.realmName ?? REALM_ORDER[c.realmId] ?? '练气'
  return `${name} · 第 ${c.layer} 层`
})

const vitals = computed(() => user.user?.vitals ?? { hp: 0, mp: 0, maxHp: 1, maxMp: 1 })
const hpPct = computed(() =>
  Math.min(100, Math.round((vitals.value.hp / Math.max(1, vitals.value.maxHp)) * 100))
)
const mpPct = computed(() =>
  Math.min(100, Math.round((vitals.value.mp / Math.max(1, vitals.value.maxMp)) * 100))
)
const stats = computed(() => user.user?.battleStats ?? {})

const cult = computed(() => user.user?.cultivation)
const expPct = computed(() => cult.value?.expProgressPercent ?? 0)
const expNeed = computed(() => cult.value?.expToNextLayer)
const expCur = computed(() => cult.value?.exp ?? 0)

const breakdown = computed(() => stats.value.breakdown ?? {})
const sectSources = computed(() => stats.value.sectSources ?? [])

function bonusTags(key) {
  const tags = []
  const row = breakdown.value[key]
  for (const src of sectSources.value) {
    if (src.stat === key) tags.push({ text: `+${src.amount} ${src.name}`, kind: 'sect' })
    if (src.stat === '五维') tags.push({ text: `+${src.amount} ${src.name}`, kind: 'sect' })
  }
  if (row?.equip > 0) tags.push({ text: `+${row.equip} 装备`, kind: 'equip' })
  if (row?.buff > 0) tags.push({ text: `+${row.buff} 丹药`, kind: 'buff' })
  return tags
}

const statRows = computed(() => {
  const s = stats.value
  if (s.力量 == null) return []
  return STAT_KEYS.map((key) => ({
    key,
    val: rowTotal(key, s),
    tip: STAT_TIPS[key],
    tags: bonusTags(key),
  }))
})

function rowTotal(key, s) {
  const row = breakdown.value[key]
  return row?.total ?? s[key] ?? 0
}

const injuries = computed(() => cult.value?.injuries ?? [])
const sectName = computed(() => user.user?.sect?.sectName ?? null)
const portrait = computed(() => user.user?.portrait ?? '青')

const vitalsFull = computed(
  () => vitals.value.hp >= vitals.value.maxHp && vitals.value.mp >= vitals.value.maxMp
)
const canAffordRestore = computed(
  () => (user.user?.spiritStones ?? 0) >= RESTORE_COST
)

async function openWarehouse() {
  emit('open-warehouse')
  await openInventory(router, route)
}

async function restoreVitals() {
  if (restoreBusy.value || vitalsFull.value) return
  const ok = await gameConfirm.confirm({
    title: '恢复气血灵力',
    message: `消耗 ${RESTORE_COST} 灵石，将气血与灵力恢复至满？`,
    confirmText: '恢复',
  })
  if (!ok) return
  restoreBusy.value = true
  try {
    const r = await api.characterRestoreVitals()
    if (r.user) user.user = r.user
    await user.refresh()
    notify.success('气血与灵力已恢复至满')
  } catch (e) {
    const map = { NOT_ENOUGH_SPIRIT_STONES: `灵石不足，需要 ${RESTORE_COST}` }
    notify.error(map[e.message] || e.message)
  } finally {
    restoreBusy.value = false
  }
}

const inventorySummary = computed(() => {
  const inv = user.inventory
  return [
    { label: '药草', count: inv.filter((i) => i.type === '药草').length },
    { label: '丹药', count: inv.filter((i) => i.type === '丹药').length },
    { label: '丹方', count: inv.filter((i) => i.type === '丹方').length },
    { label: '法器', count: inv.filter((i) => i.type === '法器').length },
  ]
})
</script>

<template>
  <aside class="profile-panel">
    <header class="profile-head">
      <PortraitAvatar class="head-portrait" :portrait="portrait" size="lg" variant="player" />
      <div class="head-meta">
        <h4 class="profile-title">{{ user.user?.username ?? '道友' }}</h4>
        <p class="realm">{{ realmLabel }}</p>
        <p v-if="sectName" class="sect-line">宗门 · {{ sectName }}</p>
      </div>
    </header>

    <section class="section resources">
      <h5 class="section-title">资源</h5>
      <button type="button" class="bag-btn" title="快捷键 E" @click="openWarehouse">
        打开背包（仓库）
        <kbd class="key-hint">E</kbd>
      </button>
      <div class="res-grid">
        <div class="res-cell">
          <span class="res-k">灵石</span>
          <span class="res-v gold">{{ user.user?.spiritStones ?? 0 }}</span>
        </div>
        <div class="res-cell">
          <span class="res-k">体力</span>
          <span class="res-v">{{ user.user?.stamina ?? 0 }} / {{ user.user?.staminaMax ?? 160 }}</span>
        </div>
      </div>
    </section>

    <section class="section vitals">
      <h5 class="section-title">战斗状态</h5>
      <div class="bar-row">
        <div class="bar-head">
          <span>气血</span>
          <span class="nums">{{ vitals.hp }} / {{ vitals.maxHp }}</span>
        </div>
        <div class="bar hp"><div class="fill" :style="{ width: `${hpPct}%` }" /></div>
      </div>
      <div class="bar-row">
        <div class="bar-head">
          <span>灵力</span>
          <span class="nums">{{ vitals.mp }} / {{ vitals.maxMp }}</span>
        </div>
        <div class="bar mp"><div class="fill" :style="{ width: `${mpPct}%` }" /></div>
      </div>
      <button
        type="button"
        class="restore-btn"
        :disabled="restoreBusy || vitalsFull || !canAffordRestore"
        @click="restoreVitals"
      >
        {{
          restoreBusy
            ? '恢复中…'
            : vitalsFull
              ? '气血灵力已满'
              : `花费 ${RESTORE_COST} 灵石回满`
        }}
      </button>
      <p v-if="!vitalsFull && !canAffordRestore" class="restore-hint">灵石不足（需 {{ RESTORE_COST }}）</p>
    </section>

    <section v-if="cult" class="section cultivation">
      <h5 class="section-title">修为</h5>
      <template v-if="expNeed != null">
        <div class="bar-head">
          <span>层内经验</span>
          <span class="nums">{{ expCur }} / {{ expNeed }}（{{ expPct }}%）</span>
        </div>
        <div class="bar exp"><div class="fill" :style="{ width: `${expPct}%` }" /></div>
        <p class="sub">距下一层还需 {{ Math.max(0, expNeed - expCur) }} 经验</p>
      </template>
      <p v-else class="sub">已达当前境界顶层</p>
      <ul v-if="injuries.length" class="injury-list">
        <li v-for="(inj, i) in injuries" :key="i">
          {{ inj.name }}
          <template v-if="inj.expPenaltyPercent">（经验 -{{ inj.expPenaltyPercent }}%）</template>
        </li>
      </ul>
    </section>

    <StatAllocatePanel />

    <section v-if="statRows.length" class="section battle-stats">
      <h5 class="section-title">五维属性</h5>
      <div class="stat-grid">
        <div v-for="row in statRows" :key="row.key" class="stat-cell">
          <span class="stat-k">{{ row.key }}</span>
          <div class="stat-val-wrap">
            <span class="stat-v">{{ row.val }}</span>
            <span v-for="(tag, i) in row.tags" :key="i" class="stat-bonus" :class="tag.kind">
              {{ tag.text }}
            </span>
          </div>
          <span class="stat-tip">{{ row.tip }}</span>
        </div>
      </div>
    </section>

    <section class="section warehouse">
      <h5 class="section-title">仓库概览</h5>
      <div class="inv-grid">
        <div v-for="cell in inventorySummary" :key="cell.label" class="inv-cell">
          <span class="inv-k">{{ cell.label }}</span>
          <span class="inv-v">{{ cell.count }}</span>
        </div>
      </div>
    </section>
  </aside>
</template>

<style scoped>
.profile-panel {
  background: linear-gradient(165deg, rgba(22, 30, 52, 0.98), rgba(12, 16, 32, 0.98));
  border: 1px solid rgba(201, 162, 39, 0.4);
  border-radius: 12px;
  padding: 1rem 1.1rem 1.15rem;
  font-size: 0.82rem;
  min-width: 280px;
  max-width: 360px;
}

.profile-head {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  margin-bottom: 0.85rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid rgba(201, 162, 39, 0.2);
}

.head-portrait {
  flex-shrink: 0;
  border: 2px solid rgba(201, 162, 39, 0.55);
}

.head-meta {
  min-width: 0;
}

.profile-title {
  margin: 0 0 0.15rem;
  color: #f0e6c8;
  font-size: 1.05rem;
}

.realm {
  margin: 0;
  color: #7fdbca;
  font-size: 0.88rem;
}

.sect-line {
  margin: 0.25rem 0 0;
  color: #aaa;
  font-size: 0.78rem;
}

.section {
  margin-bottom: 0.75rem;
}

.section:last-child {
  margin-bottom: 0;
}

.section-title {
  margin: 0 0 0.45rem;
  font-size: 0.72rem;
  font-weight: 600;
  color: #c9a227;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.bag-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  width: 100%;
  margin-bottom: 0.55rem;
  padding: 0.45rem 0.65rem;
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 8px;
  background: rgba(61, 90, 128, 0.35);
  color: #e8c547;
  font-size: 0.82rem;
  cursor: pointer;
}
.bag-btn:hover {
  background: rgba(201, 162, 39, 0.18);
  border-color: #c9a227;
}
.key-hint {
  padding: 0.05rem 0.35rem;
  border-radius: 4px;
  font-size: 0.68rem;
  font-family: inherit;
  color: #aaa;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid #3d5a80;
}

.res-grid,
.inv-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem;
}

.res-cell,
.inv-cell {
  padding: 0.4rem 0.5rem;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(42, 63, 95, 0.6);
  border-radius: 6px;
}

.res-k,
.inv-k {
  display: block;
  font-size: 0.7rem;
  color: #888;
}

.res-v,
.inv-v {
  font-weight: 600;
  color: #eee;
}

.res-v.gold {
  color: #e8c547;
}

.bar-row {
  margin-bottom: 0.5rem;
}

.bar-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 0.2rem;
  font-size: 0.75rem;
  color: #aaa;
}

.nums {
  color: #ccc;
  font-variant-numeric: tabular-nums;
}

.bar {
  height: 9px;
  background: #0f1424;
  border-radius: 5px;
  overflow: hidden;
}

.bar .fill {
  height: 100%;
  transition: width 0.25s;
}

.bar.hp .fill {
  background: linear-gradient(90deg, #8b3030, #e85a5a);
}

.bar.mp .fill {
  background: linear-gradient(90deg, #2a4080, #5b9bd5);
}

.restore-btn {
  width: 100%;
  margin-top: 0.55rem;
  padding: 0.45rem 0.6rem;
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 8px;
  background: rgba(201, 162, 39, 0.12);
  color: #e8c547;
  font-size: 0.78rem;
  cursor: pointer;
}
.restore-btn:hover:not(:disabled) {
  background: rgba(201, 162, 39, 0.22);
}
.restore-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.restore-hint {
  margin: 0.35rem 0 0;
  font-size: 0.7rem;
  color: #a55;
}

.bar.exp .fill {
  background: linear-gradient(90deg, #3a5a40, #7fdbca);
}

.sub {
  margin: 0.35rem 0 0;
  font-size: 0.72rem;
  color: #666;
}

.injury-list {
  margin: 0.5rem 0 0;
  padding-left: 1rem;
  color: #f88;
  font-size: 0.75rem;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.4rem;
}

.stat-cell {
  text-align: center;
  padding: 0.45rem 0.25rem;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid rgba(42, 63, 95, 0.5);
  border-radius: 6px;
}

.stat-k {
  display: block;
  font-size: 0.68rem;
  color: #888;
}

.stat-val-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: center;
  gap: 0.15rem 0.35rem;
  margin: 0.1rem 0;
}

.stat-v {
  font-size: 1rem;
  font-weight: 700;
  color: #f0e6c8;
}

.stat-bonus {
  font-size: 0.62rem;
  font-weight: 600;
}
.stat-bonus.sect {
  color: #7fdbca;
}
.stat-bonus.equip {
  color: #c9a227;
}
.stat-bonus.buff {
  color: #9cdcfe;
}

.stat-tip {
  display: block;
  font-size: 0.62rem;
  color: #555;
}
</style>
