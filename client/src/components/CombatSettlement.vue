<script setup>
import { computed } from 'vue'

const props = defineProps({
  outcome: { type: String, default: 'win' },
  rewards: { type: Object, default: null },
  trainingMode: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'capture'])

const titleText = computed(() => {
  if (props.outcome === 'win') return '战斗胜利'
  if (props.outcome === 'flee') return '成功逃脱'
  return '战斗失败'
})
</script>

<template>
  <div class="settlement">
    <h4 class="title">{{ titleText }}</h4>
    <p v-if="trainingMode" class="muted training-hint">
      洞府试炼为模拟训练：不消耗真实气血灵力，无掉落与捕捉。
    </p>
    <template v-else-if="outcome === 'win' && rewards">
      <p v-if="rewards.spiritStones" class="line gold">灵石 +{{ rewards.spiritStones }}</p>
      <ul v-if="rewards.drops?.length" class="drops">
        <li v-for="(d, i) in rewards.drops" :key="i">
          <template v-if="d.kind === 'spirit_stones'">灵石 +{{ d.amount }}</template>
          <template v-else-if="d.kind === 'egg'">妖兽蛋：{{ d.item?.name ?? d.templateId }}</template>
          <template v-else-if="d.kind === 'item'">获得 {{ d.item?.name ?? d.templateId }}</template>
        </li>
      </ul>
      <p v-if="!rewards.drops?.length && !rewards.spiritStones" class="muted">本次无额外掉落</p>
    </template>
    <p v-else-if="outcome === 'flee'" class="muted">未战胜对手，但已脱离战局，可休整后再战</p>
    <p v-else-if="outcome !== 'win' && !trainingMode" class="muted">
      战败后气血已恢复至 15%，可服止血散、回春丹等继续历练
    </p>
    <div class="actions">
      <button
        v-if="outcome === 'win' && !trainingMode"
        type="button"
        class="secondary"
        @click="emit('capture')"
      >
        尝试捕捉
      </button>
      <button type="button" class="primary" @click="emit('close')">确定</button>
    </div>
  </div>
</template>

<style scoped>
.settlement {
  padding: 1rem;
  background: rgba(12, 18, 36, 0.95);
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 10px;
  margin: 0.75rem 1rem;
}
.title {
  margin: 0 0 0.65rem;
  color: #c9a227;
  text-align: center;
}
.line.gold {
  color: #e8c84a;
  text-align: center;
}
.drops {
  margin: 0.5rem 0;
  padding-left: 1.2rem;
  color: #ccc;
  font-size: 0.88rem;
}
.muted {
  color: #888;
  font-size: 0.85rem;
  text-align: center;
}
.training-hint {
  color: #7fdbca;
  margin-bottom: 0.5rem;
}
.actions {
  display: flex;
  gap: 0.5rem;
  justify-content: center;
  margin-top: 0.85rem;
}
.primary,
.secondary {
  padding: 0.45rem 1rem;
  border-radius: 6px;
  border: none;
  cursor: pointer;
}
.primary {
  background: #c9a227;
  color: #1a1a1a;
  font-weight: 600;
}
.secondary {
  background: #3d5a80;
  color: #fff;
}
</style>
