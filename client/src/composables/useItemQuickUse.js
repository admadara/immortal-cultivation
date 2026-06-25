import router from '../router/index.js'
import { api } from '../api/client.js'
import { useUserStore } from '../stores/user.js'
import { useGameNotify } from './useGameNotify.js'

const ERR_MAP = {
  ITEM_NOT_FOUND: '物品不存在',
  ITEM_EQUIPPED: '装备中的物品请先卸下',
  NOT_A_PILL: '不是丹药',
  NOT_AN_EGG: '不是妖兽蛋',
  NOT_EQUIPMENT: '该物品不是装备',
  UNKNOWN_EQUIPMENT: '未知装备',
  REALM_TOO_LOW: '境界不足，无法服用',
  LAYER_TOO_LOW: '层数不足，无法服用',
}

/** 是否支持双击/快捷使用 */
export function canQuickUse(item) {
  if (!item) return false
  return ['丹药', '妖兽蛋', '灵种', '装备'].includes(item.type)
}

/**
 * 使用道具（双击无确认；右键菜单可传 confirm: true + askConfirm）
 * @param {object} options.askConfirm async ({ title, message }) => boolean
 */
export async function quickUseItem(item, options = {}) {
  const { confirm = false, askConfirm, onMessage, onError } = options
  const notify = useGameNotify()
  const msg = (t) => {
    if (onMessage) onMessage(t)
    else notify.success(t)
  }
  const err = (t) => {
    if (onError) onError(t)
    else notify.error(t)
  }
  const user = useUserStore()

  if (!item) return false

  async function ensured(title, message) {
    if (!confirm) return true
    if (askConfirm) return askConfirm({ title, message })
    return true
  }

  try {
    if (item.type === '丹药') {
      if (!(await ensured('服用丹药', `确定服用「${item.name}」？`))) return false
      const r = await api.consumePill(item.id)
      user.user = r.user
      await user.refresh()
      msg(`已服用「${item.name}」`)
      return true
    }
    if (item.type === '妖兽蛋') {
      if (!(await ensured('孵化妖兽', `确定孵化「${item.name}」？`))) return false
      await api.petsHatch(item.id)
      await user.refresh()
      msg(`孵化成功：${item.name}`)
      return true
    }
    if (item.type === '灵种') {
      await router.push({ path: '/home', query: { open: 'spiritField' } })
      notify.info(`已前往灵田，请播种「${item.name}」`)
      return true
    }
    if (item.type === '装备') {
      const r = await api.equipmentEquip(item.id)
      if (r.user) user.user = r.user
      await user.refresh()
      msg(`已穿戴「${item.name}」`)
      return true
    }
    err('该物品无法直接使用')
    return false
  } catch (e) {
    err(ERR_MAP[e.message] || e.message)
    return false
  }
}
