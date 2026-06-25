<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import ItemIcon from '../components/ItemIcon.vue'

const user = useUserStore()
const stall = ref(null)
const err = ref('')
const msg = ref('')
const buying = ref(null)
const reveal = ref(null)
const nowMs = ref(Date.now())
let tickTimer = null

const countdownText = computed(() => {
  if (!stall.value?.nextRefreshAt) return ''
  const left = new Date(stall.value.nextRefreshAt).getTime() - nowMs.value
  if (left <= 0) return '即将刷新…'
  const h = Math.floor(left / 3600000)
  const m = Math.floor((left % 3600000) / 60000)
  const s = Math.floor((left % 60000) / 1000)
  if (h > 0) return `${h} 小时 ${m} 分`
  if (m > 0) return `${m} 分 ${s} 秒`
  return `${s} 秒`
})

onMounted(() => {
  load()
  tickTimer = setInterval(() => {
    nowMs.value = Date.now()
    if (stall.value?.nextRefreshAt && new Date(stall.value.nextRefreshAt).getTime() <= nowMs.value) {
      load()
    }
  }, 1000)
})

onUnmounted(() => {
  if (tickTimer) clearInterval(tickTimer)
})

async function load() {
  err.value = ''
  try {
    stall.value = await api.marketStall()
    await user.refresh()
  } catch (e) {
    err.value = e.message
  }
}

async function buy(slotId) {
  err.value = ''
  msg.value = ''
  reveal.value = null
  buying.value = slotId
  try {
    const r = await api.marketStallBuy(slotId)
    user.user = r.user
    user.inventory = r.inventory
    msg.value = `揭晓：${r.revealed.name}（${r.revealed.rarity}）`
    reveal.value = r.revealed
    stall.value = await api.marketStall()
  } catch (e) {
    const map = { NOT_ENOUGH_SPIRIT_STONES: '灵石不足', SLOT_SOLD: '该格已售出' }
    err.value = map[e.message] || e.message
  } finally {
    buying.value = null
  }
}
</script>

<template>
  <div class="page">
    <h2>神秘地摊</h2>
    <p class="bar">
      灵石 <strong>{{ user.user?.spiritStones ?? 0 }}</strong>
    </p>
    <section v-if="stall" class="schedule card">
      <p class="schedule-title">刷新时刻（{{ stall.timezone }}）</p>
      <p class="cron">{{ stall.refreshHint }}</p>
      <p class="current">{{ stall.scheduleText }}</p>
      <p class="countdown">
        距下次换新货：<strong>{{ countdownText }}</strong>
        <span class="at">（{{ stall.nextRefreshDate }} {{ stall.periodEndLabel }}）</span>
      </p>
    </section>
    <p class="hint">
      每格 {{ stall?.price ?? 100 }} 灵石，购买后揭晓真名与属性。
      货池含<strong>药草、丹火、药鼎、成丹</strong>（约 10% 概率为丹药盲盒）；
      每日 08:00 / 16:00 / 24:00 自动换新，也可等倒计时结束刷新。
    </p>
    <p v-if="msg" class="ok">{{ msg }}</p>
    <p v-if="err" class="err">{{ err }}</p>

    <div v-if="reveal" class="reveal card">
      <h3>刚购入</h3>
      <div class="reveal-row">
        <ItemIcon :item="reveal" :rarity="reveal.rarity" size="lg" />
        <div>
          <p>{{ reveal.name }} · {{ reveal.rarity }} · {{ reveal.type }}</p>
          <p class="meta">#{{ reveal.id }}</p>
        </div>
      </div>
    </div>

    <div v-if="stall" class="grid">
      <article v-for="s in stall.slots" :key="s.slotId" class="card" :class="{ sold: s.sold }">
        <ItemIcon kind="unknown" rarity="平凡" size="md" class="stall-icon" />
        <p class="desc">{{ s.description }}</p>
        <p v-if="s.rarityHint" class="hint-tag">气息似「{{ s.rarityHint }}」</p>
        <p class="price">{{ s.price }} 灵石</p>
        <button
          type="button"
          :disabled="s.sold || buying === s.slotId"
          @click="buy(s.slotId)"
        >
          {{ s.sold ? '已售' : buying === s.slotId ? '购买中…' : '买下盲盒' }}
        </button>
      </article>
    </div>
  </div>
</template>

<style scoped>
.bar {
  margin-bottom: 0.5rem;
  color: #aaa;
}
.bar strong {
  color: #c9a227;
}
.schedule {
  margin-bottom: 1rem;
  padding: 0.75rem 1rem;
  background: #16213e;
  border: 1px solid #2a3f5f;
  border-radius: 8px;
}
.schedule-title {
  margin: 0 0 0.35rem;
  font-size: 0.85rem;
  color: #c9a227;
}
.cron {
  margin: 0 0 0.5rem;
  font-size: 0.8rem;
  color: #888;
}
.current {
  margin: 0 0 0.35rem;
  font-size: 0.9rem;
  color: #ccc;
}
.countdown {
  margin: 0;
  font-size: 0.9rem;
  color: #7fdbca;
}
.countdown strong {
  color: #e8e8e8;
}
.countdown .at {
  color: #666;
  font-size: 0.8rem;
  margin-left: 0.35rem;
}
.hint {
  font-size: 0.85rem;
  color: #666;
  margin-bottom: 1rem;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 1rem;
  width: 100%;
  flex: 1;
  align-content: start;
}
.card {
  background: #16213e;
  border: 1px solid #2a3f5f;
  border-radius: 10px;
  padding: 1rem;
}
.card.sold {
  opacity: 0.55;
}
.desc {
  font-size: 0.9rem;
  line-height: 1.45;
  color: #ccc;
  min-height: 3.5em;
}
.hint-tag {
  font-size: 0.8rem;
  color: #9b59b6;
  margin: 0.5rem 0;
}
.price {
  color: #c9a227;
  margin: 0.5rem 0;
}
.card button {
  width: 100%;
  padding: 0.45rem;
  border: none;
  border-radius: 6px;
  background: #3d5a80;
  color: #fff;
  cursor: pointer;
}
.reveal {
  margin-bottom: 1rem;
  border-color: #7fdbca;
}
.reveal-row {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.reveal-row p {
  margin: 0.25rem 0;
}
.grid .card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.stall-icon {
  margin: 0 auto 0.5rem;
  opacity: 0.85;
  display: flex;
  justify-content: center;
}
.hint strong {
  color: #c9a227;
  font-weight: 600;
}
.ok {
  color: #7fdbca;
}
.err {
  color: #f66;
}
.meta {
  color: #666;
  font-size: 0.85rem;
}
</style>
