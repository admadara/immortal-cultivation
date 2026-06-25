<script setup>
import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import { computeFloatingPosition } from '../utils/floatingPlacement.js'

const STAT_KEYS = ['力量', '耐力', '敏捷', '灵力', '精神']

const DERIVED_ROWS = [
  { key: 'bodyResist', label: '体抗' },
  { key: 'arcaneResist', label: '法抗' },
  { key: 'hitBonus', label: '命中' },
  { key: 'dodge', label: '闪避' },
]

const props = defineProps({
  show: { type: Boolean, default: false },
  anchorEl: { type: Object, default: null },
  unit: { type: Object, default: null },
  hp: { type: Number, default: 0 },
  mp: { type: Number, default: 0 },
  floats: { type: Array, default: () => [] },
})

const tipEl = ref(null)
const tipPos = ref({ top: 0, left: 0 })

const title = computed(() => {
  const u = props.unit
  if (!u) return ''
  const realm = u.realmLabel ?? u.realmName ?? ''
  return realm ? `${u.name} · ${realm}` : u.name
})

const sideLabel = computed(() => {
  const t = props.unit?.type
  if (t === 'player') return '修士'
  if (t === 'pet') return '妖兽'
  if (t === 'monster') return '敌对'
  return props.unit?.side === 'party' ? '己方' : '敌方'
})

const statRows = computed(() => {
  const s = props.unit?.stats ?? {}
  return STAT_KEYS.map((k) => ({ key: k, value: Math.floor(s[k] ?? 0) }))
})

const derivedRows = computed(() => {
  const s = props.unit?.stats ?? {}
  return DERIVED_ROWS.map(({ key, label }) => ({
    label,
    value: Math.floor(s[key] ?? 0),
  }))
})

const buffRows = computed(() => {
  const u = props.unit
  if (!u) return []
  const rows = []
  const csb = u.combatStatBuffs ?? {}
  for (const k of STAT_KEYS) {
    const v = csb[k] ?? 0
    if (v > 0) rows.push({ id: `stat_${k}`, label: k, text: `+${v}`, kind: 'stat' })
  }
  if ((u.shield ?? 0) > 0) {
    rows.push({
      id: 'shield',
      label: '护体',
      text: `${Math.floor(u.shield)}`,
      kind: 'shield',
    })
  }
  return rows
})

const floatRows = computed(() =>
  (props.floats ?? []).map((f) => ({
    id: f.id,
    text: f.text,
    kind: f.kind ?? 'buff',
  }))
)

const hpPct = computed(() => {
  const max = props.unit?.maxHp ?? 1
  return Math.max(0, Math.min(100, (props.hp / max) * 100))
})

const mpPct = computed(() => {
  const max = props.unit?.maxMp ?? 1
  if (max <= 0) return 0
  return Math.max(0, Math.min(100, (props.mp / max) * 100))
})

function removeListeners() {
  window.removeEventListener('scroll', reposition, true)
  window.removeEventListener('resize', reposition)
}

async function reposition() {
  if (!props.anchorEl || !tipEl.value) return
  const ar = props.anchorEl.getBoundingClientRect()
  const tr = tipEl.value.getBoundingClientRect()
  if (tr.width < 1) {
    await nextTick()
    return reposition()
  }
  const result = computeFloatingPosition(ar, tr.width, tr.height, { gap: 10 })
  tipPos.value = { top: result.top, left: result.left }
}

watch(
  () => [props.show, props.anchorEl, props.unit?.unitId, props.hp, props.mp, props.floats?.length],
  async ([show]) => {
    if (!show) {
      removeListeners()
      return
    }
    await nextTick()
    await reposition()
    window.addEventListener('scroll', reposition, true)
    window.addEventListener('resize', reposition)
  }
)

onUnmounted(removeListeners)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="show && unit"
      ref="tipEl"
      class="combat-unit-tip"
      role="tooltip"
      :style="{ top: `${tipPos.top}px`, left: `${tipPos.left}px` }"
      @mouseenter.stop
    >
      <header class="tip-head">
        <span class="tip-side" :class="`tip-side--${unit.side}`">{{ sideLabel }}</span>
        <h4 class="tip-title">{{ title }}</h4>
      </header>

      <section class="tip-block">
        <p class="tip-label">气血 / 灵力</p>
        <div class="vital-row">
          <span class="vital-name">气血</span>
          <div class="vital-bar">
            <div class="vital-fill vital-fill--hp" :style="{ width: `${hpPct}%` }" />
          </div>
          <span class="vital-num">{{ hp }} / {{ unit.maxHp }}</span>
        </div>
        <div v-if="(unit.maxMp ?? 0) > 0" class="vital-row">
          <span class="vital-name">灵力</span>
          <div class="vital-bar">
            <div class="vital-fill vital-fill--mp" :style="{ width: `${mpPct}%` }" />
          </div>
          <span class="vital-num">{{ mp }} / {{ unit.maxMp }}</span>
        </div>
      </section>

      <section class="tip-block">
        <p class="tip-label">战斗属性</p>
        <div class="stat-grid">
          <span v-for="row in statRows" :key="row.key" class="stat-chip">
            {{ row.key }} <strong>{{ row.value }}</strong>
          </span>
        </div>
        <div class="derived-row">
          <span v-for="row in derivedRows" :key="row.label" class="derived-chip">
            {{ row.label }} {{ row.value }}
          </span>
        </div>
      </section>

      <section v-if="buffRows.length" class="tip-block">
        <p class="tip-label">本场增益</p>
        <ul class="buff-list">
          <li v-for="b in buffRows" :key="b.id" class="buff-pill" :class="`buff-pill--${b.kind}`">
            <span class="buff-name">{{ b.label }}</span>
            <span class="buff-val">{{ b.text }}</span>
          </li>
        </ul>
      </section>

      <section v-if="floatRows.length" class="tip-block">
        <p class="tip-label">浮动效果</p>
        <ul class="float-list">
          <li
            v-for="f in floatRows"
            :key="f.id"
            class="float-pill"
            :class="`float-pill--${f.kind}`"
          >
            {{ f.text }}
          </li>
        </ul>
      </section>

      <p v-if="!buffRows.length && !floatRows.length" class="tip-empty">暂无增益与浮动效果</p>
    </div>
  </Teleport>
