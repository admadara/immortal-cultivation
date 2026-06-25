<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import { useCombatPlayback } from '../composables/useCombatPlayback.js'
import {
  buildFormationGrid,
  buildPartyDisplayRows,
  formationColToPercent,
  ENEMY_FORMATION_ROWS,
  PARTY_FORMATION_ROWS,
  FORMATION_COLS,
} from '../utils/combatFormation.js'
import { COMBAT_ARENA_BG } from '../utils/gameAssets.js'
import CombatSettlement from './CombatSettlement.vue'
import PortraitAvatar from './PortraitAvatar.vue'
import CombatUnitTooltip from './CombatUnitTooltip.vue'
import SpellIconChip from './SpellIconChip.vue'
import ItemSlot from './ItemSlot.vue'
import { useGameBgm } from '../composables/useGameBgm.js'
import { listCombatPills } from '../utils/combatItems.js'

const props = defineProps({
  show: Boolean,
  session: { type: Object, default: null },
  userSpells: { type: Array, default: () => [] },
  /** 继续战斗时可能附带待播放的回合 */
  entryPlayback: { type: Object, default: null },
})

const emit = defineEmits(['close', 'updated', 'ended'])

const user = useUserStore()
const bgm = useGameBgm()
const showSettlement = ref(false)
const introActive = ref(false)
let introTimer = null
const lastRewards = ref(null)
const err = ref('')
const busy = ref(false)
const localSession = ref(null)

let combatApiQueue = Promise.resolve()

function enqueueCombatApi(fn) {
  const task = combatApiQueue.then(() => fn())
  combatApiQueue = task.catch(() => {})
  return task
}

const combatWait = (ms) => new Promise((r) => setTimeout(r, ms))

function combatErrorMessage(code) {
  const map = {
    COMBAT_RESOLVING: '回合结算中，请稍候',
    NOT_PLANNING_PHASE: '当前不在指令阶段，正在同步…',
    COMBAT_RESOLVE_LOCKED: '回合正在处理，请稍候',
    COMBAT_ENDED: '战斗已结束',
    INVALID_UNIT: '无效单位',
    ALREADY_ORDERED: '本单位本回合已下达指令',
  }
  return map[code] || code
}

const displayHp = ref({})
const displayMp = ref({})

const shakeUnitId = ref(null)
const hoverUnit = ref(null)
const hoverAnchorEl = ref(null)
const feedMessages = ref([])
const infoListRef = ref(null)
let logLineCursor = 0

function scrollInfoToBottom() {
  nextTick(() => {
    const el = infoListRef.value
    if (el) el.scrollTop = el.scrollHeight
  })
}

function pushFeed(text, kind = 'system') {
  const t = String(text ?? '').trim()
  if (!t) return
  feedMessages.value.push({
    id: `f_${Date.now()}_${Math.random()}`,
    text: t,
    kind,
  })
  if (feedMessages.value.length > 80) {
    feedMessages.value = feedMessages.value.slice(-80)
  }
  scrollInfoToBottom()
}

function syncLogToFeed(log) {
  const blocks = log ?? []
  let idx = 0
  for (const block of blocks) {
    for (const line of block.lines ?? []) {
      if (idx >= logLineCursor) {
        pushFeed(line, 'battle')
      }
      idx++
    }
  }
  logLineCursor = idx
}

const infoPanelLines = computed(() => feedMessages.value)

const enemyGrid = computed(() =>
  buildFormationGrid(localSession.value?.enemies ?? [], ENEMY_FORMATION_ROWS, 'enemy')
)

const partyGrid = computed(() =>
  buildFormationGrid(localSession.value?.party ?? [], PARTY_FORMATION_ROWS, 'party')
)

/** 己方展示行（仅单位，flex 居中） */
const partyDisplayRows = computed(() =>
  buildPartyDisplayRows(partyGrid.value, localSession.value?.party ?? [])
)

const partyHasPet = computed(() =>
  (localSession.value?.party ?? []).some((u) => u.type === 'pet')
)

function slotPct(ri, ci, side, gridRows) {
  const x = ((ci + 0.5) / FORMATION_COLS) * 100
  if (side === 'enemy') {
    return { x, y: 14 + ri * 12 }
  }
  const rows = gridRows ?? partyDisplayRows.value.length
  const rowSpan = Math.max(1, rows)
  const y = 88 - ((ri + 0.5) / rowSpan) * 22
  return { x, y }
}

function partySlotPct(ri, unit, rowCount) {
  const rows = rowCount ?? partyDisplayRows.value.length
  const rowSpan = Math.max(1, rows)
  return {
    x: formationColToPercent(unit.formationCol),
    y: 88 - ((ri + 0.5) / rowSpan) * 22,
  }
}

const unitSlots = computed(() => {
  const map = {}
  enemyGrid.value.forEach((row, ri) => {
    row.forEach((cell, ci) => {
      if (cell) map[cell.unitId] = slotPct(ri, ci, 'enemy')
    })
  })
  partyDisplayRows.value.forEach((rowUnits, ri) => {
    rowUnits.forEach((cell) => {
      map[cell.unitId] = partySlotPct(ri, cell, partyDisplayRows.value.length)
    })
  })
  return map
})

const {
  playing,
  activeUnitId,
  floatTexts,
  projectiles,
  sceneFlash,
  hitBursts,
  castBursts,
  syncDisplayFromSession,
  playRound,
} = useCombatPlayback(localSession, displayHp, displayMp, shakeUnitId, {
  getUnitSlots: () => unitSlots.value,
})

async function refreshCombatSession() {
  const id = localSession.value?.id
  if (!id) return null
  const data = await api.combatSession(id)
  localSession.value = data.session
  syncDisplayFromSession(data.session)
  if (data.roundPlayback) {
    await playRound(data.roundPlayback)
    syncDisplayFromSession(localSession.value)
  }
  if (data.ended || localSession.value?.state === 'ended') {
    applyCombatResponse({ session: localSession.value, ended: true })
    return localSession.value
  }
  return data.session
}

async function callCombatApi(apiFn, { retries = 2 } = {}) {
  return enqueueCombatApi(async () => {
    let lastErr
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        return await apiFn()
      } catch (e) {
        lastErr = e
        const code = e.message
        const retryable =
          code === 'COMBAT_RESOLVING' ||
          code === 'NOT_PLANNING_PHASE' ||
          code === 'COMBAT_RESOLVE_LOCKED'
        if (!retryable || attempt >= retries - 1) throw e
        await combatWait(400)
        const s = await refreshCombatSession()
        if (s?.state === 'planning') continue
        if (s?.state === 'ended') throw new Error('COMBAT_ENDED')
        throw e
      }
    }
    throw lastErr
  })
}

const selectedUnitId = ref(null)
const phase = ref('idle')
const pendingType = ref(null)
const pendingSpellId = ref(null)
const autoEnabled = ref(false)
const lastActionsByUnit = ref({})
const autoRunning = ref(false)

const spellCatalogMap = ref({})
const combatPillDefs = ref([])

const combatPillItems = computed(() =>
  listCombatPills(user.inventory, combatPillDefs.value)
)

