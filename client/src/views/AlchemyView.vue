<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useUserStore } from '../stores/user.js'
import { useAlchemyStore } from '../stores/alchemy.js'
import { api } from '../api/client.js'
import ItemIcon from '../components/ItemIcon.vue'
import ItemPickerModal from '../components/ItemPickerModal.vue'
import ItemSlot from '../components/ItemSlot.vue'
import { publicAssetUrl } from '../utils/publicAsset.js'

defineProps({ embedded: { type: Boolean, default: false } })

const FURNACE_IMG = publicAssetUrl('/assets/ui/alchemy/alchemy-furnace.png')
const RARITY_ORDER = ['平凡', '珍品', '稀有', '传说', '仙珍']
const IGNITE_MS = 2000

const user = useUserStore()
const alchemy = useAlchemyStore()

/** pick 选鼎火 → ignite 开炉动画 → workshop 由 session 驱动 */
const setupStep = ref('pick')
const cauldronId = ref(null)
const fireId = ref(null)
const showCauldronPicker = ref(false)
const showFirePicker = ref(false)
const showRecipeModal = ref(false)
const recipes = ref([])
const err = ref('')
const herbFx = ref(false)
const pillFx = ref(false)
let igniteTimer = null

const ATTRS = ['金', '木', '水', '火', '土', '阴', '阳']

const selectedCauldron = computed(() =>
  user.cauldrons.find((x) => x.id === cauldronId.value) ?? null
)
const selectedFire = computed(() => user.fires.find((x) => x.id === fireId.value) ?? null)
const bothReady = computed(() => !!cauldronId.value && !!fireId.value)

const sortedHerbs = computed(() =>
  [...user.herbs].sort((a, b) => {
    const ra = RARITY_ORDER.indexOf(a.rarity)
    const rb = RARITY_ORDER.indexOf(b.rarity)
    if (ra !== rb) return ra - rb
    return (a.name || '').localeCompare(b.name || '', 'zh')
  })
)

const liquidRows = computed(() => {
  if (!alchemy.session?.liquid) return ATTRS.map((k) => ({ k, v: 0 }))
  return ATTRS.map((a) => ({ k: a, v: alchemy.session.liquid[a] ?? 0 }))
})

const isActive = computed(() => alchemy.session?.status === 'active')
const showWorkshop = computed(() => isActive.value)
const showPick = computed(() => !isActive.value && setupStep.value === 'pick')
const showIgnite = computed(() => !isActive.value && setupStep.value === 'ignite')

watch(
  () => alchemy.pillItem,
  (p) => {
    if (p) {
      pillFx.value = true
      setTimeout(() => {
        pillFx.value = false
      }, 2200)
    }
  }
)

watch(isActive, (active) => {
  if (active) setupStep.value = 'pick'
})

onMounted(async () => {
  await user.refresh()
  await alchemy.loadSession()
  if (alchemy.session?.status === 'active') {
    setupStep.value = 'pick'
  }
  try {
    const data = await api.alchemyRecipes()
    recipes.value = data.recipes ?? []
  } catch {
    recipes.value = []
  }
})

onUnmounted(() => {
  alchemy.stopAuto()
  if (igniteTimer) clearTimeout(igniteTimer)
})

function clearIgniteTimer() {
  if (igniteTimer) {
    clearTimeout(igniteTimer)
    igniteTimer = null
  }
}

async function beginIgnite() {
  if (!bothReady.value || setupStep.value !== 'pick') return
  err.value = ''
  setupStep.value = 'ignite'
  clearIgniteTimer()
  igniteTimer = setTimeout(async () => {
    igniteTimer = null
    try {
      await alchemy.start(cauldronId.value, fireId.value)
      setupStep.value = 'pick'
    } catch (e) {
      err.value = e.message
      setupStep.value = 'pick'
    }
  }, IGNITE_MS)
}

async function addHerb(itemId) {
  err.value = ''
  herbFx.value = true
  setTimeout(() => {
    herbFx.value = false
  }, 700)
  try {
    await alchemy.addHerb(itemId)
  } catch (e) {
    err.value = e.message
  }
}

async function consolidate() {
  err.value = ''
  try {
    await alchemy.consolidate()
  } catch (e) {
    err.value = e.message
  }
}
</script>

