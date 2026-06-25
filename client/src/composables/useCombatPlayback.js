import { ref } from 'vue'
import { resolveCombatProjectile } from '../utils/gameAssets.js'

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

function schoolOf(ev) {
  const id = ev.spellId ?? ''
  if (id.includes('iron_guard') || id.includes('shield') || id.includes('blood_guard')) return 'shield'
  if (id.includes('soul_lance') || id.includes('lance') || id.includes('mana_bolt')) return 'arcane'
  if (id.includes('wind_step') || id.includes('wind') || id.includes('mercy')) return 'support'
  return ev.school ?? 'body'
}

/**
 * @param {import('vue').Ref<object|null>} localSession
 * @param {import('vue').Ref<Record<string, number>>} displayHp
 * @param {import('vue').Ref<Record<string, number>>} displayMp
 * @param {import('vue').Ref<string|null>} shakeUnitId
 * @param {{ getUnitSlots?: () => Record<string, { x: number, y: number }> }} [opts]
 */
export function useCombatPlayback(localSession, displayHp, displayMp, shakeUnitId, opts = {}) {
  const playing = ref(false)
  const activeUnitId = ref(null)
  const floatTexts = ref([])
  const projectiles = ref([])
  const sceneFlash = ref(null)
  const hitBursts = ref([])
  const castBursts = ref([])

  function syncDisplayFromSession(session) {
    const hp = {}
    const mp = {}
    for (const u of [...(session.party ?? []), ...(session.enemies ?? [])]) {
      hp[u.unitId] = u.hp
      mp[u.unitId] = u.mp ?? 0
    }
    displayHp.value = hp
    displayMp.value = mp
  }

  function addFloat(unitId, text, kind = 'damage') {
    const id = `${unitId}_${Date.now()}_${Math.random()}`
    floatTexts.value.push({ id, unitId, text, kind })
    setTimeout(() => {
      floatTexts.value = floatTexts.value.filter((f) => f.id !== id)
    }, 900)
  }

  function pushBurst(listRef, unitId, school, kind) {
    const slots = opts.getUnitSlots?.() ?? {}
    const pos = slots[unitId]
    if (!pos) return
    const id = `${kind}_${unitId}_${Date.now()}_${Math.random()}`
    listRef.value.push({ id, x: pos.x, y: pos.y, school })
    setTimeout(() => {
      listRef.value = listRef.value.filter((b) => b.id !== id)
    }, kind === 'hit' ? 520 : 480)
  }

  function setSceneFlash(kind, school) {
    sceneFlash.value = school ? `${kind}-${school}` : kind
  }

  async function flyProjectile(ev) {
    const slots = opts.getUnitSlots?.() ?? {}
    const from = slots[ev.actorId]
    const to = slots[ev.targetId]
    const school = schoolOf(ev)
    if (!from || !to) {
      setSceneFlash('cast', school)
      await delay(360)
      return
    }
    pushBurst(castBursts, ev.actorId, school, 'cast')
    const id = `proj_${Date.now()}_${Math.random()}`
    const trailId = `trail_${id}`
    projectiles.value.push({
      id,
      trailId,
      src: resolveCombatProjectile(ev),
      school,
      x0: from.x,
      y0: from.y,
      x1: to.x,
      y1: to.y,
      t: 0,
    })
    setSceneFlash('cast', school)
    await new Promise((resolve) => {
      const start = performance.now()
      const dur = 480
      const step = (now) => {
        const t = Math.min(1, (now - start) / dur)
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
        const p = projectiles.value.find((x) => x.id === id)
        if (p) p.t = eased
        if (t < 1) requestAnimationFrame(step)
        else {
          projectiles.value = projectiles.value.filter((x) => x.id !== id)
          setSceneFlash('hit', school)
          pushBurst(hitBursts, ev.targetId, school, 'hit')
          setTimeout(() => {
            if (String(sceneFlash.value).startsWith('hit')) sceneFlash.value = null
          }, 280)
          resolve()
        }
      }
      requestAnimationFrame(step)
    })
  }

  async function playRound(roundPlayback) {
    if (!roundPlayback?.events?.length || !localSession.value) return
    playing.value = true
    if (roundPlayback.initialVitals) {
      const hp = {}
      const mp = {}
      for (const [id, v] of Object.entries(roundPlayback.initialVitals)) {
        hp[id] = v.hp
        mp[id] = v.mp ?? 0
      }
      displayHp.value = hp
      displayMp.value = mp
    } else {
      syncDisplayFromSession(localSession.value)
    }

    for (const ev of roundPlayback.events) {
      if (ev.type === 'round_start' || ev.type === 'round_end') {
        await delay(280)
        continue
      }
      if (ev.type === 'turn_start') {
        activeUnitId.value = ev.unitId
        await delay(420)
        continue
      }
      if (ev.type === 'defend' || ev.type === 'shield') {
        activeUnitId.value = ev.actorId
        setSceneFlash('buff', 'shield')
        addFloat(ev.actorId, ev.type === 'shield' ? ev.spellName ?? '护体' : '守势', 'buff')
        setTimeout(() => {
          if (String(sceneFlash.value).startsWith('buff')) sceneFlash.value = null
        }, 400)
        await delay(520)
        continue
      }
      if (ev.type === 'buff' || ev.type === 'heal') {
        activeUnitId.value = ev.actorId ?? ev.targetId
        setSceneFlash('buff', schoolOf(ev))
        const t = ev.type === 'heal' ? `+${ev.amount}` : ev.text ?? ev.spellName ?? '增益'
        addFloat(ev.targetId ?? ev.actorId, t, 'buff')
        if (ev.hpAfter != null) displayHp.value[ev.targetId ?? ev.actorId] = ev.hpAfter
        pushBurst(castBursts, ev.targetId ?? ev.actorId, schoolOf(ev), 'cast')
        setTimeout(() => {
          if (String(sceneFlash.value).startsWith('buff')) sceneFlash.value = null
        }, 400)
        await delay(560)
        continue
      }
      if (ev.type === 'fail') {
        activeUnitId.value = ev.actorId
        addFloat(ev.actorId, ev.reason === 'no_mp' ? '灵力不足' : '失败', 'miss')
        await delay(480)
        continue
      }
      if (ev.type === 'cast') {
        activeUnitId.value = ev.actorId
        if (ev.targetId) await flyProjectile(ev)
        else {
          pushBurst(castBursts, ev.actorId, schoolOf(ev), 'cast')
          setSceneFlash('cast', schoolOf(ev))
          await delay(320)
        }
        if (ev.hit) {
          if (ev.hpAfter != null) displayHp.value[ev.targetId] = ev.hpAfter
          const dmg = ev.damage ?? 0
          addFloat(ev.targetId, dmg > 0 ? `-${dmg}` : '0', 'damage')
          if (shakeUnitId) {
            shakeUnitId.value = ev.targetId
            setTimeout(() => {
              if (shakeUnitId.value === ev.targetId) shakeUnitId.value = null
            }, 450)
          }
          await delay(520)
        } else {
          addFloat(ev.targetId, '未命中', 'miss')
          await delay(480)
        }
        continue
      }
      if (ev.type === 'death') {
        displayHp.value[ev.unitId] = 0
        addFloat(ev.unitId, '倒下', 'death')
        await delay(520)
      }
    }

    activeUnitId.value = null
    sceneFlash.value = null
    playing.value = false
  }

  return {
    playing,
    activeUnitId,
    floatTexts,
    projectiles,
    sceneFlash,
    hitBursts,
    castBursts,
    syncDisplayFromSession,
    playRound,
  }
}