async function loadCombatPillDefs() {
  try {
    const r = await api.pillsCombatDefs()
    combatPillDefs.value = r.pills ?? []
  } catch {
    combatPillDefs.value = []
  }
}

async function loadSpellCatalog() {
  try {
    const { catalog } = await api.spellCatalog()
    const map = {}
    for (const sp of catalog ?? []) {
      map[sp.id] = sp
    }
    spellCatalogMap.value = map
  } catch {
    spellCatalogMap.value = {}
  }
}

function spellDef(spellId) {
  return (
    spellCatalogMap.value[spellId] ??
    props.userSpells.find((s) => s.spellId === spellId) ?? {
      id: spellId,
      name: spellLabel(spellId),
      school: 'body',
    }
  )
}

const playerSpells = computed(() => props.userSpells)

const ended = computed(() => localSession.value?.state === 'ended')
const trainingMode = computed(() =>
  ['training', 'free'].includes(localSession.value?.source)
)
const playbackLocked = computed(() => playing.value || busy.value)
const commandLocked = computed(
  () =>
    playbackLocked.value ||
    ended.value ||
    (localSession.value?.state != null && localSession.value.state !== 'planning')
)

const controllableUnits = computed(() =>
  (localSession.value?.party ?? []).filter((u) => u.alive && u.isPlayer)
)

const unitsAwaiting = computed(() =>
  controllableUnits.value.filter((u) => !localSession.value?.actions?.[u.unitId])
)

function unitAwaitingOrder(u) {
  return u?.alive && u?.isPlayer && !localSession.value?.actions?.[u.unitId]
}

const selectedUnit = computed(() =>
  controllableUnits.value.find((u) => u.unitId === selectedUnitId.value)
)

const playerUnit = computed(() =>
  controllableUnits.value.find((u) => u.type === 'player')
)

function rememberAction(unitId, action) {
  if (!unitId || !action?.type) return
  if (action.type === 'item') return
  lastActionsByUnit.value = {
    ...lastActionsByUnit.value,
    [unitId]: {
      type: action.type,
      targetId: action.targetId,
      spellId: action.spellId,
    },
  }
}

function bootstrapCommandPhase() {
  if (!localSession.value || ended.value) return
  if (commandLocked.value) {
    if (localSession.value.state === 'resolving') {
      pushFeed('战斗状态同步中…', 'hint')
      refreshCombatSession()
        .then(() => bootstrapCommandPhase())
        .catch(() => {})
    }
    return
  }
  if (unitsAwaiting.value.length) {
    const pick =
      unitsAwaiting.value.find((u) => u.type === 'player') ?? unitsAwaiting.value[0]
    selectedUnitId.value = pick.unitId
    phase.value = 'command'
    pushFeed(`待指令：${unitsAwaiting.value.map((u) => u.name).join('、')}`, 'hint')
  }
}

function applyCombatResponse(r, { keepSelect } = {}) {
  localSession.value = r.session
  if (!keepSelect) {
    selectedUnitId.value = null
    pendingType.value = null
    pendingSpellId.value = null
  }
  phase.value = 'idle'

  if (r.user) user.user = r.user
  emit('updated', r)

  if (r.ended) {
    lastRewards.value = r.session?.result?.rewards ?? null
    const oc = r.session?.result?.outcome
    const outcome =
      oc === 'win'
        ? '战斗胜利！'
        : oc === 'flee'
          ? '成功逃脱！'
          : '战斗失败…'
    pushFeed(outcome, oc === 'win' ? 'success' : 'system')
    showSettlement.value = true
    emit('ended', r)
    return true
  }
  nextTick(() => bootstrapCommandPhase())
  return false
}

const enemyTargets = computed(() =>
  (localSession.value?.enemies ?? []).filter((e) => e.alive)
)

function clearIntroTimer() {
  if (introTimer) {
    clearTimeout(introTimer)
    introTimer = null
  }
}

function startCombatIntro() {
  clearIntroTimer()
  introActive.value = true
  introTimer = setTimeout(() => {
    introActive.value = false
    introTimer = null
  }, 1500)
}

watch(
  () => props.show,
  (visible) => {
    if (visible) {
      loadSpellCatalog()
      loadCombatPillDefs()
      user.refresh().catch(() => {})
      bgm.setOverlay('combat')
      const resumed = props.session && (props.session.round > 1 || (props.session.log?.length ?? 0) > 2)
      if (resumed) {
        clearIntroTimer()
        introActive.value = false
      } else {
        startCombatIntro()
      }
    } else {
      bgm.clearOverlay()
      clearIntroTimer()
      introActive.value = false
    }
  }
)

watch(
  () => props.session,
  async (s) => {
    localSession.value = s ? JSON.parse(JSON.stringify(s)) : null
    if (s) syncDisplayFromSession(s)
    selectedUnitId.value = null
    phase.value = 'idle'
    pendingType.value = null
    pendingSpellId.value = null
    logLineCursor = 0
    feedMessages.value = []
    err.value = ''
    autoEnabled.value = false
    lastActionsByUnit.value = {}
    if (s) {
      const resumed = s.round > 1 || (s.log?.length ?? 0) > 2
      pushFeed(resumed ? '继续战斗' : '战斗开始', 'system')
      syncLogToFeed(s.log)
      if (props.entryPlayback) {
        await playRound(props.entryPlayback)
        syncDisplayFromSession(localSession.value)
        if (localSession.value?.state === 'ended') {
          applyCombatResponse({ session: localSession.value, ended: true })
          return
        }
      }
      await nextTick()
      bootstrapCommandPhase()
    }
  },
  { immediate: true }
)

watch(
  () => localSession.value?.log,
  (log) => syncLogToFeed(log),
  { deep: true }
)

watch(playing, (v, was) => {
  if (v && !was) pushFeed('正在演算回合…', 'system')
})

watch(
  () => localSession.value?.round,
  (round, prev) => {
    if (round != null && prev != null && round !== prev) {
      pushFeed(`—— 第 ${round} 回合 ——`, 'system')
    }
  }
)

function unitHp(u) {
  const v = displayHp.value[u.unitId]
  return v != null ? v : u.hp
}

function unitDown(u) {
  if (playing.value && unitHp(u) <= 0) return true
  return !u.alive
}

function hpPct(u) {
  return Math.max(0, Math.min(100, (unitHp(u) / u.maxHp) * 100))
}

function mpPct(u) {
  const mp = displayMp.value[u.unitId] ?? u.mp ?? 0
  return Math.max(0, Math.min(100, (mp / Math.max(1, u.maxMp)) * 100))
}

function unitMp(u) {
  return displayMp.value[u.unitId] ?? u.mp ?? 0
}