<template>
  <div class="alchemy-page" :class="{ embedded }">
    <header v-if="!embedded" class="page-head">
      <h2>炼丹炉</h2>
      <button type="button" class="link-btn" @click="showRecipeModal = true">丹方典籍</button>
    </header>
    <p v-if="err" class="err">{{ err }}</p>

    <Transition name="pill-burst">
      <div v-if="alchemy.pillItem && pillFx" class="pill-fx-overlay">
        <ItemIcon :item="alchemy.pillItem" :rarity="alchemy.pillItem.rarity" size="lg" />
        <span>成丹！</span>
      </div>
    </Transition>

    <p v-if="alchemy.pillItem && !pillFx" class="ok pill-ok">
      <ItemIcon :item="alchemy.pillItem" :rarity="alchemy.pillItem.rarity" size="sm" />
      入仓：{{ alchemy.pillItem.name }}
      <span v-if="alchemy.pillItem.meta?.isWaste" class="hint">（废丹可百宝阁回收）</span>
      <span v-else-if="alchemy.result?.candidateCount != null" class="hint">
        · 候选 {{ alchemy.result.candidateCount }} 种
      </span>
    </p>

    <!-- 步骤一：左右选鼎 / 选火 -->
    <Transition name="step-fade" mode="out-in">
      <section v-if="showPick" key="pick" class="setup-pick panel">
        <p class="setup-title">开炉准备</p>
        <p class="setup-sub muted">请先选定药鼎与丹火，再进入炼丹</p>
        <div class="pick-duo">
          <button
            type="button"
            class="pick-slot"
            :class="{ ready: cauldronId, active: showCauldronPicker }"
            @click="showCauldronPicker = true"
          >
            <span class="slot-label">药鼎</span>
            <div class="slot-visual">
              <ItemIcon
                v-if="selectedCauldron"
                :item="selectedCauldron"
                :rarity="selectedCauldron.rarity"
                size="md"
              />
              <span v-else class="slot-placeholder">?</span>
            </div>
            <span class="slot-name">{{ selectedCauldron?.name ?? '点击选择' }}</span>
            <span v-if="selectedCauldron" class="slot-meta">{{ selectedCauldron.rarity }}</span>
          </button>

          <div class="pick-bridge" aria-hidden="true">
            <span class="bridge-line" />
            <span class="bridge-icon" :class="{ lit: bothReady }">炼</span>
            <span class="bridge-line" />
          </div>

          <button
            type="button"
            class="pick-slot"
            :class="{ ready: fireId, active: showFirePicker }"
            @click="showFirePicker = true"
          >
            <span class="slot-label">丹火</span>
            <div class="slot-visual">
              <ItemIcon
                v-if="selectedFire"
                :item="selectedFire"
                :rarity="selectedFire.rarity"
                size="md"
              />
              <span v-else class="slot-placeholder">火</span>
            </div>
            <span class="slot-name">{{ selectedFire?.name ?? '点击选择' }}</span>
            <span v-if="selectedFire" class="slot-meta">火种 {{ selectedFire.fuelRemaining ?? '—' }}</span>
          </button>
        </div>
        <button
          type="button"
          class="primary start-btn"
          :disabled="!bothReady"
          @click="beginIgnite"
        >
          {{ bothReady ? '开炉炼丹' : '请先选齐药鼎与丹火' }}
        </button>
      </section>

      <!-- 步骤二：点火过渡 -->
      <section v-else-if="showIgnite" key="ignite" class="ignite-stage panel">
        <div class="ignite-glow" aria-hidden="true" />
        <div class="furnace-stage">
          <img :src="FURNACE_IMG" alt="" class="furnace-img furnace-img--ignite" />
          <span class="flame-ring" aria-hidden="true" />
          <span class="flame-ring flame-ring--2" aria-hidden="true" />
        </div>
        <p class="ignite-text">丹火归炉，灵气汇聚…</p>
        <p v-if="selectedCauldron && selectedFire" class="ignite-sub muted">
          {{ selectedCauldron.name }} · {{ selectedFire.name }}
        </p>
      </section>
    </Transition>

    <!-- 步骤三：正式炼丹 -->
    <Transition name="workshop-in">
      <section v-if="showWorkshop" class="workshop panel">
        <div class="workshop-left">
          <div
            class="furnace-wrap"
            :class="{
              'furnace-wrap--herb': herbFx,
              'furnace-wrap--heat': alchemy.session.temperature > alchemy.session.TMax * 0.7,
            }"
          >
            <img :src="FURNACE_IMG" alt="" class="furnace-img" />
            <span v-if="herbFx" class="herb-spark" aria-hidden="true" />
          </div>
          <div class="furnace-stats">
            <span>第 {{ alchemy.session.tick }} 息</span>
            <span :class="{ warn: alchemy.session.temperature > alchemy.session.TMax }">
              炉温 {{ Math.round(alchemy.session.temperature) }}/{{ alchemy.session.TMax }}
            </span>
            <span>火种 {{ alchemy.session.fuelRemaining }}</span>
            <span>鼎内 {{ alchemy.session.cauldronCount }} 味</span>
            <span v-if="alchemy.autoTick" class="auto-tag">自动 3s</span>
          </div>
          <button type="button" class="gold consolidate-btn" @click="consolidate">凝丹</button>
        </div>

        <div class="workshop-right">
          <div class="liquid-panel">
            <h4>药液（实时）</h4>
            <div class="liquid-grid">
              <div
                v-for="row in liquidRows"
                :key="row.k"
                class="liquid-cell"
                :class="{ hot: row.v > 0, pulse: row.v > 0 }"
              >
                <span class="lk">{{ row.k }}</span>
                <span class="lv">{{ row.v }}</span>
              </div>
            </div>
          </div>

          <div class="herb-panel">
            <h4>投入药材 <small class="muted">按品质 · 名称</small></h4>
            <div v-if="sortedHerbs.length" class="herb-grid">
              <button
                v-for="h in sortedHerbs"
                :key="h.id"
                type="button"
                class="herb-cell"
                :title="h.name"
                @click="addHerb(h.id)"
              >
                <ItemSlot :item="h" />
              </button>
            </div>
            <p v-else class="muted">仓库无药草</p>
          </div>
        </div>
      </section>
    </Transition>

    <ItemPickerModal
      :show="showCauldronPicker"
      title="选择药鼎"
      :items="user.cauldrons"
      :selected-id="cauldronId"
      empty-text="仓库暂无药鼎"
      @select="(c) => (cauldronId = c.id)"
      @close="showCauldronPicker = false"
    />
    <ItemPickerModal
      :show="showFirePicker"
      title="选择丹火"
      :items="user.fires"
      :selected-id="fireId"
      empty-text="仓库暂无丹火"
      @select="(f) => (fireId = f.id)"
      @close="showFirePicker = false"
    />

    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showRecipeModal" class="recipe-backdrop" @click.self="showRecipeModal = false">
          <div class="recipe-panel xiuxian-scroll" role="dialog">
            <header>
              <h3>丹方典籍</h3>
              <button type="button" class="x" @click="showRecipeModal = false">×</button>
            </header>
            <p class="recipe-hint muted">全部丹方已开放查阅；凝丹时药液满足条件即可进入候选池</p>
            <div class="recipe-grid">
              <button
                v-for="r in recipes"
                :key="r.id"
                type="button"
                class="recipe-card"
                :class="`rarity-${r.rarity}`"
              >
                <strong>{{ r.name }}</strong>
                <span class="r-tag">{{ r.rarity }}</span>
                <p class="req">成丹：{{ r.liquidText }}</p>
                <p v-if="r.note" class="note">{{ r.note }}</p>
                <p v-if="r.minRealm" class="note">境界 ≥ {{ r.minRealm }}</p>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.alchemy-page {
  width: 100%;
  max-width: 1100px;
}
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.link-btn {
  background: transparent;
  border: 1px solid #c9a227;
  color: #e8d5a3;
  padding: 0.35rem 0.85rem;
  border-radius: 6px;
  cursor: pointer;
}
.panel {
  background: #16213e;
  border: 1px solid #2a3f5f;
  border-radius: 12px;
  padding: 1rem;
}

