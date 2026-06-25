<script setup>
import { ref, computed } from 'vue'
import { useUserStore } from '../../stores/user.js'
import { useInventoryContextMenu } from '../../composables/useInventoryContextMenu.js'
import ItemSlot from '../ItemSlot.vue'
import ItemContextMenu from '../ItemContextMenu.vue'

const user = useUserStore()
const filter = ref('全部')
const types = ['全部', '药草', '药鼎', '丹火', '丹方', '丹药', '装备', '灵种', '妖兽蛋']

const filtered = computed(() => {
  if (filter.value === '全部') return user.inventory
  return user.inventory.filter((i) => i.type === filter.value)
})

const {
  menuOpen,
  menuItem,
  menuPos,
  menuActions,
  openMenu,
  closeMenu,
  runAction,
  onItemDoubleClick,
} = useInventoryContextMenu()
</script>

<template>
  <div class="warehouse-panel">
    <p class="bar">共 {{ user.inventory.length }} 件 · 悬停详情 · 双击使用 · 右键菜单</p>
    <div class="tabs">
      <button
        v-for="t in types"
        :key="t"
        type="button"
        :class="{ active: filter === t }"
        @click="filter = t"
      >
        {{ t }}
      </button>
    </div>
    <div v-if="filtered.length" class="grid">
      <ItemSlot
        v-for="item in filtered"
        :key="item.id"
        :item="item"
        icon-size="md"
        placement="below"
        teleport-detail
        context-menu
        @contextmenu="openMenu"
        @dblclick="onItemDoubleClick"
      />
    </div>
    <p v-else class="muted">该分类暂无物品</p>

    <ItemContextMenu
      :show="menuOpen"
      :x="menuPos.x"
      :y="menuPos.y"
      :item="menuItem"
      :actions="menuActions"
      @select="runAction"
      @close="closeMenu"
    />
  </div>
</template>

<style scoped>
.bar {
  color: #aaa;
  margin: 0 0 0.75rem;
  font-size: 0.85rem;
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-bottom: 0.75rem;
}
.tabs button {
  padding: 0.3rem 0.65rem;
  border: 1px solid #2a3f5f;
  border-radius: 6px;
  background: transparent;
  color: #aaa;
  font-size: 0.82rem;
}
.tabs button.active {
  background: #2a3f5f;
  color: #7fdbca;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  gap: 0.65rem;
}
.muted {
  color: #666;
}
</style>
