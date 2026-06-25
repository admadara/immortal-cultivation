<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../../api/client.js'
import { useUserStore } from '../../stores/user.js'
import ItemIcon from '../ItemIcon.vue'
import ItemPickerModal from '../ItemPickerModal.vue'
import ExchangeBuyModal from '../ExchangeBuyModal.vue'
import ExchangeSlotTooltip from '../ExchangeSlotTooltip.vue'
import { buildItemDetail } from '../../utils/itemDetail.js'

const props = defineProps({
  /** 从仓库右键「上架交易」跳转时预选道具 */
  initialSellItemId: { type: [Number, String], default: null },
})

const emit = defineEmits(['message', 'error'])

const route = useRoute()
const user = useUserStore()
const listings = ref([])
const mine = ref([])
const feeRate = ref(0.1)
const err = ref('')
const msg = ref('')
const sellItemId = ref(null)
const sellPrice = ref(100)
const pickerOpen = ref(false)
const marketSearch = ref('')
const buyTarget = ref(null)
const buyOpen = ref(false)
const buying = ref(false)

const tradable = computed(() =>
  user.inventory.filter((i) => i.type !== '丹药')
)

const selectedItem = computed(() =>
  tradable.value.find((i) => i.id === sellItemId.value) ?? null
)

const filteredListings = computed(() => {
  const q = marketSearch.value.trim().toLowerCase()
  if (!q) return listings.value
  return listings.value.filter((l) => {
    const item = l.item
    return (
      item.name?.toLowerCase().includes(q) ||
      item.type?.toLowerCase().includes(q) ||
      item.rarity?.toLowerCase().includes(q) ||
      l.sellerName?.toLowerCase().includes(q) ||
      String(item.id).includes(q)
    )
  })
})

function detailLines(item) {
  return buildItemDetail(item).lines
}

function onPickItem(item) {
  sellItemId.value = item.id
}

function clearSelection() {
  sellItemId.value = null
}

function applyInitialSellItem() {
  const raw = props.initialSellItemId ?? route.query.sellItem
  if (!raw) return
  const id = Number(raw)
  const item = tradable.value.find((i) => i.id === id)
  if (item) {
    sellItemId.value = id
    emit('message', `已选中上架：${item.name}`)
  }
}

onMounted(async () => {
  await load()
  applyInitialSellItem()
})

watch(
  () => [props.initialSellItemId, route.query.sellItem, tradable.value.length],
  () => applyInitialSellItem()
)

async function load() {
  err.value = ''
  try {
    const data = await api.exchangeListings()
    listings.value = data.listings
    mine.value = data.mine
    feeRate.value = data.feeRate
    await user.refresh()
  } catch (e) {
    err.value = e.message
    emit('error', err.value)
  }
}

async function sell() {
  if (!sellItemId.value) return
  err.value = ''
  msg.value = ''
  try {
    await api.exchangeSell(sellItemId.value, sellPrice.value)
    msg.value = '已上架'
    emit('message', msg.value)
    sellItemId.value = null
    await load()
  } catch (e) {
    const map = {
      PILLS_NOT_TRADABLE: '丹药不可上架',
      NOT_ENOUGH_SPIRIT_STONES: '灵石不足',
    }
    err.value = map[e.message] || e.message
    emit('error', err.value)
  }
}

function openBuy(listing) {
  if (listing.sellerId === user.user?.id) return
  buyTarget.value = listing
  buyOpen.value = true
}

async function confirmBuy() {
  if (!buyTarget.value || buying.value) return
  buying.value = true
  err.value = ''
  try {
    const r = await api.exchangeBuy(buyTarget.value.id)
    user.user = r.user
    user.inventory = r.inventory
    msg.value = `购入 ${r.item.name}，花费 ${r.spent} 灵石`
    emit('message', msg.value)
    buyOpen.value = false
    buyTarget.value = null
    await load()
  } catch (e) {
    err.value = e.message
    emit('error', err.value)
  } finally {
    buying.value = false
  }
}

async function cancel(listingId) {
  err.value = ''
  try {
    await api.exchangeCancel(listingId)
    msg.value = '已下架并退回仓库'
    emit('message', msg.value)
    await load()
  } catch (e) {
    err.value = e.message
    emit('error', err.value)
  }
}
</script>

