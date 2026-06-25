<script setup>
import { ref, computed, onMounted } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import ItemSlot from '../components/ItemSlot.vue'
import ShopSectionModal from '../components/ShopSectionModal.vue'
import { resolveCatalogIcon } from '../utils/itemIcon.js'
import {
  resolvePageBackground,
  SHOP_HOTSPOTS,
  SHOP_SCENE_BG_POSITION,
} from '../utils/gameAssets.js'
import { useRouteReset } from '../composables/useRouteReset.js'
import { useGameNotify } from '../composables/useGameNotify.js'

const user = useUserStore()
const notify = useGameNotify()
const shopBg = resolvePageBackground('shop')
const catalog = ref(null)
const activeModal = ref(null)

const RECIPE_EXCLUDE = new Set(['pill_000', 'pill_099'])

const recipeBuyable = computed(() =>
  (catalog.value?.pillRecipes ?? []).filter(
    (p) =>
      p.rarity === '平凡' &&
      !RECIPE_EXCLUDE.has(p.pillId) &&
      p.buyable !== false &&
      p.buyPrice > 0
  )
)

const directBuyPills = computed(() =>
  (catalog.value?.pillRecipes ?? []).filter((p) => (p.directBuyPrice ?? 0) > 0)
)

const catalogMaterials = computed(() =>
  (catalog.value?.items ?? []).filter((i) => i.type !== '装备')
)

const catalogEquipment = computed(() =>
  (catalog.value?.items ?? []).filter((i) => i.type === '装备')
)

const modalMeta = computed(() => {
  const map = {
    materials: {
      title: '材料与器具',
      hint: '药草、药鼎、丹火等 · 购买后入仓库',
      show: catalogMaterials.value.length > 0,
    },
    equipment: {
      title: '法器专柜',
      hint: '平凡/珍品装备 · 购买后入洞府装备阁穿戴',
      show: catalogEquipment.value.length > 0,
    },
    pills: {
      title: '直购成丹',
      hint: '成品丹药，价格高于按丹方购入',
      show: directBuyPills.value.length > 0,
    },
    recipes: {
      title: '购买丹方',
      hint: '购入丹方图纸入仓库，炼丹时药液满足条件方可参与凝丹',
      show: recipeBuyable.value.length > 0,
    },
    waste: {
      title: '废丹回收',
      hint: '回收价 = 本炉药材成本 × 10%',
      show: true,
    },
  }
  return map[activeModal.value] ?? null
})

const hotspots = computed(() =>
  SHOP_HOTSPOTS.map((h) => {
    let disabled = false
    if (h.id === 'materials') disabled = !catalogMaterials.value.length
    if (h.id === 'equipment') disabled = !catalogEquipment.value.length
    if (h.id === 'pills') disabled = !directBuyPills.value.length
    if (h.id === 'recipes') disabled = !recipeBuyable.value.length
    const badge =
      h.id === 'waste' && user.wastePills.length ? user.wastePills.length : null
    return { ...h, disabled, badge }
  })
)

useRouteReset(closeModal)

onMounted(async () => {
  try {
    await user.refresh()
    catalog.value = await api.catalog()
  } catch (e) {
    notify.error(e.message)
  }
})

function openModal(id) {
  const spot = hotspots.value.find((h) => h.id === id)
  if (spot?.disabled) return
  activeModal.value = id
}

function closeModal() {
  activeModal.value = null
}

async function buy(templateId, purchaseType) {
  try {
    const r = await api.buy(templateId, purchaseType)
    user.user = r.user
    await user.refresh()
    const label = r.item.type === '丹方' ? '丹方' : '道具'
    notify.success(`购入${label} ${r.item.name}，花费 ${r.spent} 灵石`)
  } catch (e) {
    const map = {
      INSUFFICIENT_SPIRIT_STONES: '灵石不足',
      PILL_NOT_BUYABLE: '该丹方仅可自炼，不可直购',
    }
    notify.error(map[e.message] || e.message)
  }
}

async function recycle(itemId, basis) {
  try {
    const r = await user.recycleWaste(itemId)
    notify.success(`回收废丹，获得 ${r.payout} 灵石（药材成本 ${basis} × 10%）`)
    if (!user.wastePills.length) closeModal()
  } catch (e) {
    notify.error(e.message)
  }
}
</script>

