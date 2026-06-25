import { useChatStore } from '../stores/chat.js'
import { useToastStore } from '../stores/toast.js'

/** 系统提示：写入左下聊天「系统」频道，并在界面上方弹出 Toast */
export function useGameNotify() {
  const chat = useChatStore()
  const toast = useToastStore()

  function notify(kind, text) {
    const msg = String(text)
    chat.pushSystem(msg, kind)
    toast.push(msg, kind)
  }

  return {
    success: (text) => notify('success', text),
    error: (text) => notify('error', text),
    info: (text) => notify('info', text),
    warn: (text) => notify('warn', text),
    system: (text) => notify('system', text),
  }
}