<template>
  <div class="exchange-panel">
    <p class="bar">
      灵石 <strong>{{ user.user?.spiritStones ?? 0 }}</strong>
      · 手续费 {{ Math.round(feeRate * 100) }}%（卖方到账 {{ Math.round((1 - feeRate) * 100) }}%）
    </p>
    <p v-if="msg" class="ok">{{ msg }}</p>
    <p v-if="err" class="err">{{ err }}</p>

    <section class="panel sell-panel">
      <h3>上架出售</h3>
      <p class="hint">丹药不可交易；上架后道具从仓库移出</p>
      <div class="sell-row">
        <div class="pick-block">
          <button
            type="button"
            class="pick-trigger"
            :disabled="!tradable.length"
            @click="pickerOpen = true"
          >
            <template v-if="selectedItem">
              <ItemIcon :item="selectedItem" :rarity="selectedItem.rarity" size="sm" />
              <span class="pick-text">
                {{ selectedItem.name }}
                <small>#{{ selectedItem.id }} · {{ selectedItem.type }}</small>
              </span>
            </template>
            <span v-else class="pick-placeholder">
              {{ tradable.length ? '点击选择道具' : '仓库无可上架道具' }}
            </span>
          </button>
          <button
            v-if="selectedItem"
            type="button"
            class="clear-pick"
            aria-label="清除选择"
            @click="clearSelection"
          >
            ×
          </button>
        </div>
        <input v-model.number="sellPrice" type="number" min="1" placeholder="价格（灵石）" />
        <button type="button" class="submit" :disabled="!sellItemId" @click="sell">上架</button>
      </div>
    </section>

    <ItemPickerModal
      :show="pickerOpen"
      title="选择上架道具"
      :items="tradable"
      :selected-id="sellItemId"
      empty-text="丹药不可交易，仓库中暂无可上架物品"
      @close="pickerOpen = false"
      @select="onPickItem"
    />

    <section class="panel columns-panel">
      <div class="market-columns">
        <div class="col">
          <h3>我的挂单 <span class="count">{{ mine.length }}</span></h3>
          <p v-if="!mine.length" class="muted empty-col">暂无挂单</p>
          <div v-else class="slot-grid">
            <ExchangeSlotTooltip
              v-for="l in mine"
              :key="l.id"
              class="slot"
            >
              <ItemIcon :item="l.item" :rarity="l.item.rarity" size="sm" />
              <span class="slot-name">{{ l.item.name }}</span>
              <template #tooltip>
                <p class="fc-title">{{ l.item.name }}</p>
                <p class="fc-meta">{{ l.item.rarity }} · {{ l.item.type }} · #{{ l.item.id }}</p>
                <dl class="fc-lines">
                  <template v-for="(line, i) in detailLines(l.item)" :key="i">
                    <dt v-if="line.k">{{ line.k }}</dt>
                    <dd>{{ line.v }}</dd>
                  </template>
                </dl>
                <p class="fc-price">{{ l.price }} 灵石</p>
                <button type="button" class="fc-btn ghost" @click="cancel(l.id)">下架</button>
              </template>
            </ExchangeSlotTooltip>
          </div>
        </div>

        <div class="col">
          <div class="col-head">
            <h3>市场挂单 <span class="count">{{ filteredListings.length }}</span></h3>
            <input
              v-model="marketSearch"
              type="search"
              class="search"
              placeholder="搜索名称、类型、稀有度、卖家…"
            />
          </div>
          <p v-if="!listings.length" class="muted empty-col">暂无挂单</p>
          <p v-else-if="!filteredListings.length" class="muted empty-col">无匹配结果</p>
          <div v-else class="slot-grid">
            <ExchangeSlotTooltip
              v-for="l in filteredListings"
              :key="l.id"
              tag="button"
              type="button"
              class="slot market-slot"
              :class="{ own: l.sellerId === user.user?.id }"
              @click="openBuy(l)"
            >
              <ItemIcon :item="l.item" :rarity="l.item.rarity" size="sm" />
              <span class="slot-name">{{ l.item.name }}</span>
              <template #tooltip>
                <p class="fc-title">{{ l.item.name }}</p>
                <p class="fc-meta">{{ l.item.rarity }} · {{ l.item.type }} · #{{ l.item.id }}</p>
                <p class="fc-seller">卖家 @{{ l.sellerName }}</p>
                <dl class="fc-lines">
                  <template v-for="(line, i) in detailLines(l.item)" :key="i">
                    <dt v-if="line.k">{{ line.k }}</dt>
                    <dd>{{ line.v }}</dd>
                  </template>
                </dl>
                <p class="fc-price">{{ l.price }} 灵石</p>
                <p v-if="l.sellerId === user.user?.id" class="fc-hint">自己的挂单</p>
                <p v-else class="fc-hint">点击购买</p>
              </template>
            </ExchangeSlotTooltip>
          </div>
        </div>
      </div>
    </section>

    <ExchangeBuyModal
      :show="buyOpen"
      :listing="buyTarget"
      :loading="buying"
      @close="buyOpen = false"
      @confirm="confirmBuy"
    />
  </div>
