<script setup>
defineProps({
  tiers: { type: Array, default: () => [] },
})

const emit = defineEmits(['donate'])
</script>

<template>
  <div class="sect-panel">
    <p class="hint">捐献灵石换取宗门贡献，部分档位附带额外奖励入仓。</p>
    <div class="donate-grid">
      <button v-for="(tier, i) in tiers" :key="i" type="button" class="tier-btn" @click="emit('donate', i)">
        <span class="tier-main">{{ tier.spiritStone }} 灵石</span>
        <span class="tier-sub">→ 贡献 +{{ tier.contrib }}</span>
      </button>
    </div>
    <p v-if="!tiers.length" class="muted">暂无捐献档位</p>
  </div>
</template>

<style scoped>
.hint {
  font-size: 0.82rem;
  color: #888;
  margin: 0 0 0.75rem;
}
.donate-grid {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.tier-btn {
  text-align: left;
  padding: 0.65rem 0.85rem;
  border: 1px solid #2a3f5f;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.25);
  color: #eee;
  cursor: pointer;
  transition: border-color 0.15s;
}
.tier-btn:hover {
  border-color: #c9a227;
}
.tier-main {
  display: block;
  font-weight: 600;
  color: #e8c547;
}
.tier-sub {
  display: block;
  margin-top: 0.2rem;
  font-size: 0.82rem;
  color: #aaa;
}
.muted {
  color: #666;
}
</style>
