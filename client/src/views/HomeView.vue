<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useUserStore } from '../stores/user.js'
import { useAlchemyStore } from '../stores/alchemy.js'
import ShopSectionModal from '../components/ShopSectionModal.vue'
import WarehousePanel from '../components/home/WarehousePanel.vue'
import EquipmentPanel from '../components/home/EquipmentPanel.vue'
import SpiritFieldPanel from '../components/home/SpiritFieldPanel.vue'
import AlchemyPanel from '../components/home/AlchemyPanel.vue'
import CultivationPanel from '../components/home/CultivationPanel.vue'
import CombatPanel from '../components/home/CombatPanel.vue'
import PetsPanel from '../components/home/PetsPanel.vue'
import {
  resolvePageBackground,
  resolveHomeZoneImage,
  HOME_HOTSPOTS,
  HOME_SCENE_BG_POSITION,
} from '../utils/gameAssets.js'
import { useRouteReset } from '../composables/useRouteReset.js'
import { HOME_MODAL_BGM } from '../utils/bgmAssets.js'
import { useGameBgm } from '../composables/useGameBgm.js'
import { useGameNotify } from '../composables/useGameNotify.js'
import { useUiStore } from '../stores/ui.js'

const route = useRoute()
const ui = useUiStore()
const user = useUserStore()
const bgm = useGameBgm()
const alchemy = useAlchemyStore()
const homeBg = resolvePageBackground('home')
const activeModal = ref(null)
const notify = useGameNotify()

const OPEN_IDS = new Set([
  'warehouse',
  'equipment',
  'spiritField',
  'alchemy',
  'cultivation',
  'combat',
  'pets',
])

const modalMeta = computed(() => {
  const map = {
    warehouse: {
      title: '仓库',
      hint: '药草、丹药等 · 双击使用 · 右键菜单',
      size: 'wide',
    },
    equipment: {
      title: '装备阁',
      hint: '六部位穿戴 · 秘境、地摊、宗门任务等途径掉落',
      size: 'wide',
    },
    spiritField: {
      title: '灵田',
      hint: '播种灵种，收获高级药草',
      size: 'wide',
    },
    alchemy: {
      title: '炼丹炉',
      hint: '开炉炼丹、凝丹入仓',
      size: 'xlarge',
    },
    cultivation: {
      title: '修炼室',
      hint: '服丹修炼、查看境界与战斗属性',
      size: 'xlarge',
    },
    combat: {
      title: '试炼场',
      hint: '讨伐妖兽，胜利可掉落妖兽蛋与专属材料',
      size: 'xlarge',
    },
    pets: {
      title: '驭兽栏',
      hint: '孵化妖兽蛋、培养出战妖兽',
      size: 'wide',
    },
  }
  return map[activeModal.value] ?? null
})

const seedCount = computed(
  () => user.inventory.filter((i) => i.type === '灵种').length
)
const equipCount = computed(
  () => user.inventory.filter((i) => i.type === '装备').length
)
const eggCount = computed(
  () => user.inventory.filter((i) => i.type === '妖兽蛋').length
)

const hotspots = computed(() =>
  HOME_HOTSPOTS.map((h) => {
    let badge = null
    if (h.id === 'spiritField' && seedCount.value) badge = seedCount.value
    if (h.id === 'equipment' && equipCount.value) badge = equipCount.value
    if (h.id === 'pets' && eggCount.value) badge = eggCount.value
    if (h.id === 'alchemy' && alchemy.session?.status === 'active') badge = '炼'
    return { ...h, disabled: false, badge }
  })
)

useRouteReset(closeModal)

onMounted(async () => {
  try {
    await user.refresh()
  } catch (e) {
    notify.error(e.message)
    return
  }
  await alchemy.loadSession()
  openFromQuery()
})

watch(
  () => route.query.open,
  () => openFromQuery()
)

watch(
  () => ui.warehouseOpenTick,
  () => {
    if (ui.warehouseOpenTick > 0) activeModal.value = 'warehouse'
  }
)

function openFromQuery() {
  const raw = route.query.open
  const q = Array.isArray(raw) ? raw[0] : raw
  if (typeof q === 'string' && OPEN_IDS.has(q)) activeModal.value = q
}

function openModal(id) {
  activeModal.value = id
}

