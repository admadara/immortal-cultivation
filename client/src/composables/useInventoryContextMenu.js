import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import { useGameNotify } from './useGameNotify.js'
import { useGameConfirm } from './useGameConfirm.js'
import { quickUseItem, canQuickUse } from './useItemQuickUse.js'

export function getContextMenuActions(item) {
  if (!item) return []
  const actions = []
  if (canQuickUse(item)) {
    const label =
      item.type === '丹药'
        ? '使用'
        : item.type === '妖兽蛋'
          ? '孵化'
          : item.type === '灵种'
            ? '去灵田播种'
            : item.type === '装备'
              ? '穿戴'
              : '使用'
    actions.push({ id: 'use', label })
  }
  if (item.type !== '丹药') {
    actions.push({ id: 'sell', label: '上架交易' })
  }
  actions.push({ id: 'discard', label: '丢弃', danger: true })
  return actions
}

export function useInventoryContextMenu({ onMessage, onError } = {}) {
  const router = useRouter()
  const user = useUserStore()
  const notify = useGameNotify()
  const gameConfirm = useGameConfirm()
  const menuItem = ref(null)
  const menuPos = ref({ x: 0, y: 0 })
  const menuOpen = ref(false)

  const menuActions = computed(() => getContextMenuActions(menuItem.value))

  function openMenu(item, event) {
    menuItem.value = item
    menuPos.value = { x: event.clientX, y: event.clientY }
    menuOpen.value = true
  }

  function closeMenu() {
    menuOpen.value = false
    menuItem.value = null
  }

  function onGlobalClick() {
    if (menuOpen.value) closeMenu()
  }

  onMounted(() => {
    window.addEventListener('click', onGlobalClick)
    window.addEventListener('scroll', closeMenu, true)
  })

  onUnmounted(() => {
    window.removeEventListener('click', onGlobalClick)
    window.removeEventListener('scroll', closeMenu, true)
  })

  async function onItemDoubleClick(item) {
    if (!canQuickUse(item)) return
    await quickUseItem(item, { confirm: false })
  }

  async function runAction(actionId) {
    const item = menuItem.value
    closeMenu()
    if (!item) return

    const msg = (t) => {
      notify.success(t)
      onMessage?.(t)
    }
    const err = (t) => {
      notify.error(t)
      onError?.(t)
    }

    try {
      if (actionId === 'use') {
        await quickUseItem(item, {
          confirm: true,
          askConfirm: (o) => gameConfirm.confirm(o),
          onMessage: msg,
          onError: err,
        })
        return
      }

      if (actionId === 'sell') {
        await router.push({
          path: '/market',
          query: { open: 'exchange', sellItem: String(item.id) },
        })
        notify.info('已打开交易所')
        return
      }

      if (actionId === 'discard') {
        const ok = await gameConfirm.confirm({
          title: '丢弃物品',
          message: `确定丢弃「${item.name}」？\n此操作不可恢复。`,
          confirmText: '丢弃',
        })
        if (!ok) return
        const r = await api.discardItem(item.id)
        if (r.user) user.user = r.user
        user.inventory = r.inventory ?? []
        msg('已丢弃')
      }
    } catch (e) {
      const map = {
        ITEM_NOT_FOUND: '物品不存在',
        ITEM_EQUIPPED: '装备中的物品请先卸下',
        PILLS_NOT_TRADABLE: '丹药不可上架',
      }
      err(map[e.message] || e.message)
    }
  }

  return {
    menuOpen,
    menuItem,
    menuPos,
    menuActions,
    openMenu,
    closeMenu,
    runAction,
    onItemDoubleClick,
  }
}
