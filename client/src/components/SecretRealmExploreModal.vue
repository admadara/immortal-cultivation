<script setup>
import { ref, computed, watch } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import ItemIcon from './ItemIcon.vue'
import CombatModal from './CombatModal.vue'

const props = defineProps({
  show: Boolean,
  expedition: { type: Object, default: null },
})

const emit = defineEmits(['close', 'completed', 'expedition-update'])

const user = useUserStore()
const nodes = ref([])
const combatOpen = ref(false)
const combatSession = ref(null)
const combatSpells = ref([
  { spellId: 'spell_body_strike', name: '碎岩拳', mpCost: 0 },
  { spellId: 'spell_mana_bolt', name: '离火咒', mpCost: 12 },
])
const stepIndex = ref(0)
const err = ref('')
const okMsg = ref('')
const busy = ref(false)
const completing = ref(false)
const summary = ref(null)

const current = computed(() => nodes.value[stepIndex.value] ?? null)
const isLast = computed(() => stepIndex.value >= nodes.value.length - 1)
const atChoice = computed(() => current.value?.kind === 'choice')
const choiceResolved = ref(false)

watch(
  () => props.expedition?.pending?.choiceResolved,
  (v) => {
    choiceResolved.value = !!v
  },
  { immediate: true, deep: true }
)

watch(
  () => props.expedition,
  (exp) => {
    if (exp?.pending) choiceResolved.value = !!exp.pending.choiceResolved
  }
)

const choiceLocked = computed(() => atChoice.value && choiceResolved.value)

/** 恢复探险进度：仅使用服务端记录的节点下标，不跳过未走过的剧情 */
function resolveStepIndex(exp) {
  const list = exp?.nodes ?? []
  if (!list.length) return 0
  const idx = exp.pending?.currentNodeIndex
  if (typeof idx === 'number' && idx >= 0) {
    return Math.min(idx, list.length - 1)
  }
  return 0
}

function persistProgress(index) {
  if (!props.expedition?.id) return
  api.secretRealmProgress(props.expedition.id, index).catch(() => {})
}

/** 战斗节点已结算（胜或逃）但 UI 仍停在该节点时，与服务端进度对齐 */
function syncStepPastCombat(exp) {
  if (!exp?.pending?.combatWon && !exp?.pending?.combatFled) return
  const idx = resolveStepIndex(exp)
  const node = exp.nodes?.[idx]
  if (node?.kind === 'combat' && idx + 1 < (exp.nodes?.length ?? 0)) {
    stepIndex.value = idx + 1
    persistProgress(stepIndex.value)
  } else if (idx !== stepIndex.value) {
    stepIndex.value = idx
  }
}

watch(
  () => props.expedition?.id,
  (id, prevId) => {
    const exp = props.expedition
    if (!exp) return
    nodes.value = [...(exp.nodes ?? [])]
    if (id !== prevId) {
      stepIndex.value = resolveStepIndex(exp)
      syncStepPastCombat(exp)
      err.value = ''
      summary.value = null
      completing.value = false
    } else if (stepIndex.value >= nodes.value.length) {
      stepIndex.value = Math.max(0, nodes.value.length - 1)
    }
  },
  { immediate: true }
)

watch(
  () => props.expedition?.nodes?.length,
  () => {
    const exp = props.expedition
    if (!exp) return
    nodes.value = [...(exp.nodes ?? [])]
    const idx = resolveStepIndex(exp)
    if (stepIndex.value >= nodes.value.length || stepIndex.value < idx) {
      stepIndex.value = idx
    }
  }
)

function nodeIcon(kind) {
  const map = {
    narration: '·',
    choice: '?',
    reward: '宝',
    encounter: '!',
    roll: '骰',
    summary: '终',
    combat: '战',
  }
  return map[kind] ?? '·'
}

const atCombat = computed(() => current.value?.kind === 'combat')

