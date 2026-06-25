import { watch } from 'vue'
import { useRoute } from 'vue-router'

/** 切换页面（path 变化）时执行清理，避免弹层残留挡住热区 */
export function useRouteReset(...resetters) {
  const route = useRoute()
  watch(
    () => route.path,
    () => {
      for (const fn of resetters) {
        if (typeof fn === 'function') fn()
      }
    }
  )
}
