import { ref } from 'vue'
import { defineStore } from 'pinia'

const MAX_VISIBLE = 5
const DEFAULT_MS = 4500

let idSeq = 0
function nextId() {
  idSeq += 1
  return `t_${Date.now()}_${idSeq}`
}

export const useToastStore = defineStore('toast', () => {
  const items = ref([])
  const timers = new Map()

  function dismiss(id) {
    const t = timers.get(id)
    if (t) {
      clearTimeout(t)
      timers.delete(id)
    }
    const i = items.value.findIndex((x) => x.id === id)
    if (i >= 0) items.value.splice(i, 1)
  }

  function push(text, kind = 'info', durationMs = DEFAULT_MS) {
    const id = nextId()
    const entry = { id, text: String(text), kind }
    items.value.push(entry)
    while (items.value.length > MAX_VISIBLE) {
      const old = items.value.shift()
      if (old) dismiss(old.id)
    }
    const ms = Math.max(2000, durationMs)
    timers.set(
      id,
      setTimeout(() => dismiss(id), ms)
    )
    return id
  }

  function resetOnLogout() {
    for (const id of [...timers.keys()]) dismiss(id)
    items.value = []
  }

  return { items, push, dismiss, resetOnLogout }
})