/* 透明丹炉：容器不设底色，仅 drop-shadow */
.furnace-wrap,
.furnace-stage {
  position: relative;
  background: transparent;
}
.furnace-img {
  display: block;
  width: 200px;
  max-width: 100%;
  height: auto;
  object-fit: contain;
  background: transparent;
  filter: drop-shadow(0 10px 24px rgba(0, 0, 0, 0.45))
    drop-shadow(0 0 28px rgba(201, 162, 39, 0.2));
}

.setup-pick {
  text-align: center;
}
.setup-title {
  margin: 0 0 0.25rem;
  font-size: 1.15rem;
  color: #f0e6c8;
}
.setup-sub {
  margin: 0 0 1.25rem;
}
.pick-duo {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 0.75rem;
  align-items: stretch;
  max-width: 640px;
  margin: 0 auto 1.25rem;
}
@media (max-width: 560px) {
  .pick-duo {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto auto;
  }
  .pick-bridge {
    flex-direction: row;
    padding: 0.25rem 0;
  }
  .bridge-line {
    width: 40px;
    height: 2px;
  }
}
.pick-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem 0.75rem;
  border: 2px dashed #3a5080;
  border-radius: 12px;
  background: rgba(15, 22, 40, 0.65);
  color: #ddd;
  cursor: pointer;
  transition:
    border-color 0.2s,
    background 0.2s,
    transform 0.15s,
    box-shadow 0.2s;
}
.pick-slot:hover {
  border-color: #5a78a8;
  transform: translateY(-2px);
}
.pick-slot.ready {
  border-style: solid;
  border-color: #c9a227;
  background: rgba(201, 162, 39, 0.06);
  box-shadow: 0 0 20px rgba(201, 162, 39, 0.12);
}
.slot-label {
  font-size: 0.9rem;
  color: #c9a227;
  letter-spacing: 0.12em;
}
.slot-visual {
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.25);
}
.slot-placeholder {
  font-size: 1.8rem;
  color: #556;
}
.slot-name {
  font-weight: 600;
  color: #eee;
}
.slot-meta {
  font-size: 0.78rem;
  color: #888;
}
.pick-bridge {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.25rem;
}
.bridge-line {
  width: 2px;
  height: 36px;
  background: linear-gradient(180deg, transparent, #3a5080, transparent);
  transition: background 0.3s;
}
.bridge-icon {
  width: 36px;
  height: 36px;
  line-height: 36px;
  border-radius: 50%;
  border: 1px solid #3a5080;
  color: #6a8;
  font-size: 0.95rem;
  transition:
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}
.bridge-icon.lit {
  border-color: #c9a227;
  color: #f0e6c8;
  box-shadow: 0 0 16px rgba(201, 162, 39, 0.45);
}
.bridge-icon.lit + .bridge-line,
.pick-bridge:has(.lit) .bridge-line {
  background: linear-gradient(180deg, transparent, #c9a227, transparent);
}
.start-btn {
  min-width: 200px;
  padding: 0.55rem 1.5rem;
  border: none;
  border-radius: 8px;
  background: #c9a227;
  color: #1a1a1a;
  font-weight: 600;
  cursor: pointer;
}
.start-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ignite-stage {
  position: relative;
  min-height: 320px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.ignite-glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center 55%, rgba(233, 120, 60, 0.25), transparent 65%);
  animation: glow-pulse 1s ease-in-out infinite;
  pointer-events: none;
}
@keyframes glow-pulse {
  50% {
    opacity: 0.7;
  }
}
.furnace-stage {
  z-index: 1;
  animation: furnace-rise 1.8s ease-out forwards;
}
.furnace-img--ignite {
  width: 220px;
  animation: furnace-ignite 1.8s ease-out forwards;
}
@keyframes furnace-rise {
  from {
    opacity: 0;
    transform: translateY(24px) scale(0.88);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@keyframes furnace-ignite {
  0% {
    filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.4)) brightness(0.7);
  }
  40% {
    filter: drop-shadow(0 0 32px rgba(233, 140, 60, 0.7)) brightness(1.15);
  }
  100% {
    filter: drop-shadow(0 0 24px rgba(201, 162, 39, 0.5)) brightness(1);
  }
}
.flame-ring {
  position: absolute;
  left: 50%;
  top: 42%;
  width: 120px;
  height: 120px;
  margin: -60px 0 0 -60px;
  border-radius: 50%;
  border: 2px solid rgba(255, 160, 80, 0.5);
  animation: ring-expand 1.6s ease-out infinite;
  pointer-events: none;
}
.flame-ring--2 {
  animation-delay: 0.5s;
}
@keyframes ring-expand {
  0% {
    transform: scale(0.5);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.4);
    opacity: 0;
  }
}
.ignite-text {
  z-index: 1;
  margin: 1rem 0 0.25rem;
  font-size: 1.1rem;
  color: #f0d8a8;
  letter-spacing: 0.2em;
  animation: text-fade 1.2s ease-in-out infinite alternate;
}
.ignite-sub {
  z-index: 1;
}
@keyframes text-fade {
  from {
    opacity: 0.65;
  }
  to {
    opacity: 1;
  }
}

