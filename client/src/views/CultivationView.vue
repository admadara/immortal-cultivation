<script setup>
import { ref, onMounted, computed } from 'vue'
import { useUserStore } from '../stores/user.js'
import { api } from '../api/client.js'
import PillEffectPreview from '../components/PillEffectPreview.vue'
import PillConsumeOverlay from '../components/PillConsumeOverlay.vue'
import ItemIcon from '../components/ItemIcon.vue'

defineProps({ embedded: { type: Boolean, default: false } })

const user = useUserStore()
const err = ref('')
const ok = ref('')

const pills = computed(() => user.inventory.filter((i) => i.type === '丹药'))
const cult = computed(() => user.user?.cultivation)

const previewOpen = ref(false)
const previewLoading = ref(false)
const previewData = ref(null)
const previewError = ref('')
const pendingItemId = ref(null)

const overlayShow = ref(false)
const overlayPhase = ref('idle')
const overlayPill = ref({ name: '丹药', rarity: '平凡' })
const overlayEffectLines = ref([])
const overlayResultLines = ref([])
const overlayLevelUp = ref(false)

const ERR_MAP = {
  REALM_TOO_LOW: '境界不足，无法服用此丹',
  LAYER_TOO_LOW: '修为层数不足（需二层及以上）',
  ITEM_NOT_FOUND: '丹药不存在',
  NOT_A_PILL: '不是丹药',
  NOT_ENOUGH_SPIRIT_STONES: '灵石不足',
}

const injuryClearCost = computed(() => {
  const n = cult.value?.injuries?.length ?? 0
  return n * 50
})

async function clearInjuries() {
  err.value = ''
  ok.value = ''
  try {
    const r = await api.clearInjuries()
    await user.refresh()
    if (r.cleared > 0) {
      ok.value = `已驱散 ${r.cleared} 条负面（花费 ${r.cost} 灵石）`
    } else {
      ok.value = '当前无探索负面'
    }
  } catch (e) {
    err.value = ERR_MAP[e.message] || e.message
  }
}

function formatAppliedEffects(effectsApplied) {
  const lines = []
  for (const e of effectsApplied) {
    if (e.type === 'exp') {
      lines.push({
        icon: 'exp',
        text: `修为经验 +${e.gained}`,
        sub: e.craftBonus > 0 ? `含药材成丹加成 +${e.craftBonus}` : null,
      })
    } else if (e.type === 'root_perfection' && e.changes?.length) {
      for (const c of e.changes) {
        lines.push({
          icon: 'root',
          text: `${c.element}灵根 ${c.before}% → ${c.after}%`,
          sub: null,
        })
      }
    } else if (e.type === 'attr') {
      const parts = []
      for (const [k, v] of Object.entries(e.attrs || {})) {
        if (k !== 'type' && k !== 'durationSec' && v != null) parts.push(`${k} +${v}`)
      }
      lines.push({ icon: 'attr', text: `属性 ${parts.join('、')}`, sub: null })
    } else if (e.type === 'attr_random') {
      lines.push({
        icon: 'attr',
        text: `${e.attr} +${e.delta ?? 1}`,
        sub: '随机属性已生效',
      })
    } else if (e.note) {
      lines.push({ icon: 'info', text: e.note, sub: null })
    }
  }
  return lines
}

function hasLevelUp(effectsApplied) {
  return effectsApplied.some((e) => e.levelUps?.length)
}

onMounted(() => user.refresh())

async function openPreview(itemId) {
  previewOpen.value = true
  previewLoading.value = true
  previewData.value = null
  previewError.value = ''
  pendingItemId.value = itemId
  err.value = ''
  try {
    previewData.value = await api.previewPill(itemId)
  } catch (e) {
    previewError.value = ERR_MAP[e.message] || e.message
  } finally {
    previewLoading.value = false
  }
}

