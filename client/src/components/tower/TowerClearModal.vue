<script setup>
defineProps({
  show: { type: Boolean, default: false },
  rewards: { type: Object, default: null },
})

const emit = defineEmits(['close'])
</script>

<template>
  <Teleport to="#viewport-stage">
    <div v-if="show" class="clear-overlay" @click.self="emit('close')">
      <div class="clear-panel" role="dialog">
        <h2>锁妖塔已破</h2>
        <p class="tagline">九层妖气散尽，封印重归安宁。</p>
        <ul v-if="rewards" class="rewards">
          <li v-if="rewards.spiritStone">灵石 +{{ rewards.spiritStone }}</li>
          <li v-if="rewards.exp">修为经验 +{{ rewards.exp }}</li>
          <li v-if="rewards.levelUps?.length">境界提升！</li>
        </ul>
        <button type="button" class="btn primary" @click="emit('close')">离开锁妖塔</button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.clear-overlay {
  position: fixed;
  inset: 0;
  z-index: 1300;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(4, 8, 20, 0.72);
}
.clear-panel {
  text-align: center;
  padding: 2rem 2.5rem;
  max-width: 400px;
  border-radius: 14px;
  background: linear-gradient(160deg, rgba(40, 28, 16, 0.98), rgba(20, 16, 12, 0.98));
  border: 2px solid #c9a227;
  box-shadow: 0 0 48px rgba(201, 162, 39, 0.25);
}
.clear-panel h2 {
  margin: 0 0 0.5rem;
  color: #f0e6c8;
  letter-spacing: 0.2em;
}
.tagline {
  margin: 0 0 1rem;
  color: #aaa;
  font-size: 0.88rem;
}
.rewards {
  list-style: none;
  margin: 0 0 1.25rem;
  padding: 0;
  color: #7fdbca;
  font-size: 0.9rem;
}
.rewards li + li {
  margin-top: 0.35rem;
}
.btn.primary {
  padding: 0.55rem 1.5rem;
  border: 1px solid #c9a227;
  border-radius: 8px;
  background: linear-gradient(180deg, #6b4423, #4a2f18);
  color: #f0e6c8;
  cursor: pointer;
}
</style>
