<script setup>
import ItemIcon from './ItemIcon.vue'
import { buildItemDetail } from '../utils/itemDetail.js'
import { computed } from 'vue'

const props = defineProps({
  show: Boolean,
  listing: { type: Object, default: null },
  loading: Boolean,
})

const emit = defineEmits(['close', 'confirm'])

const detail = computed(() => (props.listing ? buildItemDetail(props.listing.item) : null))
</script>

<template>
  <Transition name="fade">
    <div v-if="show && listing" class="backdrop" @click.self="emit('close')">
      <div class="panel" role="dialog" aria-label="确认购买">
        <header>
          <h3>确认购买</h3>
          <button type="button" class="x" aria-label="关闭" @click="emit('close')">×</button>
        </header>

        <div class="main">
          <ItemIcon :item="listing.item" :rarity="listing.item.rarity" size="md" />
          <div class="info">
            <p class="name">{{ listing.item.name }}</p>
            <p class="seller">卖家 @{{ listing.sellerName }}</p>
            <dl v-if="detail?.lines.length" class="lines">
              <template v-for="(line, i) in detail.lines" :key="i">
                <dt v-if="line.k">{{ line.k }}</dt>
                <dd>{{ line.v }}</dd>
              </template>
            </dl>
            <p class="price">售价 <strong>{{ listing.price }}</strong> 灵石</p>
          </div>
        </div>

        <footer>
          <button type="button" class="ghost" :disabled="loading" @click="emit('close')">取消</button>
          <button type="button" class="primary" :disabled="loading" @click="emit('confirm')">
            {{ loading ? '购买中…' : `支付 ${listing.price} 灵石` }}
          </button>
        </footer>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 920;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.panel {
  width: 100%;
  max-width: 380px;
  background: #16213e;
  border: 1px solid #2a3f5f;
  border-radius: 12px;
  padding: 1.15rem;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}
header h3 {
  margin: 0;
  color: #c9a227;
  font-size: 1rem;
}
.x {
  background: none;
  border: none;
  color: #888;
  font-size: 1.5rem;
  cursor: pointer;
}
.main {
  display: flex;
  gap: 1rem;
  margin-bottom: 1rem;
}
.info {
  flex: 1;
  min-width: 0;
}
.name {
  margin: 0 0 0.25rem;
  font-size: 1.05rem;
  font-weight: 600;
}
.seller {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  color: #888;
}
.lines {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.15rem 0.5rem;
  font-size: 0.8rem;
  margin: 0 0 0.5rem;
}
.lines dt {
  color: #666;
  margin: 0;
}
.lines dd {
  margin: 0;
  color: #ccc;
}
.price {
  margin: 0;
  color: #aaa;
}
.price strong {
  color: #c9a227;
  font-size: 1.1rem;
}
footer {
  display: flex;
  gap: 0.5rem;
}
footer button {
  flex: 1;
  padding: 0.5rem;
  border-radius: 8px;
  cursor: pointer;
  font-size: 0.9rem;
}
.ghost {
  background: transparent;
  border: 1px solid #2a3f5f;
  color: #aaa;
}
.primary {
  background: #c9a227;
  border: none;
  color: #1a1a1a;
  font-weight: 600;
}
.primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
