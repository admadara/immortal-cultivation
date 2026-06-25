<script setup>
import ItemPickerModal from '../ItemPickerModal.vue'
import CombatUnitTooltip from '../CombatUnitTooltip.vue'
import { ref, computed } from 'vue'

const props = defineProps({
  tasks: { type: Array, default: () => [] },
  herbs: { type: Array, default: () => [] },
  dailyMeta: { type: Object, default: null },
})

const emit = defineEmits(['accept', 'submit', 'combat'])

const submitItemId = ref(null)
const showHerbPicker = ref(false)
const activeSubmitTaskId = ref(null)

const hoverEnemy = ref(null)
const hoverAnchor = ref(null)

const submitHerbLabel = computed(() => {
  if (!submitItemId.value) return '点击选择药材'
  const h = props.herbs.find((x) => x.id === submitItemId.value)
  return h ? `${h.name} #${h.id}` : '点击选择药材'
})

const refreshHint = computed(() => {
  const h = props.dailyMeta?.refreshHour ?? 12
  return `每日 ${h}:00 刷新（北京时间），每次 ${props.dailyMeta?.count ?? 10} 条随机任务`
})

function openHerbPicker(taskId) {
  activeSubmitTaskId.value = taskId
  showHerbPicker.value = true
}

function onPickHerb(item) {
  submitItemId.value = item.id
}

function submitActive() {
  if (!activeSubmitTaskId.value || !submitItemId.value) return
  emit('submit', activeSubmitTaskId.value, submitItemId.value)
  submitItemId.value = null
  activeSubmitTaskId.value = null
}

function rewardLine(t) {
  const r = t.rewards ?? {}
  const parts = []
  if (r.exp) parts.push(`经验 +${r.exp}`)
  if (r.contrib) parts.push(`贡献 +${r.contrib}`)
  if (r.spiritStone) parts.push(`灵石 +${r.spiritStone}`)
  return parts.length ? parts.join(' · ') : ''
}

function showEnemyTip(e, enemy) {
  hoverEnemy.value = enemy
  hoverAnchor.value = e.currentTarget
}

function hideEnemyTip() {
  hoverEnemy.value = null
  hoverAnchor.value = null
}

const statusLabel = {
  available: '可接取',
  active: '进行中',
  completed: '已完成',
}
</script>

<template>
  <div class="sect-panel">
    <p class="daily-hint">{{ refreshHint }}</p>
    <article v-for="t in tasks" :key="t.id" class="task">
      <header>
        <h4>{{ t.name }}</h4>
        <span class="status" :class="t.status">{{ statusLabel[t.status] ?? t.status }}</span>
      </header>
      <p class="desc">{{ t.desc }}</p>
      <p v-if="rewardLine(t)" class="rewards">{{ rewardLine(t) }}</p>

      <div
        v-if="t.type === 'combat' && t.combatPreview?.enemies?.length"
        class="enemy-preview"
      >
        <p class="enemy-preview-title">
          敌方预览 · {{ t.combatPreview.encounterName }}
          <span v-if="t.combatPreview.trait" class="trait">（{{ t.combatPreview.trait }}）</span>
        </p>
        <ul class="enemy-list">
          <li
            v-for="(e, idx) in t.combatPreview.enemies"
            :key="e.unitId ?? idx"
            class="enemy-chip"
            @mouseenter="showEnemyTip($event, e)"
            @mouseleave="hideEnemyTip"
            @focus="showEnemyTip($event, e)"
            @blur="hideEnemyTip"
          >
            <span class="enemy-name">{{ e.name }}</span>
            <span class="enemy-meta">{{ e.realmLabel }} · Lv.{{ e.level }}</span>
          </li>
        </ul>
        <p class="enemy-hint">悬停查看属性详情（等级已按修士境界压制）</p>
      </div>

      <div v-if="t.status !== 'completed'" class="task-actions">
        <button v-if="t.status === 'available'" type="button" class="btn" @click="emit('accept', t.id)">
          接取任务
        </button>
        <template v-if="t.status === 'active' && t.type === 'submit_item'">
          <button type="button" class="pick-btn" @click="openHerbPicker(t.id)">{{ submitHerbLabel }}</button>
          <button type="button" class="btn" :disabled="!submitItemId" @click="submitActive">上交</button>
        </template>
        <button
          v-if="t.status === 'active' && t.type === 'combat'"
          type="button"
          class="btn combat"
          @click="emit('combat', t.id)"
        >
          进入战斗
        </button>
      </div>
    </article>
    <p v-if="!tasks.length" class="muted">暂无宗门任务，请等待下次刷新</p>

    <CombatUnitTooltip
      :show="!!hoverEnemy"
      :anchor-el="hoverAnchor"
      :unit="hoverEnemy"
      :hp="hoverEnemy?.maxHp ?? 0"
      :mp="hoverEnemy?.maxMp ?? 0"
    />

    <ItemPickerModal
      :show="showHerbPicker"
      title="选择上交药材"
      :items="herbs"
      :selected-id="submitItemId"
      empty-text="仓库暂无药材"
      @select="onPickHerb"
      @close="showHerbPicker = false"
    />
  </div>