.step-fade-enter-active,
.step-fade-leave-active {
  transition:
    opacity 0.35s ease,
    transform 0.35s ease;
}
.step-fade-enter-from {
  opacity: 0;
  transform: translateY(12px);
}
.step-fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
.workshop-in-enter-active {
  transition:
    opacity 0.5s ease 0.1s,
    transform 0.5s ease 0.1s;
}
.workshop-in-enter-from {
  opacity: 0;
  transform: scale(0.97);
}

.workshop {
  display: grid;
  grid-template-columns: minmax(200px, 280px) 1fr;
  gap: 1.25rem;
  align-items: start;
}
@media (max-width: 720px) {
  .workshop {
    grid-template-columns: 1fr;
  }
}
.workshop-left {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}
.furnace-wrap {
  transition: filter 0.35s;
}
.furnace-wrap--herb {
  filter: brightness(1.15) drop-shadow(0 0 16px rgba(127, 219, 202, 0.5));
}
.furnace-wrap--heat {
  filter: drop-shadow(0 0 12px rgba(233, 69, 96, 0.45));
}
.herb-spark {
  position: absolute;
  inset: 20% 25%;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(127, 219, 202, 0.6), transparent 70%);
  animation: spark 0.65s ease-out;
  pointer-events: none;
}
@keyframes spark {
  0% {
    opacity: 0;
    transform: scale(0.5);
  }
  40% {
    opacity: 1;
    transform: scale(1.1);
  }
  100% {
    opacity: 0;
    transform: scale(1.4);
  }
}
.furnace-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.65rem;
  font-size: 0.82rem;
  color: #9ab;
  justify-content: center;
}
.furnace-stats .warn {
  color: #f88;
}
.auto-tag {
  color: #7fdbca;
}
.consolidate-btn {
  width: 100%;
  max-width: 200px;
  padding: 0.55rem 1rem;
  border: none;
  border-radius: 8px;
  background: #e94560;
  color: #fff;
  cursor: pointer;
  font-weight: 600;
}
.liquid-panel h4,
.herb-panel h4 {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
  color: #ccc;
}
.liquid-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.35rem;
  margin-bottom: 1rem;
}
@media (max-width: 600px) {
  .liquid-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}