async function startRealmCombat() {
  if (!props.expedition || !current.value?.encounterId) return
  err.value = ''
  busy.value = true
  try {
    const r = await api.combatStart({
      encounterId: current.value.encounterId,
      enemyCount: current.value.enemyCount ?? 1,
      source: 'secret_realm',
      sourceRef: { expeditionId: props.expedition.id, nodeId: current.value.id },
    })
    combatSession.value = r.session
    combatOpen.value = true
  } catch (e) {
    const map = {
      COMBAT_ALREADY_WON: '本场妖兽已击退，请点「继续」推进探索',
      COMBAT_ALREADY_FLED: '已遁逃脱身，请点「继续」推进探索',
      COMBAT_ALREADY_RESOLVED: '战斗已结算，请点「继续」或刷新界面',
      COMBAT_ALREADY_ACTIVE: '仍有进行中的战斗，请先结束或关闭战斗窗口',
    }
    if (
      (e.message === 'COMBAT_ALREADY_WON' && props.expedition?.pending?.combatWon) ||
      (e.message === 'COMBAT_ALREADY_FLED' && props.expedition?.pending?.combatFled)
    ) {
      syncStepPastCombat(props.expedition)
      err.value = map[e.message] || e.message
    } else {
      err.value = map[e.message] || e.message
    }
  } finally {
    busy.value = false
  }
}

async function onCombatEnded(r) {
  if (r.user) user.user = r.user
  const won = r.session?.result?.outcome === 'win'
  const fled = r.session?.result?.outcome === 'flee'
  try {
    const data = await api.secretRealmCombatDone(props.expedition.id, r.session?.id)
    const exp = data.expedition
    emit('expedition-update', exp)
    if (exp.state === 'failed') {
      summary.value = exp.summary
      emit('completed', {
        summary: exp.summary,
        failed: true,
        user: data.user ?? r.user,
      })
      return
    }
    stepIndex.value = resolveStepIndex(exp)
    syncStepPastCombat(exp)
    if (won) {
      persistProgress(stepIndex.value)
      okMsg.value = exp.pending?.combatExpGained
        ? `击退妖兽，修为 +${exp.pending.combatExpGained}`
        : '击退妖兽，可继续探索'
    } else if (fled) {
      okMsg.value = '遁逃成功，略过此次妖兽遭遇'
      const curNode = nodes.value[stepIndex.value]
      if (curNode?.kind === 'combat' && stepIndex.value < nodes.value.length - 1) {
        stepIndex.value += 1
        persistProgress(stepIndex.value)
      }
    }
  } catch (e) {
    const map = {
      COMBAT_SESSION_MISMATCH: '战斗状态不同步，请关闭战斗后重试或刷新页面',
      COMBAT_ALREADY_WON: '战斗已胜利，请继续探索',
      COMBAT_ALREADY_FLED: '已遁逃，请继续探索',
    }
    err.value = map[e.message] || e.message
    if (props.expedition?.pending?.combatWon || props.expedition?.pending?.combatFled) {
      syncStepPastCombat(props.expedition)
    }
  }
  combatOpen.value = false
  await user.refresh()
}

function tierClass(tier) {
  return tier ? `tier-${tier}` : ''
}

function nodeStatus(i) {
  if (i < stepIndex.value) return 'done'
  if (i === stepIndex.value) return 'current'
  return 'pending'
}

async function onChoice(choiceId) {
  if (!props.expedition || busy.value) return
  err.value = ''
  busy.value = true
  try {
    const r = await api.secretRealmChoice(props.expedition.id, current.value.id, choiceId)
    nodes.value = r.expedition.nodes
    stepIndex.value = resolveStepIndex(r.expedition)
    choiceResolved.value = true
    emit('expedition-update', r.expedition)
  } catch (e) {
    const map = {
      CHOICE_ALREADY_MADE: '已做出抉择',
      INVALID_CHOICE: '无效选项',
    }
    err.value = map[e.message] || e.message
  } finally {
    busy.value = false
  }
}

