<script setup>
const items = [
  { key: 'player', label: '你', class: 'lg-player' },
  { key: 'combat', label: '妖兽', class: 'lg-combat' },
  { key: 'boss', label: '首领', class: 'lg-boss' },
  { key: 'chest', label: '宝箱', class: 'lg-chest' },
  { key: 'heal', label: '灵泉', class: 'lg-heal' },
  { key: 'npc', label: '对话', class: 'lg-npc' },
  { key: 'stele', label: '石碑', class: 'lg-stele' },
  { key: 'door', label: '石门', class: 'lg-door' },
  { key: 'switch', label: '机关', class: 'lg-switch' },
  { key: 'puzzle', label: '谜题', class: 'lg-puzzle' },
  { key: 'stairs', label: '楼梯', class: 'lg-stairs' },
]
</script>

<template>
  <ul class="legend" aria-label="格子图例">
    <li v-for="it in items" :key="it.key" class="legend-item">
      <span class="swatch" :class="it.class" aria-hidden="true" />
      <span>{{ it.label }}</span>
    </li>
  </ul>
</template>

<style scoped>
.legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.35rem 0.65rem;
  margin: 0;
  padding: 0;
  list-style: none;
  max-width: 520px;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.68rem;
  color: #999;
}
.swatch {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  border: 1px solid rgba(120, 130, 150, 0.5);
}
.lg-player {
  border-color: #7fdbca;
  box-shadow: 0 0 4px rgba(127, 219, 202, 0.5);
}
.lg-combat {
  background: rgba(120, 40, 40, 0.7);
}
.lg-boss {
  background: rgba(100, 30, 80, 0.75);
}
.lg-chest {
  background: rgba(180, 140, 40, 0.5);
}
.lg-heal {
  background: rgba(40, 140, 100, 0.55);
}
.lg-npc {
  background: rgba(100, 120, 180, 0.55);
}
.lg-stele {
  background: rgba(90, 110, 80, 0.55);
}
.lg-door {
  background: rgba(100, 70, 40, 0.55);
}
.lg-switch {
  background: rgba(60, 120, 160, 0.55);
}
.lg-puzzle {
  background: rgba(120, 80, 160, 0.55);
}
.lg-stairs {
  background: rgba(180, 160, 60, 0.5);
}
</style>
