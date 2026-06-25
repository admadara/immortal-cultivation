<script setup>
import { ref, computed, onMounted } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import CombatModal from '../components/CombatModal.vue'
import PickerField from '../components/PickerField.vue'
import ChoiceChips from '../components/ChoiceChips.vue'

defineProps({ embedded: { type: Boolean, default: false } })

const user = useUserStore()
const encounters = ref({})
const spells = ref([])
const err = ref('')
const combatOpen = ref(false)
const combatSession = ref(null)
const selectedEnc = ref('wild_wolf')
const enemyCount = ref(1)

const encounterOptions = computed(() =>
  Object.entries(encounters.value).map(([id, enc]) => ({
    value: id,
    label: `${enc.name}（${enc.realmLabel ?? `${enc.realmName ?? '练气'}${enc.realmLayer ?? 1}层`}）`,
  }))
)

const countOptions = [
  { value: 1, label: '×1' },
  { value: 2, label: '×2' },
  { value: 3, label: '×3' },
]

onMounted(async () => {
  try {
    const data = await api.combatEncounters()
    encounters.value = data.encounters
    const sect = await api.sectOverview().catch(() => ({ spells: [] }))
    spells.value = (sect.spells ?? []).filter((s) => !s.passive)
    if (!spells.value.length) {
      spells.value = [
        { spellId: 'spell_body_strike', name: '碎岩拳', mpCost: 0 },
        { spellId: 'spell_mana_bolt', name: '离火咒', mpCost: 12 },
      ]
    }
  } catch (e) {
    err.value = e.message
  }
})

async function start() {
  err.value = ''
  try {
    const r = await api.combatStart({
      encounterId: selectedEnc.value,
      enemyCount: enemyCount.value,
      source: 'training',
    })
    combatSession.value = r.session
    combatOpen.value = true
  } catch (e) {
    err.value = e.message
  }
}

function onEnded(r) {
  if (r.user) user.user = r.user
}
</script>

<template>
  <div class="page">
    <h2 v-if="!embedded">试炼战斗</h2>
    <p class="intro">组队讨伐试炼：仅用于测试战斗与技能，<strong>无灵石、掉落与捕捉</strong>。妖兽蛋与驭兽请通过秘境探索获取。</p>

    <section class="panel">
      <h3>选择对手</h3>
      <PickerField
        v-model="selectedEnc"
        label="妖兽"
        picker-title="选择对手"
        placeholder="点击选择妖兽"
        :options="encounterOptions"
        empty-text="暂无对手数据"
      />
      <ChoiceChips v-model="enemyCount" label="数量" :options="countOptions" />
      <button type="button" class="primary" @click="start">开始战斗</button>
    </section>

    <p v-if="err" class="err">{{ err }}</p>

    <CombatModal
      :show="combatOpen"
      :session="combatSession"
      :user-spells="spells"
      @close="combatOpen = false"
      @ended="onEnded"
    />
  </div>
</template>

<style scoped>
.page h2 {
  color: #c9a227;
}
.intro {
  color: #888;
  font-size: 0.9rem;
}
.panel {
  background: #16213e;
  border: 1px solid #2a3f5f;
  border-radius: 10px;
  padding: 1rem;
  margin-bottom: 1rem;
}
.panel h3 {
  margin: 0 0 0.75rem;
  color: #c9a227;
}
.panel :deep(.picker-field) {
  margin-bottom: 0.5rem;
}
.panel :deep(.choice-chips) {
  margin-bottom: 0.75rem;
}
.primary {
  margin-top: 0.5rem;
  padding: 0.5rem 1.2rem;
  border: none;
  border-radius: 8px;
  background: #c9a227;
  color: #1a1a1a;
  font-weight: 600;
  cursor: pointer;
}
.hint {
  font-size: 0.8rem;
  color: #666;
}
.err {
  color: #f66;
}
</style>