function advance() {
  if (atCombat.value) return
  if (atChoice.value && !choiceLocked.value) return
  if (!isLast.value) {
    stepIndex.value += 1
    persistProgress(stepIndex.value)
  }
}

async function finish() {
  if (!props.expedition || completing.value) return
  err.value = ''
  completing.value = true
  try {
    const r = await api.secretRealmComplete(props.expedition.id)
    summary.value = r.summary
    emit('completed', r)
  } catch (e) {
    const map = {
      CHOICE_REQUIRED: '请先处理途中奇遇抉择',
      COMBAT_REQUIRED: '请先战胜拦路的妖兽',
    }
    err.value = map[e.message] || e.message
  } finally {
    completing.value = false
  }
}

function close() {
  if (completing.value) return
  emit('close')
}
</script>

<template>
  <Transition name="fade">
    <div v-if="show && expedition" class="backdrop" @click.self="close">
      <div class="panel" role="dialog" aria-label="秘境探索">
        <header>
          <div>
            <h3>{{ expedition.realmName }}</h3>
            <p class="sub">秘境探索 · 节点 {{ stepIndex + 1 }} / {{ nodes.length }}</p>
          </div>
          <button type="button" class="x" aria-label="关闭" @click="close">×</button>
        </header>

        <div class="body">
          <aside class="timeline xiuxian-scroll">
            <p class="tl-title">探索历程</p>
            <ol>
              <template v-for="(n, i) in nodes" :key="n.id">
                <li v-if="i <= stepIndex" :class="nodeStatus(i)">
                  <span class="dot">{{ nodeIcon(n.kind) }}</span>
                  <span class="tl-label">{{ n.title || n.kind }}</span>
                </li>
              </template>
            </ol>
          </aside>

          <section class="stage xiuxian-scroll">
            <template v-if="summary">
              <div class="summary-box" :class="{ failed: summary.failed }">
                <h4>{{ summary.failed ? '探索失败' : '探索结案' }}</h4>
                <p v-if="summary.failed" class="fail-msg">
                  途中遇敌不敌，被迫撤出秘境；已消耗的体力不予返还，本次无收获。
                </p>
                <p>消耗体力 {{ summary.staminaSpent }}</p>
                <p v-if="summary.expeditionExpGained" class="highlight">
                  探索修为 +{{ summary.expeditionExpGained }}（保底 体力×10）
                </p>
                <p v-if="summary.combatExpGained" class="highlight">战斗修为 +{{ summary.combatExpGained }}</p>
                <p v-if="!summary.failed" class="highlight">灵石 +{{ summary.spiritStone }}</p>
                <ul v-if="summary.loot?.length" class="loot-list">
                  <li v-for="item in summary.loot" :key="item.id">
                    <ItemIcon :item="item" :rarity="item.rarity" size="sm" />
                    {{ item.name }}
                  </li>
                </ul>
                <p v-if="summary.choiceEncounter" class="enc">
                  抉择：{{ summary.choiceEncounter.type === 'exp' ? `修为 +${summary.choiceEncounter.gained}` : summary.choiceEncounter.debuff || '平安' }}
                </p>
                <p class="enc">
                  途中奇遇：{{
                    summary.encounter?.type === 'exp'
                      ? `修为 +${summary.encounter.gained}`
                      : summary.encounter?.type === 'injury'
                        ? summary.encounter.debuff
                        : summary.encounter?.type === 'rare_drop'
                          ? summary.encounter.item?.name
                          : '平安无事'
                  }}
                </p>
              </div>
              <button type="button" class="primary" @click="close">收起</button>
            </template>

            <template v-else-if="current">
              <p class="node-kind">{{ current.title }}</p>

              <div
                v-if="current.kind === 'roll' && current.roll"
                class="roll-box"
                :class="tierClass(current.roll.tier)"
              >
                <p class="roll-label">{{ current.roll.label }} · 掷骰</p>
                <p class="roll-value">
                  <span class="die">{{ current.roll.value }}</span>
                  <span class="sep">/</span>
                  <span class="max">{{ current.roll.max }}</span>
                </p>
                <span class="roll-tier">{{ current.roll.tierLabel }}</span>
              </div>

              <p class="node-text">{{ current.text }}</p>

              <div v-if="current.kind === 'reward' && current.reward?.type === 'item'" class="reward-row">
                <ItemIcon :item="current.reward.item" :rarity="current.reward.item.rarity" size="md" />
              </div>

              <div
                v-if="atChoice && !choiceLocked"
                class="choices"
              >
                <button
                  v-for="c in current.choices"
                  :key="c.id"
                  type="button"
                  class="choice-btn"
                  :disabled="busy"
                  @click="onChoice(c.id)"
                >
                  {{ c.label }}
                </button>
              </div>

              <p v-if="okMsg" class="ok">{{ okMsg }}</p>
              <p v-if="err" class="err">{{ err }}</p>

              <footer class="actions">
                <template v-if="current.kind === 'summary'">
                  <button type="button" class="primary" :disabled="completing" @click="finish">
                    {{ completing ? '结算中…' : '完成探索' }}
                  </button>
                </template>
                <template v-else-if="atCombat">
                  <template v-if="expedition.pending?.combatWon || expedition.pending?.combatFled">
                    <button type="button" class="primary" @click="advance">继续探索</button>
                    <p v-if="expedition.pending?.combatFled" class="hint">
                      已遁逃脱身，略过遭遇；无战斗修为
                    </p>
                    <p v-else class="hint">妖兽已击退，可继续后续节点</p>
                  </template>
                  <template v-else>
                    <button type="button" class="primary" :disabled="busy" @click="startRealmCombat">
                      {{ busy ? '准备中…' : '迎战妖兽' }}
                    </button>
                    <p class="hint">胜利获得大量修为；可尝试逃跑略过遭遇；战败将结束本次秘境</p>
                  </template>
                </template>
                <template v-else-if="atChoice && !choiceLocked">
                  <p class="hint">请选择你的行动</p>
                </template>
                <template v-else-if="current.kind === 'roll'">
                  <button type="button" class="primary" @click="advance">收下结果，继续</button>
                </template>
                <template v-else>
                  <button type="button" class="primary" @click="advance">继续</button>
                </template>
              </footer>
            </template>
          </section>
        </div>

        <p v-if="expedition.resumed" class="resumed">继续未完成的探索</p>
      </div>

      <CombatModal
        :show="combatOpen"
        :session="combatSession"
        :user-spells="combatSpells"
        @close="combatOpen = false"
        @ended="onCombatEnded"
      />
    </div>
  </Transition>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 950;
  background: rgba(0, 0, 0, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.panel {
  width: 100%;
  max-width: 720px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: #12182a;
  border: 1px solid #2a3f5f;
  border-radius: 14px;
  overflow: hidden;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid #2a3f5f;
  background: #16213e;
}
header h3 {
  margin: 0;
  color: #c9a227;
  font-size: 1.1rem;
}
.sub {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
  color: #888;
}
.x {
  background: none;
  border: none;
  color: #888;
  font-size: 1.5rem;
  cursor: pointer;
}
.body {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.timeline {
  width: 140px;
  flex-shrink: 0;
  padding: 1rem 0.75rem;
  border-right: 1px solid #2a3f5f;
  overflow-y: auto;
  background: rgba(0, 0, 0, 0.2);
}
.tl-title {
  font-size: 0.75rem;
  color: #888;
  margin: 0 0 0.75rem;
}
.timeline ol {
  list-style: none;
  padding: 0;
  margin: 0;
}
.timeline li {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0;
  font-size: 0.72rem;
  color: #666;
}
.timeline li.done {
  color: #7fdbca;
}
.timeline li.current {
  color: #c9a227;
  font-weight: 600;
}
.timeline li.pending {
  opacity: 0.45;
}
.dot {
  width: 1.25rem;
  text-align: center;
  flex-shrink: 0;
}
.tl-label {
  line-height: 1.2;
}
.stage {
  flex: 1;
  padding: 1.25rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}
.node-kind {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  color: #c9a227;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.roll-box {
  text-align: center;
  padding: 1rem;
  margin-bottom: 1rem;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.35);
  border: 2px solid #3d5a80;
}
.roll-box.tier-great {
  border-color: #c9a227;
  box-shadow: 0 0 16px rgba(201, 162, 39, 0.25);
}
.roll-box.tier-good {
  border-color: #7fdbca;
}
.roll-box.tier-poor {
  border-color: #a55;
}
.roll-label {
  margin: 0 0 0.35rem;
  font-size: 0.8rem;
  color: #888;
}
.roll-value {
  margin: 0;
  font-size: 2rem;
  font-weight: 700;
  color: #eee;
}
.roll-value .die {
  color: #c9a227;
}
.roll-value .sep {
  margin: 0 0.2rem;
  color: #666;
  font-size: 1.2rem;
}
.roll-value .max {
  font-size: 1.2rem;
  color: #888;
}
.roll-tier {
  display: inline-block;
  margin-top: 0.35rem;
  padding: 0.15rem 0.55rem;
  border-radius: 4px;
  font-size: 0.85rem;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.08);
  color: #c9a227;
}
.node-text {
  margin: 0 0 1rem;
  font-size: 1.05rem;
  line-height: 1.65;
  color: #e8e8e8;
}
.reward-row {
  margin-bottom: 1rem;
}
.choices {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1rem;
}
.choice-btn {
  text-align: left;
  padding: 0.65rem 0.85rem;
  border: 1px solid #3d5a80;
  border-radius: 8px;
  background: rgba(61, 90, 128, 0.35);
  color: #eee;
  cursor: pointer;
  font-size: 0.95rem;
  line-height: 1.4;
}
.choice-btn:hover:not(:disabled) {
  border-color: #c9a227;
  background: rgba(201, 162, 39, 0.12);
}
.choice-btn:disabled {
  opacity: 0.6;
}
.actions {
  margin-top: auto;
  padding-top: 1rem;
}
.hint {
  color: #888;
  font-size: 0.85rem;
  margin: 0;
}
.primary {
  width: 100%;
  padding: 0.55rem;
  border: none;
  border-radius: 8px;
  background: #c9a227;
  color: #1a1a1a;
  font-weight: 600;
  cursor: pointer;
}
.primary:disabled {
  opacity: 0.6;
}
.summary-box {
  margin-bottom: 1rem;
}
.summary-box h4 {
  margin: 0 0 0.75rem;
  color: #7fdbca;
}
.summary-box.failed h4 {
  color: #e8a080;
}
.fail-msg {
  color: #c9a080;
  margin: 0 0 0.75rem;
  line-height: 1.5;
}
.highlight {
  color: #c9a227;
  font-weight: 600;
}
.loot-list {
  list-style: none;
  padding: 0;
  margin: 0.5rem 0;
}
.loot-list li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0.35rem 0;
}
.enc {
  font-size: 0.9rem;
  color: #aaa;
  margin: 0.35rem 0;
}
.ok {
  color: #7fdbca;
  font-size: 0.9rem;
  margin: 0.35rem 0;
}
.err {
  color: #f66;
  font-size: 0.85rem;
}
.resumed {
  padding: 0.35rem 1.25rem;
  margin: 0;
  font-size: 0.8rem;
  color: #7fdbca;
  background: rgba(127, 219, 202, 0.08);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
@media (max-width: 560px) {
  .timeline {
    display: none;
  }
}
</style>