</template>

<style scoped>
.exchange-panel {
  width: 100%;
}
.bar {
  color: #aaa;
  margin-bottom: 1rem;
}
.bar strong {
  color: #c9a227;
}
.panel {
  width: 100%;
  background: #16213e;
  border: 1px solid #2a3f5f;
  border-radius: 10px;
  padding: 1rem;
  margin-bottom: 1rem;
}
.panel h3 {
  margin: 0 0 0.75rem;
  font-size: 1rem;
  color: #c9a227;
}
.count {
  font-size: 0.8rem;
  color: #888;
  font-weight: normal;
}
.hint {
  font-size: 0.85rem;
  color: #666;
  margin-bottom: 0.75rem;
}
.sell-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: stretch;
}
.pick-block {
  display: flex;
  align-items: stretch;
  flex: 1;
  min-width: 200px;
}
.pick-trigger {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.65rem;
  background: #0f3460;
  border: 1px solid #2a3f5f;
  border-radius: 6px;
  color: #eee;
  cursor: pointer;
  text-align: left;
}
.pick-trigger:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.pick-trigger:not(:disabled):hover {
  border-color: #c9a227;
}
.pick-placeholder {
  color: #888;
  font-size: 0.9rem;
}
.pick-text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  font-size: 0.9rem;
  line-height: 1.25;
  min-width: 0;
}
.pick-text small {
  color: #888;
  font-size: 0.75rem;
}
.clear-pick {
  margin-left: 0.35rem;
  width: 2rem;
  flex-shrink: 0;
  border: 1px solid #2a3f5f;
  border-radius: 6px;
  background: transparent;
  color: #aaa;
  font-size: 1.1rem;
  cursor: pointer;
}
.sell-row input {
  width: 7rem;
  padding: 0.4rem;
  background: #0f3460;
  border: 1px solid #2a3f5f;
  color: #eee;
  border-radius: 6px;
}
.sell-row .submit {
  padding: 0.4rem 1rem;
  background: #c9a227;
  color: #1a1a1a;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}
.sell-row .submit:disabled {
  opacity: 0.5;
}
.columns-panel {
  overflow: visible;
}
.market-columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  align-items: start;
}
.col {
  min-width: 0;
  overflow: visible;
}
.col-head {
  margin-bottom: 0.65rem;
}
.col-head h3 {
  margin-bottom: 0.5rem;
}
.search {
  width: 100%;
  padding: 0.45rem 0.65rem;
  background: #0f3460;
  border: 1px solid #2a3f5f;
  border-radius: 6px;
  color: #eee;
  font-size: 0.85rem;
  box-sizing: border-box;
}
.search:focus {
  outline: none;
  border-color: #c9a227;
}
.empty-col {
  padding: 1.5rem 0;
  text-align: center;
}
.slot-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
  gap: 0.5rem;
  overflow: visible;
}
:deep(.slot-wrap.market-slot:hover) {
  border-color: #3d5a80;
  background: rgba(61, 90, 128, 0.2);
}
:deep(.slot-wrap.market-slot.own) {
  opacity: 0.55;
  cursor: not-allowed;
}
.slot-name {
  margin-top: 0.3rem;
  font-size: 0.72rem;
  font-weight: 600;
  width: 100%;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #ddd;
}
:deep(.slot-wrap.slot) {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.45rem 0.25rem 0.35rem;
  border: 1px solid #2a3f5f;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.2);
  min-width: 0;
  cursor: default;
}
:deep(.slot-wrap.market-slot) {
  cursor: pointer;
  font: inherit;
  color: inherit;
  width: 100%;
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
@media (max-width: 720px) {
  .market-columns {
    grid-template-columns: 1fr;
  }
}
</style>