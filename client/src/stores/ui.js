import { ref } from 'vue'
import { defineStore } from 'pinia'

/** 跨页面 UI 请求（如快捷键打开洞府仓库） */
export const useUiStore = defineStore('ui', () => {
  const warehouseOpenTick = ref(0)

  function requestOpenWarehouse() {
    warehouseOpenTick.value += 1
  }

  return { warehouseOpenTick, requestOpenWarehouse }
})
