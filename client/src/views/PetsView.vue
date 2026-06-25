<script setup>
import { ref, computed, onMounted } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import ItemPickerModal from '../components/ItemPickerModal.vue'
import PortraitAvatar from '../components/PortraitAvatar.vue'
import PetStatAllocate from '../components/PetStatAllocate.vue'

defineProps({ embedded: { type: Boolean, default: false } })

const user = useUserStore()
const pets = ref([])
const eggs = ref([])
const activePetId = ref(null)
const err = ref('')
const msg = ref('')
const hatchItemId = ref(null)
const showEggPicker = ref(false)

const eggItems = computed(() => user.inventory.filter((i) => i.type === '妖兽蛋'))

const hatchLabel = computed(() => {
  if (!hatchItemId.value) return '点击选择妖兽蛋'
  const e = eggItems.value.find((x) => x.id === hatchItemId.value)
  return e ? `${e.name} #${e.id}` : '点击选择妖兽蛋'
})

onMounted(load)

async function load() {
  try {
    const data = await api.petsList()
    pets.value = data.pets
    eggs.value = data.eggs
    activePetId.value = data.activePetId
    await user.refresh()
  } catch (e) {
    err.value = e.message
  }
}

async function setActive(id) {
  try {
    const r = await api.petsSetActive(id)
    user.user = r.user
    activePetId.value = id
    msg.value = '已设为出战妖兽'
  } catch (e) {
    err.value = e.message
  }
}

async function hatch() {
  if (!hatchItemId.value) return
  try {
    await api.petsHatch(hatchItemId.value)
    await load()
    msg.value = '孵化成功'
    hatchItemId.value = null
  } catch (e) {
    err.value = e.message
  }
}

async function train(petId) {
  try {
    const data = await api.petsTrain(petId)
    patchPet(data.pet)
    msg.value =
      (data.pet.statAllocation?.unspent ?? 0) > 0
        ? '升级成功，可分配属性点'
        : '培养完成'
  } catch (e) {
    err.value = e.message
  }
}

function patchPet(updated) {
  if (!updated) return
  const i = pets.value.findIndex((p) => p.id === updated.id)
  if (i >= 0) pets.value[i] = updated
  else pets.value.unshift(updated)
}

function onPetAllocated(updated) {
  patchPet(updated)
}

</script>

<template>
  <div class="page">
    <h2 v-if="!embedded">妖兽</h2>
    <p class="intro">
      孵化妖兽蛋、培养妖兽；出战妖兽将与你并肩战斗。己方妖兽每升 1 级获得 5 点自由属性（与角色每层一致），升级不重置属性。
    </p>
    <p v-if="msg" class="ok">{{ msg }}</p>
    <p v-if="err" class="err">{{ err }}</p>

    <section class="panel">
      <h3>孵化妖兽蛋</h3>
      <p class="hint">捐献宗门或探索可获得蛋 · 孵化消耗 50 灵石</p>
      <button type="button" class="pick-btn" @click="showEggPicker = true">{{ hatchLabel }}</button>
      <ItemPickerModal
        :show="showEggPicker"
        title="选择妖兽蛋"
        :items="eggItems"
        :selected-id="hatchItemId"
        empty-text="仓库暂无妖兽蛋"
        @select="(e) => (hatchItemId = e.id)"
        @close="showEggPicker = false"
      />
      <button type="button" class="primary" :disabled="!hatchItemId" @click="hatch">孵化</button>
    </section>

    <section class="panel">
      <h3>我的妖兽</h3>
      <p v-if="!pets.length" class="muted">暂无妖兽</p>
      <div class="pet-grid">
        <article v-for="p in pets" :key="p.id" class="pet-card" :class="{ active: p.id === activePetId }">
          <PortraitAvatar class="avatar" :portrait="p.portrait" size="md" variant="pet" :alt="p.name" />
          <h4>{{ p.name }}</h4>
          <p>Lv.{{ p.level }} · 气血 {{ p.maxHp }}</p>
          <p class="stats">
            力{{ p.stats.力量 }} 耐{{ p.stats.耐力 }} 敏{{ p.stats.敏捷 }} 灵{{ p.stats.灵力 }} 精{{
              p.stats.精神
            }}
          </p>
          <PetStatAllocate :pet="p" @updated="onPetAllocated" />
          <div class="actions">
            <button type="button" @click="setActive(p.id)">出战</button>
            <button type="button" @click="train(p.id)">培养 (20灵石)</button>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.page h2 {
  color: #c9a227;
}
.intro,
.hint {
  font-size: 0.85rem;
  color: #888;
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
.pick-btn {
  display: block;
  width: 100%;
  max-width: 320px;
  margin-bottom: 0.5rem;
  padding: 0.5rem 0.75rem;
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
.primary {
  padding: 0.45rem 1rem;
  border: none;
  border-radius: 6px;
  background: #c9a227;
  color: #1a1a1a;
  font-weight: 600;
  cursor: pointer;
}
.pet-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 0.75rem;
}
.pet-card {
  text-align: center;
  padding: 0.75rem;
  border-radius: 10px;
  border: 1px solid #2a3f5f;
  background: rgba(0, 0, 0, 0.2);
}
.pet-card.active {
  border-color: #c9a227;
  box-shadow: 0 0 12px rgba(201, 162, 39, 0.2);
}
.avatar {
  margin: 0 auto 0.35rem;
}
.pet-card h4 {
  margin: 0 0 0.25rem;
  color: #eee;
}
.stats {
  font-size: 0.7rem;
  color: #888;
}
.actions {
  display: flex;
  gap: 0.35rem;
  justify-content: center;
  margin-top: 0.5rem;
}
.actions button {
  padding: 0.3rem 0.5rem;
  font-size: 0.75rem;
  border: none;
  border-radius: 4px;
  background: #3d5a80;
  color: #fff;
  cursor: pointer;
}
.ok {
  color: #7fdbca;
}
.err {
  color: #f66;
}
.muted {
  color: #666;
}
</style>