<template>
  <div class="page page-scene page-shop">
    <div class="scene-wrap">
      <div
        class="scene"
        :style="
          shopBg
            ? {
                backgroundImage: `url(${shopBg})`,
                backgroundPosition: SHOP_SCENE_BG_POSITION,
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
            :class="{ disabled: spot.disabled, 'has-badge': spot.badge }"
            :style="{
              left: `${spot.left}%`,
              top: `${spot.top}%`,
              width: `${spot.width}%`,
              height: `${spot.height}%`,
            }"
            :aria-label="spot.label"
            :disabled="spot.disabled"
            @click="openModal(spot.id)"
          >
            <span class="hotspot-label">{{ spot.label }}</span>
            <span v-if="spot.badge" class="hotspot-badge">{{ spot.badge }}</span>
          </button>
        </div>
      </div>
    </div>

    <header class="hud">
      <h2>百宝阁</h2>
      <p class="bar">
        灵石：<strong>{{ user.user?.spiritStones ?? 0 }}</strong>
      </p>
      <p class="guide">点击场景中发光区域进入各柜台 · 悬停图标可看药液与效果</p>
    </header>

    <ShopSectionModal
      :show="!!activeModal && !!modalMeta && modalMeta.show !== false"
      :title="modalMeta?.title ?? ''"
      :hint="modalMeta?.hint ?? ''"
      @close="closeModal"
    >
      <template v-if="activeModal === 'waste'">
        <p v-if="!user.wastePills.length" class="empty">仓库暂无废丹</p>
        <ul v-else class="waste-list">
          <li v-for="p in user.wastePills" :key="p.id">
            <span class="waste-name">{{ p.name }} <small>#{{ p.id }}</small></span>
            <span class="hint">药材成本 {{ p.meta?.herbCostBasis ?? 0 }}</span>
            <button type="button" class="btn-waste" @click="recycle(p.id, p.meta?.herbCostBasis)">
              卖出
            </button>
          </li>
        </ul>
      </template>

      <template v-else-if="activeModal === 'pills'">
        <div class="shop-grid pills-grid">
          <div v-for="recipe in directBuyPills" :key="recipe.pillId" class="shop-cell">
            <ItemSlot
              :item="{ ...recipe, type: '丹药', templateId: recipe.pillId }"
              kind="pill"
              :rarity="recipe.rarity"
              placement="above"
            />
            <p class="cell-name">{{ recipe.name }}</p>
            <p class="cell-price">{{ recipe.directBuyPrice }} 灵石</p>
            <button
              type="button"
              class="cell-buy pill-buy"
              @click="buy(recipe.pillId, 'direct')"
            >
              购买成丹
            </button>
          </div>
        </div>
      </template>

      <template v-else-if="activeModal === 'recipes'">
        <div class="ref-grid recipe-buy-grid">
          <article v-for="recipe in recipeBuyable" :key="recipe.pillId" class="ref-card">
            <ItemSlot
              :item="{ ...recipe, type: '丹方', templateId: recipe.pillId, name: `${recipe.name}·丹方` }"
              kind="recipe"
              :rarity="recipe.rarity"
              placement="above"
            />
            <span class="name">{{ recipe.name }}·丹方</span>
            <p class="liquid">药液：{{ recipe.liquidText }}</p>
            <p class="effect">{{ recipe.effectSummary }}</p>
            <p v-if="recipe.hint" class="recipe-hint">{{ recipe.hint }}</p>
            <p class="recipe-price">{{ recipe.buyPrice }} 灵石</p>
            <button type="button" class="cell-buy recipe-buy" @click="buy(recipe.pillId, 'recipe')">
              购买丹方
            </button>
          </article>
        </div>
      </template>

      <template v-else-if="activeModal === 'equipment'">
        <div class="shop-grid">
          <div v-for="item in catalogEquipment" :key="item.templateId" class="shop-cell">
            <ItemSlot
              :item="item"
              kind="herb"
              :rarity="item.rarity"
              placement="above"
            />
            <p class="cell-name">{{ item.name }}</p>
            <p class="cell-meta">{{ item.type }} · {{ item.rarity }}</p>
            <p class="cell-price">{{ item.buyPrice }} 灵石</p>
            <button type="button" class="cell-buy" @click="buy(item.templateId)">购买</button>
          </div>
        </div>
      </template>

      <template v-else-if="activeModal === 'materials'">
        <div class="shop-grid">
          <div
            v-for="item in catalogMaterials"
            :key="item.templateId"
            class="shop-cell"
          >
            <ItemSlot
              :item="item"
              :kind="resolveCatalogIcon(item)"
              :rarity="item.rarity"
              placement="above"
            />
            <p class="cell-name">{{ item.name }}</p>
            <p class="cell-meta">{{ item.type }}</p>
            <p class="cell-price">{{ item.buyPrice }} 灵石</p>
            <button type="button" class="cell-buy" @click="buy(item.templateId)">购买</button>
          </div>
        </div>
      </template>
    </ShopSectionModal>
  </div>
</template>

<style scoped>
.page-shop .scene-wrap {
  background: #141828;
}

.page-shop .scene-scrim {
  background: linear-gradient(
    180deg,
    rgba(12, 14, 28, 0.35) 0%,
    rgba(12, 14, 28, 0.08) 40%,
    rgba(12, 14, 28, 0.25) 100%
  );
}

