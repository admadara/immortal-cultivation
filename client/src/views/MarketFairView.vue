<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useUserStore } from '../stores/user.js'
import ShopSectionModal from '../components/ShopSectionModal.vue'
import MarketStallPanel from '../components/market/MarketStallPanel.vue'
import ExchangePanel from '../components/market/ExchangePanel.vue'
import {
  resolvePageBackground,
  resolveMarketFairZoneImage,
  MARKET_FAIR_HOTSPOTS,
  MARKET_FAIR_SCENE_BG_POSITION,
} from '../utils/gameAssets.js'
import { useGameNotify } from '../composables/useGameNotify.js'

const route = useRoute()
const user = useUserStore()
const notify = useGameNotify()
const fairBg = resolvePageBackground('market')
const activeModal = ref(null)

const modalMeta = computed(() => {
  const map = {
    stall: {
      title: '神秘地摊',
      hint: '盲盒揭晓 · 每日三批刷新 · 可出灵种与装备',
      size: 'wide',
    },
    exchange: {
      title: '交易所',
      hint: '玩家挂单买卖 · 丹药不可交易',
      size: 'xlarge',
    },
  }
  return map[activeModal.value] ?? null
})

const hotspots = computed(() =>
  MARKET_FAIR_HOTSPOTS.map((h) => ({ ...h, disabled: false, badge: null }))
)

onMounted(async () => {
  await user.refresh()
  openFromQuery()
})

watch(
  () => route.query.open,
  () => openFromQuery()
)

function openFromQuery() {
  const q = route.query.open
  if (q === 'stall' || q === 'exchange') activeModal.value = q
}

const exchangeSellItemId = computed(() => route.query.sellItem ?? null)

function openModal(id) {
  activeModal.value = id
}

function closeModal() {
  activeModal.value = null
}

function onPanelMsg(text) {
  notify.success(text)
}

function onPanelErr(text) {
  notify.error(text)
}
</script>

<template>
  <div class="page page-scene page-market">
    <div class="scene-wrap">
      <div
        class="scene"
        :style="
          fairBg
            ? {
                backgroundImage: `url(${fairBg})`,
                backgroundPosition: MARKET_FAIR_SCENE_BG_POSITION,
              }
            : undefined
        "
      >
        <div class="scene-scrim" aria-hidden="true" />
        <div class="hotspot-layer">
          <button
            v-for="spot in hotspots"
            :key="spot.id"
            type="button"
            class="hotspot"
            :style="{
              left: `${spot.left}%`,
              top: `${spot.top}%`,
              width: `${spot.width}%`,
              height: `${spot.height}%`,
            }"
            :aria-label="spot.label"
            @click="openModal(spot.id)"
          >
            <img
              v-if="resolveMarketFairZoneImage(spot.id)"
              class="zone-thumb"
              :src="resolveMarketFairZoneImage(spot.id)"
              alt=""
            />
            <span class="hotspot-label">{{ spot.label }}</span>
          </button>
        </div>
        <p class="future-hint" aria-hidden="true">中央广场预留 · 后续可扩展拍卖行等</p>
      </div>
    </div>

    <header class="hud">
      <h2>交易会</h2>
      <p class="guide">点击两侧摊位进入地摊或交易所</p>
    </header>

    <ShopSectionModal
      :show="!!activeModal && !!modalMeta"
      :title="modalMeta?.title ?? ''"
      :hint="modalMeta?.hint ?? ''"
      :header-image="activeModal ? resolveMarketFairZoneImage(activeModal) : null"
      :size="modalMeta?.size ?? 'default'"
      banner-blend
      @close="closeModal"
    >
      <MarketStallPanel
        v-if="activeModal === 'stall'"
        @message="onPanelMsg"
        @error="onPanelErr"
      />
      <ExchangePanel
        v-else-if="activeModal === 'exchange'"
        :initial-sell-item-id="exchangeSellItemId"
        @message="onPanelMsg"
        @error="onPanelErr"
      />
    </ShopSectionModal>
  </div>
</template>

<style scoped>
.page-market .scene-wrap {
  background: linear-gradient(165deg, #1a2438 0%, #12182a 50%, #141828 100%);
}
.page-market .scene-scrim {
  background: linear-gradient(
    180deg,
    rgba(12, 14, 28, 0.35) 0%,
    rgba(12, 14, 28, 0.08) 40%,
    rgba(12, 14, 28, 0.3) 100%
  );
}
.hotspot {
  position: absolute;
  margin: 0;
  padding: 0;
  border: none;
  background: rgba(12, 14, 28, 0.15);
  cursor: pointer;
  overflow: hidden;
  transition:
    background 0.2s,
    filter 0.2s,
    transform 0.15s;
}
.hotspot:hover,
.hotspot:focus-visible {
  background: rgba(12, 14, 28, 0.22);
  outline: none;
}
.zone-thumb {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.58;
  pointer-events: none;
  transition: opacity 0.2s;
}
.hotspot:hover .zone-thumb,
.hotspot:focus-visible .zone-thumb {
  opacity: 0.82;
}
.hotspot-label {
  position: absolute;
  left: 50%;
  bottom: 4%;
  transform: translateX(-50%);
  z-index: 2;
  padding: 0.2rem 0.55rem;
  font-size: 0.7rem;
  font-weight: 600;
  color: #f0e6c8;
  background: rgba(12, 14, 28, 0.65);
  border: 1px solid rgba(201, 162, 39, 0.4);
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
  backdrop-filter: blur(4px);
}
.future-hint {
  position: absolute;
  left: 50%;
  top: 22%;
  transform: translateX(-50%);
  margin: 0;
  font-size: 0.72rem;
  color: rgba(200, 200, 210, 0.35);
  pointer-events: none;
  letter-spacing: 0.08em;
}
.hud {
  position: relative;
  z-index: 2;
  max-width: 28rem;
  padding: 1rem 1.25rem 1.5rem;
  pointer-events: none;
}
.hud h2 {
  margin: 0 0 0.35rem;
  color: #f0e6c8;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.85);
}
.guide {
  margin: 0;
  font-size: 0.85rem;
  color: rgba(232, 245, 240, 0.75);
}
.ok {
  color: #7fdbca;
  font-size: 0.85rem;
}
.err {
  color: #f88;
  font-size: 0.85rem;
}
</style>