function closeModal() {
  activeModal.value = null
}

watch(activeModal, (id) => {
  const track = id ? HOME_MODAL_BGM[id] : null
  if (track) bgm.setScene(track)
  else bgm.clearScene()
})

function onPanelMsg(text) {
  notify.success(text)
}

function onPanelErr(text) {
  notify.error(text)
}
</script>

<template>
  <div class="page page-scene page-home">
    <div class="scene-wrap">
      <div
        class="scene"
        :style="
          homeBg
            ? {
                backgroundImage: `url(${homeBg})`,
                backgroundPosition: HOME_SCENE_BG_POSITION,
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
            :class="{ 'has-badge': spot.badge }"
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
              v-if="resolveHomeZoneImage(spot.id)"
              class="zone-thumb"
              :src="resolveHomeZoneImage(spot.id)"
              alt=""
            />
            <span class="hotspot-label">{{ spot.label }}</span>
            <span v-if="spot.badge" class="hotspot-badge">{{ spot.badge }}</span>
          </button>
        </div>
      </div>
    </div>

    <header class="hud">
      <h2>洞府</h2>
      <p class="guide">点击场景：仓库、装备、灵田、炼丹、修炼、试炼、驭兽</p>
    </header>

    <ShopSectionModal
      :show="!!activeModal && !!modalMeta"
      :title="modalMeta?.title ?? ''"
      :hint="modalMeta?.hint ?? ''"
      :header-image="activeModal ? resolveHomeZoneImage(activeModal) : null"
      :size="modalMeta?.size ?? 'default'"
      @close="closeModal"
    >
      <WarehousePanel v-if="activeModal === 'warehouse'" />
      <EquipmentPanel v-else-if="activeModal === 'equipment'" />
      <SpiritFieldPanel
        v-else-if="activeModal === 'spiritField'"
        @message="onPanelMsg"
        @error="onPanelErr"
      />
      <AlchemyPanel v-else-if="activeModal === 'alchemy'" />
      <CultivationPanel v-else-if="activeModal === 'cultivation'" />
      <CombatPanel v-else-if="activeModal === 'combat'" />
      <PetsPanel v-else-if="activeModal === 'pets'" />
    </ShopSectionModal>
  </div>
</template>

<style scoped>
.page-home .scene-wrap {
  background: linear-gradient(165deg, #1a2838 0%, #0f1a14 45%, #141828 100%);
}
.page-home .scene-scrim {
  background: linear-gradient(
    180deg,
    rgba(12, 20, 18, 0.4) 0%,
    rgba(12, 14, 28, 0.1) 45%,
    rgba(12, 20, 18, 0.35) 100%
  );
}
.hotspot {
  position: absolute;
  margin: 0;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  background: rgba(127, 219, 202, 0.08);
  cursor: pointer;
  transition:
    background 0.2s,
    border-color 0.2s,
    box-shadow 0.2s;
}
.hotspot:hover,
.hotspot:focus-visible {
  background: rgba(127, 219, 202, 0.2);
  border-color: rgba(127, 219, 202, 0.5);
  box-shadow: 0 0 18px rgba(127, 219, 202, 0.2);
  outline: none;
}
.zone-thumb {
  position: absolute;
  inset: 10%;
  width: 80%;
  height: 68%;
  object-fit: cover;
  border-radius: 6px;
  opacity: 0.55;
  pointer-events: none;
}
.hotspot:hover .zone-thumb {
  opacity: 0.85;
}
.hotspot-label {
  position: absolute;
  left: 50%;
  bottom: 5%;
  z-index: 2;
  transform: translateX(-50%);
  padding: 0.15rem 0.45rem;
  font-size: 0.65rem;
  font-weight: 600;
  color: #e8f5f0;
  background: rgba(12, 20, 18, 0.75);
  border: 1px solid rgba(127, 219, 202, 0.45);
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
}
.hotspot-badge {
  position: absolute;
  top: 6%;
  right: 6%;
  z-index: 2;
  min-width: 1.1rem;
  height: 1.1rem;
  padding: 0 0.3rem;
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1.1rem;
  text-align: center;
  color: #1a1a1a;
  background: #7fdbca;
  border-radius: 999px;
  pointer-events: none;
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
  color: #e8f5f0;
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