.hotspot {
  position: absolute;
  margin: 0;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  background: rgba(201, 162, 39, 0.06);
  cursor: pointer;
  transition:
    background 0.2s,
    border-color 0.2s,
    box-shadow 0.2s;
}

.hotspot:not(.disabled):hover,
.hotspot:not(.disabled):focus-visible {
  background: rgba(201, 162, 39, 0.18);
  border-color: rgba(232, 200, 74, 0.55);
  box-shadow: 0 0 20px rgba(232, 200, 74, 0.25);
  outline: none;
}

.hotspot.disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

.hotspot-label {
  position: absolute;
  left: 50%;
  bottom: 6%;
  transform: translateX(-50%);
  padding: 0.2rem 0.55rem;
  font-size: 0.72rem;
  font-weight: 600;
  color: #f0e6c8;
  background: rgba(12, 14, 28, 0.72);
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 4px;
  white-space: nowrap;
  pointer-events: none;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
}

.hotspot-badge {
  position: absolute;
  top: 8%;
  right: 8%;
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 0.35rem;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.25rem;
  text-align: center;
  color: #1a1a1a;
  background: #e8c84a;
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
  color: #f0e6c8;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.85);
}

.bar {
  margin: 0 0 0.35rem;
  color: #ddd;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.8);
}

.bar strong {
  color: #e8c84a;
}

.guide {
  font-size: 0.8rem;
  color: #bbb;
  line-height: 1.45;
  margin: 0;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.85);
}

.ok {
  margin: 0.5rem 0 0;
  color: #7fdbca;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
}

.err {
  margin: 0.5rem 0 0;
  color: #f88;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
}

.empty {
  color: #888;
  text-align: center;
  margin: 1.5rem 0;
}

.waste-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.waste-list li {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.65rem 0;
  border-bottom: 1px solid rgba(42, 63, 95, 0.6);
}

.waste-list li:last-child {
  border-bottom: none;
}

.waste-name {
  font-weight: 600;
  color: #eee;
}

.waste-name small {
  font-weight: 400;
  color: #888;
}

.hint {
  font-size: 0.85rem;
  color: #888;
}

.btn-waste {
  margin-left: auto;
  padding: 0.35rem 0.85rem;
  border: none;
  border-radius: 6px;
  background: #6b4423;
  color: #fff;
  cursor: pointer;
}

.btn-waste:hover {
  background: #7d5030;
}

.shop-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 1rem 0.75rem;
  width: 100%;
  overflow: visible;
}

.shop-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  width: 100%;
  max-width: 120px;
  justify-self: center;
}

.shop-cell :deep(.item-slot) {
  margin: 0 auto;
}

.cell-name {
  margin: 0.4rem 0 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: #eee;
  line-height: 1.25;
  word-break: break-all;
}

.cell-meta {
  margin: 0.15rem 0 0;
  font-size: 0.7rem;
  color: #888;
}

.cell-price {
  margin: 0.2rem 0 0.35rem;
  font-size: 0.75rem;
  color: #c9a227;
}

.cell-buy {
  width: 100%;
  padding: 0.35rem 0.25rem;
  border: 1px solid rgba(61, 90, 128, 0.6);
  border-radius: 6px;
  background: linear-gradient(180deg, #3d5a80 0%, #2f4768 100%);
  color: #f0f0f0;
  font-size: 0.72rem;
  cursor: pointer;
  line-height: 1.2;
  transition:
    background 0.15s,
    border-color 0.15s;
}

.cell-buy:hover {
  background: linear-gradient(180deg, #4d6a90 0%, #3d5a80 100%);
  border-color: rgba(127, 219, 202, 0.45);
}

.pill-buy {
  border-color: rgba(201, 162, 39, 0.45);
  background: linear-gradient(180deg, #6a5a28 0%, #4a3c18 100%);
  color: #f0e6c8;
}

.pill-buy:hover {
  background: linear-gradient(180deg, #7d6a32 0%, #5a4a20 100%);
  border-color: rgba(232, 200, 74, 0.65);
}

.ref-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 0.85rem;
  width: 100%;
}

.ref-card {
  background: rgba(15, 22, 45, 0.72);
  border-radius: 10px;
  padding: 0.85rem;
  border: 1px dashed rgba(201, 162, 39, 0.38);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.03) inset;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.recipe-buy-grid .ref-card :deep(.item-slot) {
  margin-bottom: 0.35rem;
}

.recipe-hint {
  font-size: 0.75rem;
  color: #888;
  margin: 0.25rem 0 0;
}

.recipe-price {
  margin: 0.35rem 0 0.5rem;
  font-size: 0.85rem;
  color: #c9a227;
}

.recipe-buy {
  margin-top: auto;
  width: 100%;
}

.ref-card .name {
  font-weight: 600;
  color: #eee;
}

.liquid,
.effect {
  font-size: 0.85rem;
  color: #aaa;
  margin: 0.35rem 0 0;
}

.effect {
  color: #7fdbca;
}
</style>
