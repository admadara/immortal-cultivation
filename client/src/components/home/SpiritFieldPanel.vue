<script setup>
import { ref, onMounted, computed } from 'vue'
import { api } from '../../api/client.js'
import { useUserStore } from '../../stores/user.js'
import PickerField from '../PickerField.vue'
import ItemPickerModal from '../ItemPickerModal.vue'

const emit = defineEmits(['message', 'error'])

const user = useUserStore()
const overview = ref(null)
const plantSeedId = ref(null)
const plantPlot = ref(0)
const showSeedPicker = ref(false)

const plotOptions = computed(() =>
  (overview.value?.field?.plots ?? []).map((p) => ({
    value: p.index,
    label: `地块 ${p.index + 1}${p.status !== 'empty' ? '（已用）' : ''}`,
    disabled: p.status !== 'empty',
  }))
)

const seedLabel = computed(() => {
  if (plantSeedId.value == null) return '点击选择灵种'
  const s = seeds.value.find((x) => x.id === plantSeedId.value)
  return s ? `${s.name} #${s.id}` : '点击选择灵种'
})

const ERR_MAP = {
  INVALID_PLOT: '无效地块',
  PLOT_OCCUPIED: '该地块已有作物',
  PLOT_EMPTY: '地块为空',
  NOT_READY: '尚未成熟',
  NOT_SPIRIT_SEED: '请选择灵种',
  UNKNOWN_SEED: '未知灵种',
}

onMounted(load)

async function load() {
  try {
    overview.value = await api.spiritFieldOverview()
    await user.refresh()
  } catch (e) {
    emit('error', ERR_MAP[e.message] || e.message)
  }
}

const seeds = computed(() => overview.value?.seeds ?? [])

function plotLabel(plot) {
  if (plot.status === 'empty') return '空闲'
  if (plot.status === 'ready') return '可收获'
  if (plot.status === 'growing') {
    const left = new Date(plot.readyAt).getTime() - Date.now()
    if (left <= 0) return '可收获'
    const m = Math.ceil(left / 60000)
    return `生长中 · 约 ${m} 分钟`
  }
  return plot.status
}

async function plant() {
  if (plantSeedId.value == null) return
  try {
    const r = await api.spiritFieldPlant(plantPlot.value, plantSeedId.value)
    overview.value = r.overview
    if (r.user) user.user = r.user
    await user.refresh()
    plantSeedId.value = null
    emit('message', '已播种')
  } catch (e) {
    emit('error', ERR_MAP[e.message] || e.message)
  }
}

async function harvest(plotIndex) {
  try {
    const r = await api.spiritFieldHarvest(plotIndex)
    overview.value = r.overview
    if (r.user) user.user = r.user
    await user.refresh()
    emit('message', `收获 ${r.herb?.name}`)
  } catch (e) {
    emit('error', ERR_MAP[e.message] || e.message)
  }
}
</script>

<template>
  <div v-if="overview" class="field-panel">
    <p class="hint">
      高级药材掉落多变为「灵种」；在此播种，成熟后收获对应药草。仅灵种可入田。
    </p>
    <div class="plots">
      <article
        v-for="plot in overview.field.plots"
        :key="plot.index"
        class="plot"
        :class="plot.status"
      >
        <h4>地块 {{ plot.index + 1 }}</h4>
        <p class="status">{{ plotLabel(plot) }}</p>
        <p v-if="plot.seedName" class="crop">{{ plot.seedName }}</p>
        <button
          v-if="plot.status === 'ready' || (plot.status === 'growing' && plot.readyAt && Date.now() >= new Date(plot.readyAt).getTime())"
          type="button"
          class="primary"
          @click="harvest(plot.index)"
        >
          收获
        </button>
      </article>
    </div>
    <section class="plant-box">
      <h4>播种</h4>
      <p v-if="!seeds.length" class="muted">仓库暂无灵种（秘境/地摊/宗门捐献可获得）</p>
      <template v-else>
        <PickerField
          v-model="plantPlot"
          label="地块"
          picker-title="选择空闲地块"
          placeholder="点击选择地块"
          :options="plotOptions"
        />
        <div class="pick-row">
          <span class="pick-label">灵种</span>
          <button type="button" class="pick-btn" @click="showSeedPicker = true">{{ seedLabel }}</button>
        </div>
        <ItemPickerModal
          :show="showSeedPicker"
          title="选择灵种"
          :items="seeds"
          :selected-id="plantSeedId"
          empty-text="仓库暂无灵种"
          @select="(s) => (plantSeedId = s.id)"
          @close="showSeedPicker = false"
        />
        <button type="button" class="primary" :disabled="!plantSeedId" @click="plant">播种</button>
      </template>
    </section>
  </div>
</template>

<style scoped>
.hint {
  font-size: 0.82rem;
  color: #888;
  margin: 0 0 0.75rem;
}
.plots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 0.5rem;
  margin-bottom: 1rem;
}
.plot {
  background: #0f1a2e;
  border: 1px solid #2a3f5f;
  border-radius: 8px;
  padding: 0.5rem;
  font-size: 0.82rem;
}
.plot.ready {
  border-color: #7fdbca;
}
.plot h4 {
  margin: 0 0 0.25rem;
  color: #7fdbca;
  font-size: 0.85rem;
}
.status {
  color: #aaa;
  margin: 0.2rem 0;
}
.crop {
  color: #c9a227;
}
.plant-box {
  border-top: 1px solid #2a3f5f;
  padding-top: 0.75rem;
}
.pick-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}
.pick-label {
  font-size: 0.85rem;
  color: #aaa;
  min-width: 2.5rem;
}
.pick-btn {
  flex: 1;
  max-width: 280px;
  padding: 0.45rem 0.65rem;
  border: 1px solid #2a3f5f;
  border-radius: 8px;
  background: linear-gradient(180deg, #1a2a44, #0f1a2e);
  color: #eee;
  text-align: left;
  cursor: pointer;
}
.pick-btn:hover {
  border-color: #c9a227;
}
.plant-box :deep(.picker-field) {
  margin-bottom: 0.5rem;
}
.primary {
  padding: 0.35rem 0.75rem;
  border: none;
  border-radius: 6px;
  background: #2a5a4a;
  color: #eee;
  cursor: pointer;
}
.muted {
  color: #666;
}
</style>