function closePreview() {
  previewOpen.value = false
  pendingItemId.value = null
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function confirmConsume() {
  if (!pendingItemId.value || !previewData.value?.canConsume) return
  const itemId = pendingItemId.value
  const prev = previewData.value
  closePreview()

  overlayPill.value = {
    name: prev.item.name,
    rarity: prev.item.rarity,
  }
  overlayEffectLines.value = prev.effects
  overlayResultLines.value = []
  overlayLevelUp.value = false
  overlayPhase.value = 'consuming'
  overlayShow.value = true

  try {
    await sleep(1600)
    const r = await api.consumePill(itemId)
    user.user = r.user
    await user.refresh()

    overlayResultLines.value = formatAppliedEffects(r.effectsApplied)
    overlayLevelUp.value = hasLevelUp(r.effectsApplied)
    overlayPhase.value = 'result'
  } catch (e) {
    overlayShow.value = false
    overlayPhase.value = 'idle'
    err.value = ERR_MAP[e.message] || e.message
  }
}

function closeOverlay() {
  overlayShow.value = false
  overlayPhase.value = 'idle'
}
</script>

<template>
  <div class="page">
    <h2 v-if="!embedded">修炼</h2>

    <section v-if="cult" class="card">
      <h3>境界</h3>
      <p class="realm">{{ cult.realmName }} 第 {{ cult.layer }} 层</p>
      <p class="exp">经验 {{ cult.exp }} / {{ cult.expToNextLayer ?? '已满' }}</p>
      <div class="bar-wrap" v-if="cult.expToNextLayer">
        <div
          class="bar"
          :style="{ width: Math.min(100, (cult.exp / cult.expToNextLayer) * 100) + '%' }"
        />
      </div>
      <p v-if="cult.injuries?.length" class="injuries">
        探索负面：
        <span v-for="(inj, i) in cult.injuries" :key="i">{{ inj.name }}</span>
        <button type="button" class="clear-btn" @click="clearInjuries">
          灵石驱散（{{ injuryClearCost }}）
        </button>
      </p>
      <p v-else-if="cult.expPenaltyPercent" class="injuries muted-hint">
        经验惩罚已随负面到期解除
      </p>
      <p v-if="ok" class="ok">{{ ok }}</p>
      <template v-if="user.user?.battleStats">
        <h4>战斗属性</h4>
        <p class="battle-row">
          力量 {{ user.user.battleStats.力量 }} · 耐力 {{ user.user.battleStats.耐力 }} · 敏捷
          {{ user.user.battleStats.敏捷 }} · 灵力 {{ user.user.battleStats.灵力 }} · 精神
          {{ user.user.battleStats.精神 }}
        </p>
        <p class="muted-hint">
          HP {{ user.user.battleStats.maxHp }} · MP {{ user.user.battleStats.maxMp }}
          <template
            v-if="
              user.user.battleStats.equipmentBonus &&
              Object.keys(user.user.battleStats.equipmentBonus).length
            "
          >
            · 含装备加成
          </template>
        </p>
      </template>
      <h4>灵根</h4>
      <ul class="roots">
        <li v-for="r in cult.roots" :key="r.element">
          <span class="el">{{ r.element }}</span>
          <span class="pct">{{ r.perfection }}%</span>
        </li>
      </ul>
    </section>

    <section class="card">
      <h3>服用丹药</h3>
      <p v-if="err" class="err">{{ err }}</p>
      <ul v-if="pills.length" class="pill-list">
        <li v-for="p in pills" :key="p.id">
          <div class="pill-row">
            <ItemIcon :item="p" :rarity="p.rarity" size="sm" />
            <span>{{ p.name }} <small>({{ p.rarity }})</small></span>
          </div>
          <div class="actions">
            <button type="button" class="ghost" @click="openPreview(p.id)">预览</button>
            <button type="button" @click="openPreview(p.id)">服用</button>
          </div>
        </li>
      </ul>
      <p v-else class="muted">无丹药，请先去炼丹</p>
    </section>

    <PillEffectPreview
      :show="previewOpen"
      :loading="previewLoading"
      :preview="previewData"
      :error="previewError"
      @close="closePreview"
      @confirm="confirmConsume"
    />

    <PillConsumeOverlay
      :show="overlayShow"
      :pill-name="overlayPill.name"
      :rarity="overlayPill.rarity"
      :effect-lines="overlayEffectLines"
      :result-lines="overlayResultLines"
      :level-up="overlayLevelUp"
      :phase="overlayPhase"
      @close="closeOverlay"
    />
  </div>
</template>

<style scoped>
.card {
  background: #16213e;
  padding: 1.25rem;
  border-radius: 10px;
  margin-bottom: 1rem;
  border: 1px solid #2a3f5f;
}
.realm {
  font-size: 1.25rem;
  color: #c9a227;
}
.exp {
  color: #aaa;
}
.bar-wrap {
  height: 8px;
  background: #0f3460;
  border-radius: 4px;
  margin: 0.5rem 0 1rem;
  overflow: hidden;
}
.bar {
  height: 100%;
  background: linear-gradient(90deg, #7fdbca, #c9a227);
  transition: width 0.3s;
}
.roots {
  list-style: none;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.roots li {
  background: #1a1a2e;
  padding: 0.35rem 0.75rem;
  border-radius: 6px;
}
.el {
  color: #7fdbca;
  margin-right: 0.35rem;
}
.pill-list {
  list-style: none;
  padding: 0;
}
.pill-list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0;
  border-bottom: 1px solid #2a3f5f;
}
.pill-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.actions {
  display: flex;
  gap: 0.5rem;
}
.pill-list button {
  padding: 0.35rem 0.8rem;
  background: #3d5a80;
  border: none;
  border-radius: 6px;
  color: #fff;
  cursor: pointer;
}
.pill-list button.ghost {
  background: transparent;
  border: 1px solid #2a3f5f;
  color: #aaa;
}
.err {
  color: #f66;
}
.injuries {
  font-size: 0.85rem;
  color: #f88;
  margin: 0.5rem 0;
}
.clear-btn {
  margin-left: 0.5rem;
  padding: 0.25rem 0.5rem;
  font-size: 0.8rem;
  background: #3d5a80;
  border: none;
  border-radius: 4px;
  color: #fff;
  cursor: pointer;
}
.muted-hint {
  color: #666;
}
.ok {
  color: #7fdbca;
  font-size: 0.9rem;
}
.muted {
  color: #666;
}
small {
  color: #888;
}
</style>
