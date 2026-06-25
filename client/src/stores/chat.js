import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

const MAX_PER_CHANNEL = 120

function trim(list) {
  if (list.length > MAX_PER_CHANNEL) list.splice(0, list.length - MAX_PER_CHANNEL)
}

function formatTime(d = new Date()) {
  return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

let idSeq = 0
function nextId() {
  idSeq += 1
  return `m_${Date.now()}_${idSeq}`
}

export const useChatStore = defineStore('chat', () => {
  const team = ref([])
  const world = ref([])
  const system = ref([])
  const activeTab = ref('system')
  const collapsed = ref(false)
  const unread = ref({ system: 0, world: 0, team: 0 })

  const activeMessages = computed(() => {
    if (activeTab.value === 'world') return world.value
    if (activeTab.value === 'team') return team.value
    return system.value
  })

  function bumpUnread(channel) {
    if (activeTab.value === channel && !collapsed.value) return
    unread.value[channel] = (unread.value[channel] ?? 0) + 1
  }

  function clearUnread(channel) {
    unread.value[channel] = 0
  }

  function setTab(tab) {
    activeTab.value = tab
    clearUnread(tab)
  }

  function toggleCollapsed() {
    collapsed.value = !collapsed.value
    if (!collapsed.value) clearUnread(activeTab.value)
  }

  function push(channel, text, opts = {}) {
    const entry = {
      id: nextId(),
      text: String(text),
      time: formatTime(),
      kind: opts.kind ?? 'normal',
      from: opts.from ?? null,
    }
    if (channel === 'world') {
      world.value.push(entry)
      trim(world.value)
    } else if (channel === 'team') {
      team.value.push(entry)
      trim(team.value)
    } else {
      system.value.push(entry)
      trim(system.value)
    }
    bumpUnread(channel)
    return entry
  }

  function pushSystem(text, kind = 'system') {
    return push('system', text, { kind })
  }

  function setWorldMessages(rows) {
    world.value = (rows ?? []).map((r) => ({
      id: r.id ?? nextId(),
      text: r.body ?? r.text,
      time: r.time ?? formatTime(r.createdAt ? new Date(r.createdAt) : new Date()),
      kind: 'chat',
      from: r.username ?? r.from,
    }))
    trim(world.value)
  }

  function prependTeam(text, from) {
    return push('team', text, { from, kind: 'chat' })
  }

  function resetOnLogout() {
    team.value = []
    world.value = []
    system.value = []
    unread.value = { system: 0, world: 0, team: 0 }
    activeTab.value = 'system'
    collapsed.value = false
    try {
      sessionStorage.removeItem('xiuxian_chat_welcome')
    } catch {
      /* ignore */
    }
  }

  return {
    team,
    world,
    system,
    activeTab,
    collapsed,
    unread,
    activeMessages,
    setTab,
    toggleCollapsed,
    push,
    pushSystem,
    setWorldMessages,
    prependTeam,
    resetOnLogout,
    clearUnread,
  }
})