.liquid-cell {
  text-align: center;
  padding: 0.35rem 0.2rem;
  background: #0f1a2e;
  border-radius: 6px;
  border: 1px solid #2a3f5f;
  transition:
    border-color 0.2s,
    background 0.2s;
}
.liquid-cell.hot {
  border-color: #7fdbca;
  background: rgba(127, 219, 202, 0.08);
}
.liquid-cell.pulse.hot .lv {
  animation: lv-pulse 1.2s ease-in-out infinite;
}
@keyframes lv-pulse {
  50% {
    color: #7fdbca;
  }
}
.lk {
  display: block;
  font-size: 0.75rem;
  color: #888;
}
.lv {
  font-size: 1rem;
  font-weight: 600;
  color: #eee;
}
.herb-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
  gap: 0.5rem;
  max-height: 320px;
  overflow-y: auto;
}
.herb-cell {
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  border-radius: 8px;
  transition: transform 0.12s;
}
.herb-cell:hover {
  transform: scale(1.06);
}
.pill-fx-overlay {
  position: fixed;
  inset: 0;
  z-index: 9000;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  background: rgba(8, 12, 24, 0.55);
  pointer-events: none;
  font-size: 1.4rem;
  color: #f0e6c8;
  text-shadow: 0 0 20px rgba(201, 162, 39, 0.8);
}
.pill-burst-enter-active {
  animation: burst-in 0.4s ease-out;
}
.pill-burst-leave-active {
  animation: burst-out 0.5s ease-in;
}
@keyframes burst-in {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes burst-out {
  to {
    opacity: 0;
    transform: scale(1.2);
  }
}
.recipe-backdrop {
  position: fixed;
  inset: 0;
  z-index: 8000;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.recipe-panel {
  width: min(720px, 96vw);
  max-height: 80vh;
  overflow: auto;
  background: #16213e;
  border: 1px solid #c9a227;
  border-radius: 12px;
  padding: 1rem;
}
.recipe-panel header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.recipe-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 0.65rem;
}
.recipe-card {
  text-align: left;
  padding: 0.65rem;
  border-radius: 8px;
  border: 1px solid #3a5080;
  background: #1a2a44;
  color: #ddd;
  cursor: default;
}
.recipe-card strong {
  display: block;
  color: #f0e6c8;
}
.r-tag {
  font-size: 0.75rem;
  color: #c9a227;
}
.req {
  font-size: 0.82rem;
  margin: 0.35rem 0 0;
  color: #9fd;
}
.note {
  font-size: 0.78rem;
  color: #888;
  margin: 0.2rem 0 0;
}
.err {
  color: #f66;
}
.ok {
  color: #7fdbca;
}
.muted {
  color: #666;
  font-size: 0.85rem;
}
.hint {
  color: #888;
  font-size: 0.85rem;
}
.x {
  background: none;
  border: none;
  color: #aaa;
  font-size: 1.4rem;
  cursor: pointer;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
