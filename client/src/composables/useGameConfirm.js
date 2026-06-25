import { inject, provide, shallowRef } from 'vue'

const CONFIRM_KEY = Symbol('gameConfirm')

export function provideGameConfirm() {
  const state = shallowRef({
    show: false,
    title: '确认',
    message: '',
    confirmText: '确定',
    cancelText: '取消',
  })
  let resolver = null

  function confirm(options = {}) {
    const {
      title = '确认',
      message = '',
      confirmText = '确定',
      cancelText = '取消',
    } = options
    return new Promise((resolve) => {
      resolver = resolve
      state.value = { show: true, title, message, confirmText, cancelText }
    })
  }

  function settle(ok) {
    state.value = { ...state.value, show: false }
    resolver?.(ok)
    resolver = null
  }

  const api = {
    state,
    confirm,
    onConfirm: () => settle(true),
    onCancel: () => settle(false),
  }

  provide(CONFIRM_KEY, api)
  return api
}

export function useGameConfirm() {
  const api = inject(CONFIRM_KEY, null)
  if (!api) {
    return {
      confirm: async () => {
        console.warn('useGameConfirm: provider missing')
        return false
      },
    }
  }
  return api
}
