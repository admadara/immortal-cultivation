<script setup>
import { ref, onMounted } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import ItemSlot from '../components/ItemSlot.vue'

const user = useUserStore()
const data = ref(null)
const err = ref('')
const msg = ref('')

const ERR_MAP = {
  NOT_EQUIPMENT: '该物品不是装备',
  UNKNOWN_EQUIPMENT: '未知装备模板',
  INVALID_SLOT: '无效槽位',
  NOT_IN_SHOP: '百宝阁未出售此装备',
  NOT_ENOUGH_SPIRIT_STONES: '灵石不足',
  EQUIPMENT_NOT_FOUND: '装备不存在',
}

onMounted(load)

async function load() {
  err.value = ''
  try {
    data.value = await api.equipmentOverview()
    if (data.value.user) user.user = data.value.user
    await user.refresh()
  } catch (e) {
    err.value = ERR_MAP[e.message] || e.message
  }
}

async function equip(itemId) {
  msg.value = ''
  try {
    const r = await api.equipmentEquip(itemId)
    data.value = { ...data.value, ...r }
    if (r.user) user.user = r.user
    await user.refresh()
    msg.value = '已穿戴'
  } catch (e) {
    err.value = ERR_MAP[e.message] || e.message
  }
}

async function unequip(slotId) {
  msg.value = ''
  try {
    const r = await api.equipmentUnequip(slotId)
    data.value = { ...data.value, ...r }
    if (r.user) user.user = r.user
    await user.refresh()
    msg.value = '已卸下'
  } catch (e) {
    err.value = ERR_MAP[e.message] || e.message
  }
}

async function buy(templateId) {
  msg.value = ''
  try {
    const r = await api.equipmentBuy(templateId)
    if (r.overview) data.value = { ...data.value, ...r.overview, inventory: data.value?.inventory }
    if (r.user) user.user = r.user
    await load()
    msg.value = `购入 ${r.item?.name}`
  } catch (e) {
    err.value = ERR_MAP[e.message] || e.message
  }
}

function statLines(obj) {
  if (!obj) return []
  return Object.entries(obj).filter(([, v]) => v)
}

function spellBonusLines(spellLevels) {
  if (!spellLevels) return []
  return Object.entries(spellLevels)
}
</script>