</template>

<style scoped>
.daily-hint {
  margin: 0 0 0.75rem;
  padding: 0.5rem 0.65rem;
  font-size: 0.8rem;
  color: #7fdbca;
  background: rgba(127, 219, 202, 0.08);
  border-radius: 6px;
  border: 1px solid rgba(127, 219, 202, 0.2);
}
.task {
  padding: 0.75rem 0;
  border-bottom: 1px solid #2a3f5f;
}
.task:last-child {
  border-bottom: none;
}
.task header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}
.task h4 {
  margin: 0;
  color: #f0e6c8;
  font-size: 0.95rem;
}
.status {
  font-size: 0.75rem;
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  background: rgba(61, 90, 128, 0.4);
  color: #aaa;
}
.status.active {
  color: #7fdbca;
  background: rgba(127, 219, 202, 0.12);
}
.status.completed {
  color: #888;
}
.desc {
  margin: 0.35rem 0 0.25rem;
  font-size: 0.82rem;
  color: #888;
}
.rewards {
  margin: 0 0 0.5rem;
  font-size: 0.78rem;
  color: #c9a227;
}
.enemy-preview {
  margin: 0.5rem 0 0.65rem;
  padding: 0.5rem 0.6rem;
  border-radius: 6px;
  background: rgba(107, 68, 35, 0.15);
  border: 1px solid rgba(201, 162, 39, 0.25);
}
.enemy-preview-title {
  margin: 0 0 0.4rem;
  font-size: 0.78rem;
  color: #e8c547;
}
.trait {
  color: #aaa;
  font-weight: normal;
}
.enemy-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.enemy-chip {
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  border: 1px solid #3d5a80;
  background: rgba(15, 26, 46, 0.85);
  cursor: help;
}
.enemy-name {
  display: block;
  font-size: 0.78rem;
  color: #f0e6c8;
}
.enemy-meta {
  font-size: 0.68rem;
  color: #7fdbca;
}
.enemy-hint {
  margin: 0.35rem 0 0;
  font-size: 0.68rem;
  color: #666;
}
.task-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.btn,
.pick-btn {
  padding: 0.4rem 0.75rem;
  border: none;
  border-radius: 6px;
  font-size: 0.82rem;
  cursor: pointer;
}
.btn {
  background: #3d5a80;
  color: #fff;
}
.btn.combat {
  background: #6b4423;
}
.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.pick-btn {
  border: 1px solid #2a3f5f;
  background: linear-gradient(180deg, #1a2a44, #0f1a2e);
  color: #eee;
}
.muted {
  color: #666;
}
</style>