function projectileStyle(p) {
  const x = p.x0 + (p.x1 - p.x0) * p.t
  const y = p.y0 + (p.y1 - p.y0) * p.t
  const rot = Math.atan2(p.y1 - p.y0, p.x1 - p.x0) * (180 / Math.PI)
  const scale = 0.85 + p.t * 0.35
  return {
    left: `${x}%`,
    top: `${y}%`,
    transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${scale})`,
    opacity: p.t > 0.88 ? 1 - (p.t - 0.88) / 0.12 : 1,
  }
}

function burstStyle(b) {
  return {
    left: `${b.x}%`,
    top: `${b.y}%`,
  }
}

function arenaFlashClass(flash) {
  if (!flash) return {}
  const [kind, school] = String(flash).split('-')
  return {
    [`arena--${kind}`]: true,
    [`arena--${kind}-${school}`]: !!school,
  }
}

function floatsFor(unitId) {
  return floatTexts.value.filter((f) => f.unitId === unitId)
}

const STAT_KEYS = ['力量', '耐力', '敏捷', '灵力', '精神']

/** 单位脚下常驻增益标签（与 tooltip 一致） */
function unitBuffTags(unit) {
  const tags = []
  const csb = unit.combatStatBuffs ?? {}
  for (const k of STAT_KEYS) {
    const v = csb[k] ?? 0
    if (v > 0) tags.push({ id: `s_${k}`, text: `${k}+${v}`, kind: 'stat' })
  }
  if ((unit.shield ?? 0) > 0) {
    tags.push({ id: 'shield', text: `护${Math.floor(unit.shield)}`, kind: 'shield' })
  }
  return tags
}

function onUnitHover(unit, ev) {
  if (!unit?.unitId) return
  hoverUnit.value = unit
  hoverAnchorEl.value = ev.currentTarget
}

function onUnitHoverEnd() {
  hoverUnit.value = null
  hoverAnchorEl.value = null
}

const hoverTooltipHp = computed(() =>
  hoverUnit.value ? unitHp(hoverUnit.value) : 0
)
const hoverTooltipMp = computed(() =>
  hoverUnit.value ? unitMp(hoverUnit.value) : 0
)
const hoverTooltipFloats = computed(() =>
  hoverUnit.value ? floatsFor(hoverUnit.value.unitId) : []
)

function isSelfTargetSpell(spellId) {
  const s = playerSpells.value.find((x) => x.spellId === spellId)
  return (
    s?.effect === 'buff_stat' ||
    s?.effect === 'buff_stat_all' ||
    s?.effect === 'shield' ||
    s?.effect === 'heal'
  )
}

function spellLabel(spellId) {
  const s = playerSpells.value.find((x) => x.spellId === spellId)
  return s?.name ?? spellId
}

const playerSpellList = computed(() =>
  playerSpells.value.filter((s) => !s.passive)
)

const petSpellList = computed(() => {
  const pet = controllableUnits.value.find((u) => u.type === 'pet')
  return (pet?.skills ?? [])
    .map((id) => {
      const def = spellDef(id)
      return { spellId: id, ...def, name: def.name ?? spellLabel(id) }
    })
    .filter((s) => !s.passive)
})

function unitClass(u) {
  return {
    down: unitDown(u),
    active: activeUnitId.value === u.unitId,
    selected: selectedUnitId.value === u.unitId,
    ready: u.ready || !!localSession.value?.actions?.[u.unitId],
    'target-pick': phase.value === 'pick_target' && canTarget(u),
    shake: shakeUnitId.value === u.unitId,
  }
}

function canTarget(u) {
  if (!selectedUnit.value || phase.value !== 'pick_target') return false
  if (pendingType.value === 'defend') return false
  if (pendingType.value === 'spell' && isSelfTargetSpell(pendingSpellId.value)) {
    return u.unitId === selectedUnit.value.unitId
  }
  if (selectedUnit.value.side === 'party') {
    return u.side === 'enemy' && u.alive
  }
  return u.side === 'party' && u.alive
}

function selectUnit(u) {
  if (commandLocked.value) return
  if (!unitAwaitingOrder(u)) return
  selectedUnitId.value = u.unitId
  phase.value = 'command'
  pendingType.value = null
  pendingSpellId.value = null
  err.value = ''
}

function onUnitClick(u) {
  if (commandLocked.value) return
  if (phase.value === 'pick_target' && canTarget(u)) {
    confirmTarget(u.unitId)
    return
  }
  if (u.isPlayer && unitAwaitingOrder(u)) {
    selectUnit(u)
  }
}

function startCommand(type) {
  if (!selectedUnit.value) return
  pendingType.value = type
  if (type === 'defend') {
    submitAction({ type: 'defend' })
    return
  }
  if (type === 'attack') {
    phase.value = 'pick_target'
    pendingSpellId.value = null
    pushFeed('请选择攻击目标', 'hint')
    return
  }
  if (type === 'skill') {
    phase.value = 'pick_spell'
    pushFeed('请选择技能', 'hint')
    return
  }
  if (type === 'item') {
    if (!combatPillItems.value.length) {
      pushFeed('仓库无可战斗服用的丹药（需带恢复气血/灵力效果）', 'hint')
      return
    }
    phase.value = 'pick_item'
    pushFeed('选择要服用的丹药', 'hint')
  }
}

function pickCombatItem(itemId) {
  submitAction({ type: 'item', itemId })
}

function pickSpell(spellId) {
  pendingSpellId.value = spellId
  pendingType.value = 'spell'
  if (isSelfTargetSpell(spellId) && selectedUnit.value) {
    submitAction({
      type: 'spell',
      spellId,
      targetId: selectedUnit.value.unitId,
    })
    return
  }
  phase.value = 'pick_target'
  pushFeed('请选择目标', 'hint')
}

function cancelCommand() {
  phase.value = 'idle'
  pendingType.value = null
  pendingSpellId.value = null
}

async function confirmTarget(targetId) {
  const unit = selectedUnit.value
  if (!unit) return
  let action
  if (pendingType.value === 'attack') {
    action = { type: 'attack', targetId }
  } else if (pendingType.value === 'spell') {
    action = { type: 'spell', spellId: pendingSpellId.value, targetId }
  } else return
  await submitAction(action)
}

async function submitAction(action) {
  if (!localSession.value || busy.value || autoRunning.value || commandLocked.value) return
  const unit = selectedUnit.value
  if (!unit) return
  err.value = ''
  busy.value = true
  phase.value = 'idle'
  try {
    const r = await callCombatApi(() =>
      api.combatAction(localSession.value.id, unit.unitId, action)
    )
    if (action.type === 'item') await user.refresh().catch(() => {})
    rememberAction(unit.unitId, action)

    if (r.roundPlayback) {
      await playRound(r.roundPlayback)
      syncDisplayFromSession(r.session)
    } else {
      syncDisplayFromSession(r.session)
    }

    const endedNow = applyCombatResponse(r)
    if (!endedNow && autoEnabled.value) {
      await tryRunAuto()
    }
  } catch (e) {
    const msg = combatErrorMessage(e.message)
    err.value = msg
    pushFeed(msg, 'error')
    if (['COMBAT_RESOLVING', 'NOT_PLANNING_PHASE', 'COMBAT_RESOLVE_LOCKED'].includes(e.message)) {
      refreshCombatSession().catch(() => {})
    }
  } finally {
    busy.value = false
  }
}

async function tryRunAuto() {
  if (
    !autoEnabled.value ||
    !localSession.value ||
    busy.value ||
    autoRunning.value ||
    commandLocked.value
  ) {
    return
  }
  const queue = [...unitsAwaiting.value]
  if (!queue.length) return

  autoRunning.value = true
  try {
    for (const unit of queue) {
      const last = lastActionsByUnit.value[unit.unitId]
      if (!last) {
        pushFeed(`自动·${unit.name}：尚无上次指令`, 'hint')
        continue
      }
      const r = await callCombatApi(() =>
        api.combatAutoRepeat(localSession.value.id, unit.unitId, last)
      )
      if (r.autoFailed) {
        pushFeed(`自动·${unit.name}：${r.message ?? r.reason ?? '无法执行'}`, 'hint')
        continue
      }
      if (r.roundPlayback) {
        await playRound(r.roundPlayback)
        syncDisplayFromSession(r.session)
      } else {
        syncDisplayFromSession(r.session)
      }
      const endedNow = applyCombatResponse(r)
      if (endedNow) return
      if (!unitsAwaiting.value.length) return
    }
  } catch (e) {
    pushFeed(combatErrorMessage(e.message), 'error')
    refreshCombatSession().catch(() => {})
  } finally {
    autoRunning.value = false
  }
}

function toggleAuto() {
  autoEnabled.value = !autoEnabled.value
  if (autoEnabled.value) {
    pushFeed('自动：将重复各单位上一回合操作', 'hint')
    tryRunAuto()
  } else {
    pushFeed('已关闭自动', 'hint')
  }
}

async function flee() {
  const unit = playerUnit.value
  if (!localSession.value || !unit || commandLocked.value) return
  autoEnabled.value = false
  busy.value = true
  phase.value = 'idle'
  err.value = ''
  try {
    const r = await callCombatApi(() => api.combatFlee(localSession.value.id, unit.unitId))
    if (r.roundPlayback) {
      await playRound(r.roundPlayback)
    }
    syncDisplayFromSession(r.session)
    if (r.fleeFailed) {
      const pct = r.flee?.chance != null ? Math.round(r.flee.chance * 100) : null
      pushFeed(
        pct != null ? `遁逃失败（${pct}%），本回合无法行动` : '遁逃失败，本回合无法行动',
        'error'
      )
      applyCombatResponse(r)
      if (!ended.value && autoEnabled.value) await tryRunAuto()
      return
    }
    applyCombatResponse(r)
  } catch (e) {
    const msg = combatErrorMessage(e.message)
    err.value = msg
    pushFeed(msg, 'error')
    if (['COMBAT_RESOLVING', 'NOT_PLANNING_PHASE', 'COMBAT_RESOLVE_LOCKED'].includes(e.message)) {
      refreshCombatSession().catch(() => {})
    }
  } finally {
    busy.value = false
  }
}

watch(
  () => [props.show, localSession.value?.round, localSession.value?.state],
  () => {
    if (props.show && !commandLocked.value) {
      bootstrapCommandPhase()
      if (autoEnabled.value && !busy.value && !autoRunning.value && unitsAwaiting.value.length) {
        tryRunAuto()
      }
    }
  }
)

async function capture() {
  if (!localSession.value) return
  try {
    const r = await api.combatCapture(localSession.value.id)
    if (r.captured) pushFeed(`捕捉成功：${r.pet.name}`, 'success')
    else pushFeed('捕捉失败', 'error')
  } catch (e) {
    err.value = e.message
    pushFeed(e.message, 'error')
  }
}

async function releaseCombatSession() {
  const s = localSession.value
  if (!s?.id) return
  if (s.state === 'planning' || s.state === 'resolving') {
    try {
      await api.combatClose(s.id)
    } catch {
      /* 已关闭或会话不存在 */
    }
  }
}

async function closeAfterSettlement() {
  showSettlement.value = false
  await releaseCombatSession()
  emit('close')
}

async function close() {
  if (ended.value && !showSettlement.value) {
    showSettlement.value = true
    return
  }
  await releaseCombatSession()
  emit('close')
}

const turnOrderHint = computed(() => {
  const units = [...(localSession.value?.party ?? []), ...(localSession.value?.enemies ?? [])]
    .filter((u) => u.alive)
    .sort((a, b) => (b.stats?.敏捷 ?? 0) - (a.stats?.敏捷 ?? 0))
  return units.map((u) => u.name).join(' → ')
})
</script>

<template>
  <Transition name="combat-backdrop">
    <div v-if="show && localSession" class="backdrop">
      <div v-if="introActive" class="combat-intro" aria-hidden="true">
        <div class="combat-intro__vignette" />
        <div class="combat-intro__slash combat-intro__slash--1" />
        <div class="combat-intro__slash combat-intro__slash--2" />
        <p class="combat-intro__title">交锋</p>
        <p class="combat-intro__sub">天地灵气激荡 · 战阵已开</p>
      </div>
      <div
        class="panel"
        :class="{ 'panel--revealed': !introActive }"
        role="dialog"
        aria-label="战斗"
      >
        <header class="head">
          <div>
            <h3>回合制战斗 · 第 {{ localSession.round }} 回合</h3>
            <p v-if="!ended && !playing" class="order-hint">出手顺序（敏捷）：{{ turnOrderHint }}</p>
            <p v-else-if="playing" class="order-hint playing-hint">战斗演算中…</p>
          </div>
          <button type="button" class="x" @click="close">×</button>
        </header>

        <div class="arena-wrap">
          <div
            v-if="!ended && !showSettlement && phase !== 'idle'"
            class="command-panel"
          >
            <p class="cmd-title">
              {{ selectedUnit?.name ?? '选择单位' }}
              <button
                v-if="phase !== 'command'"
                type="button"
                class="cmd-back"
                @click="cancelCommand"
              >
                返回
              </button>
            </p>
            <template v-if="phase === 'command'">
              <div class="cmd-btns">
                <button type="button" @click="startCommand('attack')">攻击</button>
                <button type="button" @click="startCommand('skill')">技能</button>
                <button type="button" @click="startCommand('item')">道具</button>
                <button type="button" @click="startCommand('defend')">防御</button>
                <button
                  v-if="selectedUnit?.type === 'player'"
                  type="button"
                  class="flee-btn"
                  @click="flee"
                >
                  逃跑
                </button>
                <button
                  type="button"
                  class="auto-btn"
                  :class="{ on: autoEnabled }"
                  @click="toggleAuto"
                >
                  {{ autoEnabled ? '自动中' : '自动' }}
                </button>
              </div>
              <p v-if="selectedUnit?.type === 'player'" class="cmd-hint flee-hint">
                逃跑成功率与敏捷有关；成功脱离战局，失败则跳过本回合
              </p>
              <p v-if="unitsAwaiting.length > 1" class="cmd-hint">
                待指令：{{ unitsAwaiting.map((u) => u.name).join('、') }}
              </p>
            </template>
            <template v-else-if="phase === 'pick_item'">
              <p class="cmd-sub">选择丹药（消耗仓库 1 枚）</p>
              <div class="item-pick-grid">
                <button
                  v-for="item in combatPillItems"
                  :key="item.id"
                  type="button"
                  class="item-pick-btn"
                  @click="pickCombatItem(item.id)"
                >
                  <ItemSlot :item="item" :rarity="item.rarity" size="sm" />
                  <span class="item-pick-name">{{ item.name }}</span>
                </button>
              </div>
            </template>
            <template v-else-if="phase === 'pick_spell'">
              <p class="cmd-sub">选择技能</p>
              <div class="spell-pick-grid">
                <button
                  v-for="s in selectedUnit?.type === 'player' ? playerSpellList : petSpellList"
                  :key="s.spellId"
                  type="button"
                  class="spell-pick-btn"
                  @click="pickSpell(s.spellId)"
                >
                  <SpellIconChip :spell="spellDef(s.spellId)" size="sm" />
                  <span class="mp-tag">{{ s.mpCost ?? 0 }}灵</span>
                </button>
              </div>
            </template>
            <p v-else-if="phase === 'pick_target'" class="cmd-hint target-hint">
              点击目标单位
            </p>
          </div>

          <aside
            v-if="!showSettlement"
            class="combat-info-panel"
            aria-label="战斗信息"
          >
            <header class="info-head">战报</header>
            <div ref="infoListRef" class="info-list xiuxian-scroll">
              <p v-if="!infoPanelLines.length" class="info-empty">暂无消息</p>
              <p
                v-for="line in infoPanelLines"
                :key="line.id"
                class="info-line"
                :class="`info-line--${line.kind}`"
              >
                {{ line.text }}
              </p>
            </div>
          </aside>

          <div
            class="arena"
            :class="arenaFlashClass(sceneFlash)"
            :style="{ backgroundImage: `url(${COMBAT_ARENA_BG})` }"
          >
            <div class="arena-fx" aria-hidden="true">
              <span class="arena-mist" />
              <span class="arena-spark arena-spark--1" />
              <span class="arena-spark arena-spark--2" />
              <span class="arena-spark arena-spark--3" />
              <span v-if="sceneFlash" class="arena-flash-pulse" />
            </div>
            <div class="burst-layer" aria-hidden="true">
              <span
                v-for="b in castBursts"
                :key="b.id"
                class="vfx-burst vfx-burst--cast"
                :class="`vfx-burst--${b.school}`"
                :style="burstStyle(b)"
              />
              <span
                v-for="b in hitBursts"
                :key="b.id"
                class="vfx-burst vfx-burst--hit"
                :class="`vfx-burst--${b.school}`"
                :style="burstStyle(b)"
              />
            </div>
            <div class="projectile-layer" aria-hidden="true">
              <img
                v-for="p in projectiles"
                :key="p.id"
                class="projectile"
                :class="`projectile--${p.school}`"
                :src="p.src"
                alt=""
                :style="projectileStyle(p)"
              />
            </div>
            <div class="formation-zone formation-zone--enemy">
              <div
                v-for="(row, ri) in enemyGrid"
                :key="'er-' + ri"
                class="formation-row"
              >
                <div
                  v-for="(cell, ci) in row"
                  :key="'ec-' + ri + '-' + ci"
                  class="formation-slot"
                >
                  <div
                    v-if="cell"
                    class="unit"
                    :class="unitClass(cell)"
                    :data-unit-id="cell.unitId"
                    @mouseenter="onUnitHover(cell, $event)"
                    @mouseleave="onUnitHoverEnd"
                    @click="onUnitClick(cell)"
                  >
                    <div class="unit-core">
                      <div class="vital-stack" aria-label="气血">
                        <div class="vbar vbar--hp" title="气血">
                          <div class="fill enemy" :style="{ height: `${hpPct(cell)}%` }" />
                        </div>
                        <div
                          v-if="(cell.maxMp ?? 0) > 0"
                          class="vbar vbar--mp"
                          title="灵力"
                        >
                          <div class="fill mp" :style="{ height: `${mpPct(cell)}%` }" />
                        </div>
                      </div>
                      <PortraitAvatar
                        class="avatar"
                        :portrait="cell.portrait"
                        size="combat"
                        variant="foe"
                        :alt="cell.name"
                      />
                      <span
                        v-if="activeUnitId === cell.unitId"
                        class="vfx-ring vfx-ring--foe"
                      />
                    </div>
                    <p class="uname">{{ cell.name }}</p>
                    <div v-if="unitBuffTags(cell).length" class="unit-buff-tags" aria-hidden="true">
                      <span
                        v-for="tag in unitBuffTags(cell)"
                        :key="tag.id"
                        class="unit-buff-tag"
                        :class="`unit-buff-tag--${tag.kind}`"
                      >{{ tag.text }}</span>
                    </div>
                    <span
                      v-for="f in floatsFor(cell.unitId)"
                      :key="f.id"
                      class="float"
                      :class="f.kind"
                    >{{ f.text }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="arena-gap" aria-hidden="true" />

            <div class="formation-zone formation-zone--party">
              <div
                v-for="(rowUnits, ri) in partyDisplayRows"
                :key="'pr-' + ri"
                class="formation-row formation-row--center"
              >
                <div
                  v-for="cell in rowUnits"
                  :key="cell.unitId"
                  class="formation-slot"
                >
                  <div
                    v-if="cell"
                    class="unit"
                    :class="[
                      unitClass(cell),
                      cell.type === 'pet' || (cell.type === 'player' && partyHasPet)
                        ? cell.formationRow === 0
                          ? 'unit--front'
                          : 'unit--back'
                        : 'unit--solo',
                    ]"
                    :data-unit-id="cell.unitId"
                    @mouseenter="onUnitHover(cell, $event)"
                    @mouseleave="onUnitHoverEnd"
                    @click="onUnitClick(cell)"
                  >
                    <div class="unit-core">
                      <div class="vital-stack" aria-label="气血与灵力">
                        <div class="vbar vbar--hp" title="气血">
                          <div class="fill ally" :style="{ height: `${hpPct(cell)}%` }" />
                        </div>
                        <div class="vbar vbar--mp" title="灵力">
                          <div class="fill mp" :style="{ height: `${mpPct(cell)}%` }" />
                        </div>
                      </div>
                      <PortraitAvatar
                        class="avatar"
                        :portrait="cell.portrait"
                        size="combat"
                        :variant="cell.type === 'pet' ? 'pet' : 'ally'"
                        :alt="cell.name"
                      />
                      <span
                        v-if="activeUnitId === cell.unitId"
                        class="vfx-ring vfx-ring--ally"
                      />
                    </div>
                    <p class="uname">
                      {{ cell.name }}
                      <span
                        v-if="cell.isPlayer && !cell.ready && !localSession.actions?.[cell.unitId]"
                        class="badge-wait"
                      >待令</span>
                      <span
                        v-else-if="cell.ready || localSession.actions?.[cell.unitId]"
                        class="badge-ready"
                      >✓</span>
                    </p>
                    <div v-if="unitBuffTags(cell).length" class="unit-buff-tags" aria-hidden="true">
                      <span
                        v-for="tag in unitBuffTags(cell)"
                        :key="tag.id"
                        class="unit-buff-tag"
                        :class="`unit-buff-tag--${tag.kind}`"
                      >{{ tag.text }}</span>
                    </div>
                    <span
                      v-for="f in floatsFor(cell.unitId)"
                      :key="f.id"
                      class="float"
                      :class="f.kind"
                    >{{ f.text }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <CombatUnitTooltip
          :show="!!hoverUnit"
          :anchor-el="hoverAnchorEl"
          :unit="hoverUnit"
          :hp="hoverTooltipHp"
          :mp="hoverTooltipMp"
          :floats="hoverTooltipFloats"
        />

        <CombatSettlement
          v-if="showSettlement"
          :outcome="localSession.result?.outcome"
          :rewards="lastRewards"
          :training-mode="trainingMode"
          @capture="capture"
          @close="closeAfterSettlement"
        />
        <div v-else-if="ended" class="result muted-box">
          <p class="outcome">战斗已结束</p>
          <button type="button" class="primary" @click="showSettlement = true">查看结算</button>
        </div>

      </div>
    </div>
  </Transition>
</template>

<style scoped>
.combat-backdrop-enter-active,
.combat-backdrop-leave-active {
  transition: opacity 0.35s ease;
}
.combat-backdrop-enter-from,
.combat-backdrop-leave-to {
  opacity: 0;
}
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(0, 0, 0, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}
.combat-intro {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  animation: combat-intro-out 1.5s ease forwards;
}
.combat-intro__vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, transparent 0%, rgba(0, 0, 0, 0.55) 70%);
  animation: intro-flash 0.6s ease;
}
.combat-intro__slash {
  position: absolute;
  width: 120%;
  height: 3px;
  background: linear-gradient(90deg, transparent, #e94560, #c9a227, transparent);
  opacity: 0;
  filter: blur(0.5px);
}
.combat-intro__slash--1 {
  top: 42%;
  transform: rotate(-18deg);
  animation: slash-cut 0.55s ease 0.15s forwards;
}
.combat-intro__slash--2 {
  top: 56%;
  transform: rotate(12deg);
  animation: slash-cut 0.5s ease 0.35s forwards;
}
.combat-intro__title {
  margin: 0;
  font-size: clamp(2rem, 6vw, 3.2rem);
  letter-spacing: 0.35em;
  text-indent: 0.35em;
  color: #f0e6c8;
  text-shadow: 0 0 24px rgba(233, 69, 96, 0.6);
  animation: intro-title 0.8s ease 0.2s both;
}
.combat-intro__sub {
  margin: 0.5rem 0 0;
  font-size: 0.9rem;
  color: #7fdbca;
  letter-spacing: 0.12em;
  animation: intro-title 0.8s ease 0.45s both;
}
@keyframes intro-flash {
  0% {
    background-color: rgba(233, 69, 96, 0.35);
  }
  100% {
    background-color: transparent;
  }
}
@keyframes slash-cut {
  0% {
    opacity: 0;
    transform: scaleX(0.2) rotate(-18deg);
  }
  40% {
    opacity: 1;
  }
  100% {
    opacity: 0.15;
    transform: scaleX(1) rotate(-18deg);
  }
}
@keyframes intro-title {
  0% {
    opacity: 0;
    transform: translateY(12px) scale(0.92);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@keyframes combat-intro-out {
  0%,
  70% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    visibility: hidden;
  }
}
.panel {
  width: 80vw;
  height: 80vh;
  max-width: 80vw;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(165deg, #1a2238, #0f1424);
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 14px;
  overflow: hidden;
  opacity: 0;
  transform: scale(0.94) translateY(12px);
  transition:
    opacity 0.55s ease 0.35s,
    transform 0.6s cubic-bezier(0.22, 1, 0.36, 1) 0.35s;
}
.panel--revealed {
  opacity: 1;
  transform: scale(1) translateY(0);
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 0.85rem 1rem;
  border-bottom: 1px solid rgba(201, 162, 39, 0.25);
}
.head h3 {
  margin: 0;
  color: #f0e6c8;
  font-size: 1rem;
}
.order-hint {
  margin: 0.25rem 0 0;
  font-size: 0.72rem;
  color: #888;
}
.playing-hint {
  color: #c9a227;
}
.x {
  border: none;
  background: none;
  color: #c9a227;
  font-size: 1.4rem;
  cursor: pointer;
}
.arena-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0 1rem;
}
.command-panel {
  position: absolute;
  top: 0.5rem;
  right: 1rem;
  z-index: 5;
  min-width: 140px;
  padding: 0.65rem 0.75rem;
  background: rgba(15, 20, 36, 0.92);
  border: 1px solid rgba(201, 162, 39, 0.5);
  border-radius: 10px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.45);
}
.cmd-title {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  color: #c9a227;
  font-weight: 600;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.cmd-back {
  border: none;
  background: none;
  color: #7fdbca;
  font-size: 0.72rem;
  cursor: pointer;
  padding: 0;
}
.cmd-btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.35rem;
}
.cmd-btns button,
.spell-pick-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.spell-pick-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.25rem;
  border: 1px solid #3a5080;
  border-radius: 8px;
  background: rgba(15, 22, 40, 0.9);
  cursor: pointer;
}
.item-pick-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  max-height: 140px;
  overflow-y: auto;
}
.item-pick-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.35rem;
  border: 1px solid #3a5080;
  border-radius: 8px;
  background: rgba(15, 22, 40, 0.9);
  cursor: pointer;
  max-width: 72px;
}
.item-pick-btn:hover {
  border-color: #7fdbca;
}
.item-pick-name {
  font-size: 0.65rem;
  color: #ccc;
  text-align: center;
  line-height: 1.2;
}
.spell-pick-btn:hover {
  border-color: #c9a227;
}
.mp-tag {
  font-size: 0.68rem;
  color: #9ab;
}
.spell-btn {
  padding: 0.4rem 0.5rem;
  border: 1px solid #3d5a80;
  border-radius: 6px;
  background: rgba(42, 63, 95, 0.6);
  color: #eee;
  font-size: 0.78rem;
  cursor: pointer;
}
.auto-btn.on {
  border-color: #7fdbca;
  color: #7fdbca;
  background: rgba(127, 219, 202, 0.15);
}

.flee-btn {
  border-color: rgba(200, 120, 80, 0.55);
  color: #e8b080;
}

.flee-hint {
  margin-top: 0.35rem;
  font-size: 0.72rem;
  color: #888;
}

.cmd-btns button:hover,
.spell-btn:hover {
  border-color: #c9a227;
  color: #f0e6c8;
}
.spell-pick-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.spell-pick-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  padding: 0.25rem;
  border: 1px solid #3a5080;
  border-radius: 8px;
  background: rgba(15, 22, 40, 0.9);
  cursor: pointer;
}
.item-pick-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  max-height: 140px;
  overflow-y: auto;
}
.item-pick-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.35rem;
  border: 1px solid #3a5080;
  border-radius: 8px;
  background: rgba(15, 22, 40, 0.9);
  cursor: pointer;
  max-width: 72px;
}
.item-pick-btn:hover {
  border-color: #7fdbca;
}
.item-pick-name {
  font-size: 0.65rem;
  color: #ccc;
  text-align: center;
  line-height: 1.2;
}
.spell-pick-btn:hover {
  border-color: #c9a227;
}
.mp-tag {
  font-size: 0.68rem;
  color: #9ab;
}
.spell-btn {
  display: block;
  width: 100%;
  margin-bottom: 0.3rem;
  text-align: left;
}
.cmd-sub {
  margin: 0 0 0.35rem;
  font-size: 0.75rem;
  color: #aaa;
}
.cmd-hint {
  margin: 0.45rem 0 0;
  font-size: 0.7rem;
  color: #888;
}
.target-hint {
  color: #7fdbca;
}
.arena {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(1.5rem, 14vh) auto;
  align-content: space-between;
  padding: 0.35rem 0;
  gap: 0.35rem;
  background-color: #0f1424;
  background-position: center;
  background-size: cover;
  border-radius: 10px;
  overflow-x: hidden;
  overflow-y: auto;
  border: 1px solid rgba(201, 162, 39, 0.2);
  transition: box-shadow 0.2s ease;
}
.arena--cast {
  box-shadow: inset 0 0 48px rgba(201, 162, 39, 0.3);
  animation: arena-cast-pulse 0.45s ease;
}
.arena--cast-body {
  box-shadow: inset 0 0 55px rgba(233, 120, 80, 0.35);
}
.arena--cast-arcane {
  box-shadow: inset 0 0 60px rgba(120, 140, 255, 0.4);
}
.arena--cast-support {
  box-shadow: inset 0 0 55px rgba(127, 219, 202, 0.38);
}
.arena--cast-shield {
  box-shadow: inset 0 0 50px rgba(201, 162, 39, 0.42);
}
.arena--hit {
  box-shadow: inset 0 0 65px rgba(233, 69, 96, 0.45);
  animation: arena-hit-flash 0.32s ease;
}
.arena--hit-body {
  box-shadow: inset 0 0 70px rgba(255, 140, 90, 0.5);
}
.arena--hit-arcane {
  box-shadow: inset 0 0 72px rgba(140, 160, 255, 0.55);
}
.arena--hit-support {
  box-shadow: inset 0 0 68px rgba(127, 219, 202, 0.45);
}
.arena--buff {
  box-shadow: inset 0 0 48px rgba(127, 219, 202, 0.32);
}
@keyframes arena-cast-pulse {
  0% {
    filter: brightness(1);
  }
  40% {
    filter: brightness(1.12);
  }
  100% {
    filter: brightness(1);
  }
}
@keyframes arena-hit-flash {
  0% {
    filter: brightness(1.35) saturate(1.2);
  }
  100% {
    filter: brightness(1);
  }
}
.arena-flash-pulse {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.12), transparent 65%);
  animation: flash-pulse 0.35s ease-out;
  pointer-events: none;
}
@keyframes flash-pulse {
  from {
    opacity: 0.9;
    transform: scale(0.95);
  }
  to {
    opacity: 0;
    transform: scale(1.05);
  }
}
.burst-layer {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  overflow: hidden;
}
.vfx-burst {
  position: absolute;
  width: 72px;
  height: 72px;
  margin-left: -36px;
  margin-top: -36px;
  border-radius: 50%;
  pointer-events: none;
}
.vfx-burst--cast {
  animation: burst-cast 0.48s ease-out forwards;
}
.vfx-burst--hit {
  animation: burst-hit 0.52s ease-out forwards;
}
.vfx-burst--body {
  background: radial-gradient(circle, rgba(255, 140, 90, 0.75) 0%, transparent 70%);
  box-shadow: 0 0 24px rgba(255, 120, 80, 0.8);
}
.vfx-burst--arcane {
  background: radial-gradient(circle, rgba(160, 180, 255, 0.85) 0%, transparent 70%);
  box-shadow: 0 0 28px rgba(120, 150, 255, 0.9);
}
.vfx-burst--support {
  background: radial-gradient(circle, rgba(127, 219, 202, 0.8) 0%, transparent 70%);
  box-shadow: 0 0 24px rgba(127, 219, 202, 0.85);
}
.vfx-burst--shield {
  background: radial-gradient(circle, rgba(201, 162, 39, 0.75) 0%, transparent 70%);
  box-shadow: 0 0 22px rgba(201, 162, 39, 0.8);
}
@keyframes burst-cast {
  0% {
    transform: scale(0.3);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.4);
    opacity: 0;
  }
}
@keyframes burst-hit {
  0% {
    transform: scale(0.5);
    opacity: 1;
  }
  50% {
    transform: scale(1.2);
    opacity: 0.85;
  }
  100% {
    transform: scale(1.6);
    opacity: 0;
  }
}
.arena-fx {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}
.arena-mist {
  position: absolute;
  inset: -10%;
  background: radial-gradient(ellipse 70% 50% at 50% 55%, rgba(127, 219, 202, 0.08), transparent 70%);
  animation: mist-drift 8s ease-in-out infinite alternate;
}
.arena-spark {
  position: absolute;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #c9a227;
  opacity: 0.45;
  animation: spark-float 4s ease-in-out infinite;
}
.arena-spark--1 {
  left: 18%;
  top: 22%;
  animation-delay: 0s;
}
.arena-spark--2 {
  left: 72%;
  top: 18%;
  background: #7fdbca;
  animation-delay: 1.2s;
}
.arena-spark--3 {
  left: 48%;
  top: 38%;
  animation-delay: 2.4s;
}
@keyframes mist-drift {
  from {
    transform: translateX(-2%) scale(1);
  }
  to {
    transform: translateX(2%) scale(1.03);
  }
}
@keyframes spark-float {
  0%,
  100% {
    transform: translateY(0);
    opacity: 0.2;
  }
  50% {
    transform: translateY(-8px);
    opacity: 0.55;
  }
}
.projectile-layer {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
  overflow: hidden;
}
.projectile {
  position: absolute;
  width: 52px;
  height: 52px;
  object-fit: contain;
  filter: drop-shadow(0 0 10px rgba(255, 200, 100, 0.85));
  will-change: left, top, transform, opacity;
}
.projectile--body {
  filter: drop-shadow(0 0 12px rgba(255, 130, 90, 0.95)) drop-shadow(0 0 4px #fff);
}
.projectile--arcane {
  filter: drop-shadow(0 0 14px rgba(140, 170, 255, 1)) drop-shadow(0 0 6px #e8f0ff);
}
.projectile--support {
  filter: drop-shadow(0 0 12px rgba(127, 219, 202, 0.95));
}
.projectile--shield {
  filter: drop-shadow(0 0 12px rgba(201, 162, 39, 0.95));
}
.arena-gap {
  min-height: 1.5rem;
  max-height: 14vh;
  pointer-events: none;
  z-index: 1;
}
.formation-zone {
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.formation-zone--enemy {
  flex-shrink: 0;
  justify-content: flex-start;
  padding-top: 0.25rem;
}
.formation-zone--party {
  flex-shrink: 0;
  justify-content: flex-end;
  padding-bottom: 0.25rem;
  align-items: center;
}
.formation-row {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 0.35rem 0.5rem;
  width: 100%;
  max-width: 100%;
  justify-items: center;
}
.formation-row--center {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-end;
  gap: 0.5rem 1.5rem;
  width: 100%;
}
.formation-zone--party .formation-row--center .formation-slot {
  min-height: 88px;
  width: auto;
  flex: 0 0 auto;
}
.formation-slot {
  min-height: 88px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
}
.formation-slot:empty {
  min-height: 0;
  height: 0;
  overflow: hidden;
  visibility: hidden;
}
.unit {
  cursor: help;
  position: relative;
  text-align: center;
  width: 100%;
  max-width: 110px;
  cursor: default;
  transition: transform 0.15s, filter 0.15s;
}
.unit-core {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  margin: 0 auto;
}
.vital-stack {
  display: flex;
  flex-direction: row;
  align-items: flex-end;
  gap: 3px;
  height: 52px;
  flex-shrink: 0;
}
.vbar {
  width: 7px;
  height: 52px;
  background: rgba(8, 12, 24, 0.85);
  border: 1px solid rgba(0, 0, 0, 0.45);
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  overflow: hidden;
}
.vbar .fill {
  width: 100%;
  min-height: 2px;
  border-radius: 2px;
  transition: height 0.35s ease;
}
.vbar--hp .fill.enemy {
  background: linear-gradient(180deg, #ff8a9a, #e94560);
}
.vbar--hp .fill.ally {
  background: linear-gradient(180deg, #9ef0e0, #3d8a7a);
}
.vbar--mp .fill.mp {
  background: linear-gradient(180deg, #7eb8f0, #2a5a9a);
}
.vfx-ring {
  position: absolute;
  inset: -8px;
  border-radius: 50%;
  pointer-events: none;
  animation: ring-pulse 0.55s ease infinite;
}
.vfx-ring::after {
  content: '';
  position: absolute;
  inset: 2px;
  border-radius: 50%;
  border: 1px dashed rgba(255, 255, 255, 0.25);
  animation: ring-spin 2.4s linear infinite;
}
@keyframes ring-spin {
  to {
    transform: rotate(360deg);
  }
}
.vfx-ring--foe {
  box-shadow: 0 0 16px rgba(233, 69, 96, 0.75);
  border: 2px solid rgba(233, 69, 96, 0.5);
}
.vfx-ring--ally {
  box-shadow: 0 0 16px rgba(201, 162, 39, 0.75);
  border: 2px solid rgba(201, 162, 39, 0.5);
}
@keyframes ring-pulse {
  0%,
  100% {
    opacity: 0.85;
    transform: scale(1);
  }
  50% {
    opacity: 1;
    transform: scale(1.06);
  }
}
.unit-core .avatar {
  position: relative;
  flex-shrink: 0;
}
.unit--front .avatar {
  box-shadow: 0 0 14px rgba(127, 219, 202, 0.5);
}
.unit--back .avatar {
  transform: scale(0.92);
}
.unit--solo .avatar {
  box-shadow: 0 0 16px rgba(127, 219, 202, 0.55);
  transform: scale(1);
}
.unit.down {
  opacity: 0.35;
  pointer-events: none;
}
.unit.selected .avatar {
  outline: 2px solid #c9a227;
  outline-offset: 3px;
}
.unit.active .avatar {
  box-shadow: 0 0 18px rgba(201, 162, 39, 0.8);
}
.unit.target-pick {
  cursor: pointer;
}
.unit.target-pick .avatar {
  outline: 2px dashed #7fdbca;
  outline-offset: 2px;
}
.unit.shake {
  animation: shake 0.45s ease;
}
.unit:not(.down).ready {
  opacity: 0.85;
}
@keyframes shake {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-4px);
  }
  40% {
    transform: translateX(4px);
  }
  60% {
    transform: translateX(-3px);
  }
  80% {
    transform: translateX(3px);
  }
}
.uname {
  margin: 0;
  font-size: 0.78rem;
  color: #eee;
}
.unit-buff-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.15rem;
  margin-top: 0.15rem;
  max-width: 6.5rem;
}
.unit-buff-tag {
  font-size: 0.58rem;
  padding: 0.05rem 0.3rem;
  border-radius: 999px;
  line-height: 1.2;
  white-space: nowrap;
}
.unit-buff-tag--stat {
  background: rgba(127, 219, 202, 0.2);
  color: #7fdbca;
  border: 1px solid rgba(127, 219, 202, 0.35);
}
.unit-buff-tag--shield {
  background: rgba(201, 162, 39, 0.2);
  color: #e8d48a;
  border: 1px solid rgba(201, 162, 39, 0.4);
}
.badge-wait {
  color: #e94560;
  font-size: 0.65rem;
  margin-left: 0.2rem;
}
.badge-ready {
  color: #7fdbca;
  font-size: 0.65rem;
  margin-left: 0.2rem;
}
.float {
  position: absolute;
  left: 50%;
  top: 0;
  transform: translateX(-50%);
  font-size: 0.95rem;
  font-weight: 700;
  pointer-events: none;
  animation: float-up 0.85s ease forwards;
  text-shadow: 0 1px 4px #000;
}
.float.damage {
  color: #ff6b6b;
}
.float.miss {
  color: #aaa;
  font-size: 0.8rem;
}
.float.buff {
  color: #7fdbca;
  font-size: 0.82rem;
}
.float.death {
  color: #c9a227;
}
@keyframes float-up {
  0% {
    opacity: 1;
    top: 0;
  }
  100% {
    opacity: 0;
    top: -36px;
  }
}
.combat-info-panel {
  position: absolute;
  right: 1rem;
  bottom: 0.5rem;
  z-index: 6;
  width: min(300px, 36vw);
  max-height: min(42%, 240px);
  display: flex;
  flex-direction: column;
  padding: 0.5rem 0.6rem 0.55rem;
  background: rgba(10, 14, 28, 0.94);
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 10px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.5);
  pointer-events: auto;
}
.info-head {
  margin: 0 0 0.4rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: #c9a227;
  letter-spacing: 0.08em;
  flex-shrink: 0;
}
.info-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  margin: 0;
  padding-right: 0.15rem;
}
.info-empty {
  margin: 0;
  font-size: 0.72rem;
  color: #666;
  text-align: center;
  padding: 0.5rem 0;
}
.info-line {
  margin: 0 0 0.35rem;
  font-size: 0.72rem;
  line-height: 1.45;
  word-break: break-word;
}
.info-line--system {
  color: #9aa8c4;
}
.info-line--battle {
  color: #d8dce8;
}
.info-line--hint {
  color: #7fdbca;
}
.info-line--error {
  color: #ff8a9a;
}
.info-line--success {
  color: #9ef0c8;
}
.primary {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 8px;
  background: #c9a227;
  color: #1a1a1a;
  font-weight: 600;
  cursor: pointer;
}
.result {
  padding: 1rem;
  text-align: center;
}
.outcome {
  font-size: 1.2rem;
  color: #c9a227;
  font-weight: 700;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
