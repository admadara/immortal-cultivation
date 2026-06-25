<script setup>
defineProps({
  sects: { type: Array, default: () => [] },
})

const emit = defineEmits(['join'])

function joinCostLabel(cost) {
  const n = cost?.spiritStone ?? 0
  return n > 0 ? `入门 ${n} 灵石` : '免费入门'
}
</script>

<template>
  <div class="sect-panel">
    <p class="intro">
      择一派拜师，终身不可改派。入门后可接任务、捐献换贡献，在传功殿学习本门术法。
    </p>
    <div class="sect-grid">
      <article
        v-for="s in sects"
        :key="s.id"
        class="sect-card"
        :class="`school-${s.school}`"
      >
        <h3>{{ s.name }}</h3>
        <p class="trait">{{ s.trait }}</p>
        <p class="desc">{{ s.desc }}</p>
        <p class="cost">{{ joinCostLabel(s.joinCost) }}</p>
        <button type="button" class="primary" @click="emit('join', s.id)">
          拜入{{ s.name }}
        </button>
      </article>
    </div>
  </div>
</template>

<style scoped>
.intro {
  color: #bbb;
  line-height: 1.5;
  margin: 0 0 1rem;
}
.sect-grid {
  display: grid;
  gap: 0.85rem;
}
.sect-card {
  padding: 0.85rem 1rem;
  border-radius: 10px;
  border: 1px solid rgba(201, 162, 39, 0.35);
  background: rgba(12, 16, 32, 0.55);
}
.sect-card.school-body {
  border-color: rgba(200, 80, 60, 0.45);
}
.sect-card.school-arcane {
  border-color: rgba(100, 160, 220, 0.45);
}
.sect-card.school-support {
  border-color: rgba(127, 219, 202, 0.45);
}
.sect-card h3 {
  margin: 0 0 0.35rem;
  color: #e8e0c8;
  font-size: 1.05rem;
}
.trait {
  margin: 0 0 0.4rem;
  font-size: 0.82rem;
  color: #c9a227;
}
.desc {
  margin: 0 0 0.5rem;
  font-size: 0.8rem;
  color: #aaa;
  line-height: 1.45;
}
.cost {
  margin: 0 0 0.65rem;
  font-size: 0.78rem;
  color: #888;
}
.primary {
  padding: 0.45rem 1rem;
  border: none;
  border-radius: 8px;
  background: #c9a227;
  color: #1a1a1a;
  font-weight: 600;
  cursor: pointer;
}
.primary:hover {
  filter: brightness(1.08);
}
</style>
