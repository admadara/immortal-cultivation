<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useChatStore } from '../stores/chat.js'
import { useUserStore } from '../stores/user.js'
import { api } from '../api/client.js'
import { useGameNotify } from '../composables/useGameNotify.js'

const chat = useChatStore()
const user = useUserStore()
const notify = useGameNotify()

const draft = ref('')
const sending = ref(false)
const listEl = ref(null)
let pollTimer = null

const tabs = [
  { id: 'system', label: '系统' },
  { id: 'world', label: '世界' },
  { id: 'team', label: '组队' },
]

const canSend = computed(
  () => chat.activeTab === 'world' && draft.value.trim().length > 0 && !sending.value
)

const showInput = computed(() => chat.activeTab === 'world')

async function loadWorld() {
  try {
    const r = await api.chatWorldList()
    chat.setWorldMessages(
      (r.messages ?? []).map((m) => ({
        id: `w_${m.id}`,
        body: m.body,
        username: m.username,
        createdAt: m.createdAt,
      }))
    )
  } catch {
    /* 静默 */
  }
}

async function sendWorld() {
  const text = draft.value.trim()
  if (!text || sending.value) return
  sending.value = true
  try {
    const r = await api.chatWorldSend(text)
    draft.value = ''
    chat.push('world', r.message.body, {
      from: r.message.username,
      kind: 'chat',
    })
    await loadWorld()
  } catch (e) {
    const map = { EMPTY_MESSAGE: '消息不能为空', MESSAGE_TOO_LONG: '消息过长（最多200字）' }
    notify.error(map[e.message] || e.message || '发送失败')
  } finally {
    sending.value = false
  }
}

function onKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    if (canSend.value) sendWorld()
  }
}

async function scrollBottom() {
  await nextTick()
  const el = listEl.value
  if (el) el.scrollTop = el.scrollHeight
}

watch(
  () => [chat.activeMessages.length, chat.activeTab, chat.collapsed],
  () => {
    if (!chat.collapsed) scrollBottom()
  }
)

watch(
  () => chat.activeTab,
  (tab) => {
    if (tab === 'world') loadWorld()
  }
)

onMounted(() => {
  if (!sessionStorage.getItem('xiuxian_chat_welcome')) {
    chat.pushSystem('道友，系统提示将显示在「系统」频道。', 'info')
    sessionStorage.setItem('xiuxian_chat_welcome', '1')
  }
  loadWorld()
  pollTimer = setInterval(() => {
    if (user.isLoggedIn && chat.activeTab === 'world' && !chat.collapsed) loadWorld()
  }, 12000)
})

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<template>
  <div class="game-chat" :class="{ collapsed: chat.collapsed }">
    <header class="chat-head" @click="chat.toggleCollapsed">
      <span class="title">传音</span>
      <span v-if="chat.unread.system + chat.unread.world + chat.unread.team > 0" class="badge">
        {{ chat.unread.system + chat.unread.world + chat.unread.team }}
      </span>
      <button type="button" class="toggle" :aria-label="chat.collapsed ? '展开' : '收起'">
        {{ chat.collapsed ? '▲' : '▼' }}
      </button>
    </header>

    <template v-if="!chat.collapsed">
      <nav class="chat-tabs">
        <button
          v-for="t in tabs"
          :key="t.id"
          type="button"
          class="tab"
          :class="{ active: chat.activeTab === t.id }"
          @click="chat.setTab(t.id)"
        >
          {{ t.label }}
          <span v-if="chat.unread[t.id]" class="tab-badge">{{ chat.unread[t.id] }}</span>
        </button>
      </nav>

      <div ref="listEl" class="chat-list xiuxian-scroll">
        <template v-if="chat.activeTab === 'team' && !chat.team.length">
          <p class="placeholder">组队玩法尚未开放，敬请期待。当前仅支持世界频道与系统消息。</p>
        </template>
        <p
          v-for="m in chat.activeMessages"
          :key="m.id"
          class="line"
          :class="[`kind-${m.kind}`, chat.activeTab === 'system' ? 'line-system' : '']"
        >
          <span class="time">{{ m.time }}</span>
          <span v-if="m.from" class="from">{{ m.from }}：</span>
          <span class="text">{{ m.text }}</span>
        </p>
      </div>

      <div v-if="showInput" class="chat-input">
        <input
          v-model="draft"
          type="text"
          maxlength="200"
          placeholder="世界频道发言…"
          @keydown="onKeydown"
        />
        <button type="button" class="send" :disabled="!canSend" @click="sendWorld">发送</button>
      </div>
      <p v-else-if="chat.activeTab === 'team'" class="hint">组队功能开发中</p>
    </template>
  </div>
