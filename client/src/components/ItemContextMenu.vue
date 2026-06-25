<script setup>
defineProps({
  show: Boolean,
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 },
  item: { type: Object, default: null },
  actions: { type: Array, default: () => [] },
})

const emit = defineEmits(['select', 'close'])
</script>

<template>
  <Teleport to="body">
    <div
      v-if="show && item"
      class="ctx-backdrop"
      @click="emit('close')"
      @contextmenu.prevent="emit('close')"
    >
      <ul
        class="ctx-menu"
        :style="{ top: `${y}px`, left: `${x}px` }"
        role="menu"
        @click.stop
      >
        <li class="ctx-head">{{ item.name }}</li>
        <li
          v-for="a in actions"
          :key="a.id"
          role="menuitem"
          :class="{ danger: a.danger }"
          @click="emit('select', a.id)"
        >
          {{ a.label }}
        </li>
      </ul>
    </div>
  </Teleport>
</template>

<style scoped>
.ctx-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
}
.ctx-menu {
  position: fixed;
  margin: 0;
  padding: 0.35rem 0;
  list-style: none;
  min-width: 140px;
  background: rgba(18, 24, 42, 0.97);
  border: 1px solid rgba(201, 162, 39, 0.55);
  border-radius: 8px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.55);
}
.ctx-head {
  padding: 0.4rem 0.85rem;
  font-size: 0.78rem;
  color: #c9a227;
  border-bottom: 1px solid rgba(42, 63, 95, 0.8);
  pointer-events: none;
}
.ctx-menu li[role='menuitem'] {
  padding: 0.45rem 0.85rem;
  font-size: 0.88rem;
  color: #e8e8e8;
}
.ctx-menu li[role='menuitem']:hover {
  background: rgba(42, 63, 95, 0.75);
  color: #7fdbca;
}
.ctx-menu li.danger {
  color: #f0a0a0;
}
.ctx-menu li.danger:hover {
  color: #ff8888;
  background: rgba(80, 30, 30, 0.5);
}
</style>
