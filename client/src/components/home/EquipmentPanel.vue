<script setup>
import { ref, onMounted } from 'vue'
import { api } from '../../api/client.js'
import { useUserStore } from '../../stores/user.js'
import { useGameNotify } from '../../composables/useGameNotify.js'
import { quickUseItem } from '../../composables/useItemQuickUse.js'
import ItemSlot from '../ItemSlot.vue'

const notify = useGameNotify()

const user = useUserStore()
const data = ref(null)

const ERR_MAP = {
  NOT_EQUIPMENT: '该物品不是装备',
  UNKNOWN_EQUIPMENT: '未知装备模板',
  INVALID_SLOT: '无效槽位',
}

onMounted(load)

async function load() {
  try {
    data.value = await api.equipmentOverview()
    if (data.value.user) user.user = data.value.user
    await user.refresh()
  } catch (e) {
    notify.error(ERR_MAP[e.message] || e.message)
  }
}

async function equip(itemId) {
  try {
    const r = await api.equipmentEquip(itemId)
    data.value = { ...data.value, ...r }
    if (r.user) user.user = r.user
    await user.refresh()
    notify.success('已穿戴')
  } catch (e) {
    notify.error(ERR_MAP[e.message] || e.message)
  }
}

async function unequip(slotId) {
  try {
    const r = await api.equipmentUnequip(slotId)
    data.value = { ...data.value, ...r }
    if (r.user) user.user = r.user
    await user.refresh()
    notify.success('已卸下')
  } catch (e) {
    notify.error(ERR_MAP[e.message] || e.message)
  }
}

async function onEquipDblclick(item) {
  if (item?.type !== '装备') return
  const ok = await quickUseItem(item)
  if (ok) await load()
}

function statLines(obj) {
  if (!obj) return []
  return Object.entries(obj).filter(([, v]) => v)
}
</script>

<template>
  <div v-if="data" class="equip-panel">
    <p class="sources">
      {{ data.acquireSources || '装备可从百宝阁、秘境、宗门任务与捐献、神秘地摊获得' }}
    </p>
    <div class="slots">
      <article v-for="s in data.slots" :key="s.slotId" class="slot-card">
        <header>
          <span>{{ s.slotName }}</span>
          <button v-if="s.itemId" type="button" class="link" @click="unequip(s.slotId)">卸下</button>
        </header>
        <div v-if="s.item" class="slot-body">
          <ItemSlot :item="s.item" icon-size="sm" placement="below" />
          <div>
            <strong>{{ s.item.name }}</strong>
            <p v-if="s.template?.statBonus" class="bonus">
              <span v-for="([k, v], i) in statLines(s.template.statBonus)" :key="k">
                {{ i ? ' · ' : '' }}{{ k }}+{{ v }}
              </span>
            </p>
          </div>
        </div>
        <p v-else class="muted">空</p>
      </article>
    </div>
    <p v-if="data.battleStats" class="stats">
      力{{ data.battleStats.力量 }} 耐{{ data.battleStats.耐力 }} 敏{{ data.battleStats.敏捷 }}
      灵{{ data.battleStats.灵力 }} 精{{ data.battleStats.精神 }}
      · HP {{ data.battleStats.maxHp }} MP {{ data.battleStats.maxMp }}
    </p>
    <h4>仓库装备 · 双击或点击穿戴</h4>
    <p v-if="!data.inventory?.length" class="muted">
      暂无装备；可从秘境、神秘地摊、宗门任务等途径获得
    </p>
    <div v-else class="grid">
      <button
        v-for="item in data.inventory"
        :key="item.id"
        type="button"
        class="equip-btn"
        @click="equip(item.id)"
        @dblclick.stop="onEquipDblclick(item)"
      >
        <ItemSlot
          :item="item"
          icon-size="sm"
          placement="below"
          @dblclick.stop="onEquipDblclick(item)"
        />
        <span>{{ item.name }}</span>
        <span v-if="item.minRealm" class="realm-tag">{{ item.minRealm }}+</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.sources {
  font-size: 0.82rem;
  color: #c9a227;
  margin: 0 0 0.75rem;
  line-height: 1.45;
}
.slots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}
.slot-card {
  background: #0f1a2e;
  border: 1px solid #2a3f5f;
  border-radius: 6px;
  padding: 0.5rem;
  font-size: 0.82rem;
}
.slot-card header {
  display: flex;
  justify-content: space-between;
}
.slot-body {
  display: flex;
  gap: 0.35rem;
  margin-top: 0.35rem;
}
.bonus {
  color: #9cdcfe;
  font-size: 0.75rem;
}
.stats {
  font-size: 0.8rem;
  color: #aaa;
}
.grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.realm-tag {
  display: block;
  font-size: 0.68rem;
  color: #7fdbca;
}

.equip-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.25rem;
  border: 1px solid #2a3f5f;
  border-radius: 6px;
  background: #0f1a2e;
  color: #ccc;
  cursor: pointer;
  font-size: 0.7rem;
}
.link {
  background: none;
  border: none;
  color: #888;
  cursor: pointer;
  font-size: 0.75rem;
}
.muted {
  color: #666;
  font-size: 0.85rem;
}
</style>