</template>

<style scoped>
.game-chat {
  position: fixed;
  left: 12px;
  bottom: 12px;
  z-index: 1280;
  width: min(360px, calc(100vw - 24px));
  max-height: min(42vh, 320px);
  display: flex;
  flex-direction: column;
  background: rgba(12, 16, 32, 0.92);
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 10px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.55);
  font-size: 0.8rem;
  pointer-events: auto;
}

.game-chat.collapsed {
  max-height: none;
}

.chat-head {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.65rem;
  cursor: pointer;
  border-bottom: 1px solid rgba(201, 162, 39, 0.2);
  flex-shrink: 0;
}

.title {
  font-weight: 600;
  color: #e8e0c8;
}

.badge {
  min-width: 1.1rem;
  padding: 0 0.35rem;
  font-size: 0.68rem;
  text-align: center;
  background: #c9a227;
  color: #1a1a1a;
  border-radius: 999px;
}

.toggle {
  margin-left: auto;
  border: none;
  background: transparent;
  color: #888;
  cursor: pointer;
  padding: 0.2rem 0.4rem;
}

.chat-tabs {
  display: flex;
  flex-shrink: 0;
  border-bottom: 1px solid rgba(42, 63, 95, 0.6);
}

.tab {
  flex: 1;
  padding: 0.35rem 0.25rem;
  border: none;
  background: transparent;
  color: #888;
  font-size: 0.75rem;
  cursor: pointer;
  position: relative;
}

.tab.active {
  color: #7fdbca;
  background: rgba(42, 63, 95, 0.35);
}

.tab-badge {
  margin-left: 0.2rem;
  color: #c9a227;
  font-size: 0.65rem;
}

.chat-list {
  flex: 1;
  min-height: 120px;
  max-height: 200px;
  overflow-y: auto;
  padding: 0.45rem 0.55rem;
}

.line {
  margin: 0 0 0.35rem;
  line-height: 1.4;
  word-break: break-word;
}

.time {
  color: #666;
  margin-right: 0.35rem;
  font-size: 0.68rem;
}

.from {
  color: #c9a227;
}

.kind-error .text {
  color: #f88;
}

.kind-success .text {
  color: #7fdbca;
}

.kind-info .text {
  color: #9ab;
}

.kind-warn .text {
  color: #e8c547;
}

.placeholder,
.hint {
  color: #666;
  margin: 0.5rem 0;
  text-align: center;
  font-size: 0.75rem;
}

.chat-input {
  display: flex;
  gap: 0.35rem;
  padding: 0.4rem 0.5rem 0.5rem;
  flex-shrink: 0;
}

.chat-input input {
  flex: 1;
  min-width: 0;
  padding: 0.35rem 0.5rem;
  border: 1px solid #2a3f5f;
  border-radius: 6px;
  background: #0f1428;
  color: #eee;
  font-size: 0.8rem;
}

.send {
  padding: 0.35rem 0.65rem;
  border: none;
  border-radius: 6px;
  background: #2a3f5f;
  color: #7fdbca;
  cursor: pointer;
  font-size: 0.78rem;
}

.send:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