</template>

<style scoped>
.combat-unit-tip {
  position: fixed;
  z-index: 11050;
  width: min(268px, 92vw);
  padding: 0.55rem 0.65rem 0.6rem;
  background: rgba(8, 12, 24, 0.97);
  border: 1px solid rgba(201, 162, 39, 0.55);
  border-radius: 10px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.55);
  pointer-events: none;
  font-size: 0.78rem;
  color: #d8dce8;
  line-height: 1.35;
}
.tip-head {
  margin-bottom: 0.45rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid rgba(201, 162, 39, 0.25);
}
.tip-side {
  display: inline-block;
  font-size: 0.62rem;
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
  margin-bottom: 0.2rem;
  letter-spacing: 0.04em;
}
.tip-side--party {
  background: rgba(127, 219, 202, 0.15);
  color: #7fdbca;
}
.tip-side--enemy {
  background: rgba(233, 69, 96, 0.15);
  color: #ff8a9b;
}
.tip-title {
  margin: 0;
  font-size: 0.88rem;
  color: #f0e6c8;
  font-weight: 600;
}
.tip-block {
  margin-bottom: 0.4rem;
}
.tip-label {
  margin: 0 0 0.25rem;
  font-size: 0.68rem;
  color: #c9a227;
  letter-spacing: 0.06em;
}
.vital-row {
  display: grid;
  grid-template-columns: 2.2rem 1fr auto;
  align-items: center;
  gap: 0.35rem;
  margin-bottom: 0.25rem;
}
.vital-name {
  color: #9aa8c4;
  font-size: 0.72rem;
}
.vital-bar {
  height: 6px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 3px;
  overflow: hidden;
}
.vital-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.2s ease;
}
.vital-fill--hp {
  background: linear-gradient(90deg, #8b2942, #e94560);
}
.vital-fill--mp {
  background: linear-gradient(90deg, #1e4a6e, #4a9eff);
}
.vital-num {
  font-size: 0.68rem;
  color: #aab4cc;
  white-space: nowrap;
}
.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.2rem 0.5rem;
}
.stat-chip {
  color: #b8c0d4;
}
.stat-chip strong {
  color: #eee;
  font-weight: 600;
}
.derived-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.45rem;
  margin-top: 0.3rem;
}
.derived-chip {
  font-size: 0.68rem;
  color: #888;
}
.buff-list,
.float-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}
.buff-pill,
.float-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  font-size: 0.7rem;
  border: 1px solid transparent;
}
.buff-pill--stat {
  background: rgba(127, 219, 202, 0.12);
  border-color: rgba(127, 219, 202, 0.35);
  color: #7fdbca;
}
.buff-pill--shield {
  background: rgba(201, 162, 39, 0.12);
  border-color: rgba(201, 162, 39, 0.4);
  color: #e8d48a;
}
.float-pill {
  animation: float-pill-pulse 1.2s ease-in-out infinite;
}
.float-pill--damage {
  background: rgba(255, 107, 107, 0.15);
  border-color: rgba(255, 107, 107, 0.4);
  color: #ff8a8a;
}
.float-pill--buff {
  background: rgba(127, 219, 202, 0.15);
  border-color: rgba(127, 219, 202, 0.45);
  color: #9ef0e0;
}
.float-pill--miss {
  background: rgba(170, 170, 170, 0.12);
  border-color: rgba(170, 170, 170, 0.35);
  color: #bbb;
}
.float-pill--death {
  background: rgba(201, 162, 39, 0.15);
  border-color: rgba(201, 162, 39, 0.45);
  color: #e8d48a;
}
.buff-name {
  opacity: 0.85;
}
.buff-val {
  font-weight: 700;
}
.tip-empty {
  margin: 0.2rem 0 0;
  font-size: 0.68rem;
  color: #666;
}
@keyframes float-pill-pulse {
  0%,
  100% {
    opacity: 1;
    transform: translateY(0);
  }
  50% {
    opacity: 0.75;
    transform: translateY(-2px);
  }
}
</style>
