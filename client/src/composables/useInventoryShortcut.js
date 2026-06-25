import { useRouter, useRoute } from 'vue-router'
import { useUiStore } from '../stores/ui.js'

function isTypingTarget(el) {
  if (!el || typeof el !== 'object') return false
  const tag = el.tagName?.toLowerCase?.()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
  if (el.isContentEditable) return true
  return false
}

/** 打开洞府仓库（背包） */
export async function openInventory(router, route) {
  const ui = useUiStore()
  if (route.name === 'home') {
    ui.requestOpenWarehouse()
    return
  }
  try {
    await router.push({ path: '/home', query: { open: 'warehouse' } })
  } catch {
    /* ignore */
  }
}

export function useInventoryShortcut({ enabled }) {
  const router = useRouter()
  const route = useRoute()

  function onKeydown(e) {
    if (!enabled?.value) return
    if (e.key !== 'e' && e.key !== 'E') return
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (isTypingTarget(e.target)) return
    e.preventDefault()
    openInventory(router, route)
  }

  return { onKeydown, openInventory: () => openInventory(router, route) }
}