<template>
  <div class="page">
    <h2>装备</h2>
    <p class="intro">穿戴装备提升五维属性，并加成术法有效等级（影响威力、耗蓝与命中）。</p>
    <p v-if="msg" class="ok">{{ msg }}</p>
    <p v-if="err" class="err">{{ err }}</p>

    <section v-if="data" class="panel">
      <h3>已穿戴</h3>
      <div class="slots">
        <article v-for="s in data.slots" :key="s.slotId" class="slot-card">
          <header>
            <span class="slot-name">{{ s.slotName }}</span>
            <button
              v-if="s.itemId"
              type="button"
              class="link"
              @click="unequip(s.slotId)"
            >
              卸下
            </button>
          </header>
          <div v-if="s.item" class="slot-body">
            <ItemSlot :item="s.item" icon-size="md" placement="below" />
            <div class="meta">
              <strong>{{ s.item.name }}</strong>
              <p v-if="s.template?.statBonus" class="bonus">
                <span v-for="([k, v], i) in statLines(s.template.statBonus)" :key="k">
                  {{ i ? ' · ' : '' }}{{ k }}+{{ v }}
                </span>
              </p>
              <p v-if="s.template?.spellLevels" class="spell-bonus">
                术法加成：
                <span
                  v-for="([sid, lv], i) in spellBonusLines(s.template.spellLevels)"
                  :key="sid"
                >
                  {{ i ? '、' : '' }}{{ sid }}+{{ lv }}级
                </span>
              </p>
            </div>
          </div>
          <p v-else class="muted">空</p>
        </article>
      </div>

      <h4>当前战斗属性（含装备）</h4>
      <p v-if="data.battleStats" class="stats-row">
        力量 {{ data.battleStats.力量 }} · 耐力 {{ data.battleStats.耐力 }} · 敏捷
        {{ data.battleStats.敏捷 }} · 灵力 {{ data.battleStats.灵力 }} · 精神
        {{ data.battleStats.精神 }}
      </p>
      <p class="hint">
        HP {{ data.battleStats?.maxHp }} · MP {{ data.battleStats?.maxMp }}
        <template v-if="data.bonuses?.statBonus && Object.keys(data.bonuses.statBonus).length">
          · 装备属性加成已计入
        </template>
      </p>
    </section>

    <section v-if="data?.spells?.length" class="panel">
      <h3>术法等级（装备加成后）</h3>
      <ul class="spell-list">
        <li v-for="sp in data.spells" :key="sp.spellId">
          <strong>{{ sp.name }}</strong>
          <span>
            Lv.{{ sp.level }}
            <template v-if="sp.equipLevelBonus">
              → 有效 Lv.{{ sp.effectiveLevel }}（装备+{{ sp.equipLevelBonus }}）
            </template>
          </span>
          <span class="muted">威力 {{ sp.power }} · 耗蓝 {{ sp.mpCost }}</span>
        </li>
      </ul>
    </section>

    <section v-if="data?.inventory?.length" class="panel">
      <h3>仓库装备 · 点击穿戴</h3>
      <div class="grid">
        <button
          v-for="item in data.inventory"
          :key="item.id"
          type="button"
          class="equip-btn"
          :class="{ worn: item.equippedSlot }"
          @click="equip(item.id)"
        >
          <ItemSlot :item="item" icon-size="md" placement="below" />
          <span class="label">
            {{ item.name }}
            <small v-if="item.equippedSlot">（{{ item.equippedSlot }}）</small>
          </span>
        </button>
      </div>
    </section>

    <section v-if="data?.shop?.length" class="panel">
      <h3>装备商铺</h3>
      <ul class="shop-list">
        <li v-for="entry in data.shop" :key="entry.templateId">
          <template v-for="tpl in data.templates" :key="tpl.id">
            <template v-if="tpl.id === entry.templateId">
              <span>{{ tpl.name }}（{{ tpl.rarity }}）</span>
              <span class="muted">{{ tpl.slot }}</span>
              <button type="button" class="primary" @click="buy(entry.templateId)">
                {{ entry.buyPrice }} 灵石
              </button>
            </template>
          </template>
        </li>
      </ul>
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
.slots {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 0.75rem;
}
.slot-card {
  background: #0f1a2e;
  border: 1px solid #2a3f5f;
  border-radius: 8px;
  padding: 0.65rem;
}
.slot-card header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
}
.slot-name {
  color: #7fdbca;
  font-weight: 600;
}
.slot-body {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
}
.meta {
  font-size: 0.85rem;
}
.bonus {
  color: #9cdcfe;
}
.spell-bonus {
  color: #c9a227;
  font-size: 0.8rem;
}
.stats-row {
  color: #ddd;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
  gap: 0.5rem;
}
.equip-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.35rem;
  border: 1px solid #2a3f5f;
  border-radius: 8px;
  background: #0f1a2e;
  cursor: pointer;
  color: #ccc;
}
.equip-btn.worn {
  border-color: #c9a227;
}
.equip-btn .label {
  font-size: 0.7rem;
  text-align: center;
}
.shop-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.shop-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0;
  border-bottom: 1px solid #2a3f5f;
}
.spell-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.spell-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  padding: 0.35rem 0;
  border-bottom: 1px solid #1e2d45;
  font-size: 0.9rem;
}
.ok {
  color: #7fdbca;
}
.err {
  color: #f88;
}
.muted {
  color: #666;
  font-size: 0.85rem;
}
.link {
  background: transparent;
  border: none;
  color: #888;
  cursor: pointer;
  font-size: 0.8rem;
}
.link:hover {
  color: #ccc;
}
.primary {
  padding: 0.35rem 0.75rem;
  border: none;
  border-radius: 6px;
  background: #2a3f5f;
  color: #eee;
  cursor: pointer;
}
</style>
