<script setup>
import { ref, computed, onMounted } from 'vue'
import { useUserStore } from '../stores/user.js'
import { useInventoryContextMenu } from '../composables/useInventoryContextMenu.js'
import ItemSlot from '../components/ItemSlot.vue'
import ItemContextMenu from '../components/ItemContextMenu.vue'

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

onMounted(() => user.refresh())
</script>

<template>
  <div class="page">
    <h2>仓库</h2>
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
  margin-bottom: 1rem;
}
.ok {
  color: #7fdbca;
  font-size: 0.88rem;
}
.fail {
  color: #f88;
  font-size: 0.88rem;
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}
.tabs button {
  padding: 0.35rem 0.75rem;
  border: 1px solid #2a3f5f;
  border-radius: 6px;
  background: transparent;
  color: #aaa;
}
.tabs button.active {
  background: #2a3f5f;
  color: #7fdbca;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  gap: 0.65rem;
  flex: 1;
  align-content: start;
  width: 100%;
}
.grid :deep(.item-slot) {
  margin: 0 auto;
}
.muted {
  color: #666;
}
</style>
