<script setup>
import { useToastStore } from '../stores/toast.js'

const toast = useToastStore()

const kindLabel = {
  success: '成功',
  error: '失败',
  warn: '注意',
  info: '提示',
  system: '系统',
}
</script>

<template>
  <div class="toast-stack" aria-live="polite" aria-relevant="additions">
    <TransitionGroup name="toast">
      <article
        v-for="t in toast.items"
        :key="t.id"
        class="toast"
        :class="t.kind"
        role="status"
      >
        <span class="toast-badge">{{ kindLabel[t.kind] ?? '系统' }}</span>
        <p class="toast-text">{{ t.text }}</p>
        <button type="button" class="toast-close" aria-label="关闭" @click="toast.dismiss(t.id)">
          ×
        </button>
      </article>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  top: 3.5rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 250;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  width: min(420px, calc(100vw - 2rem));
  pointer-events: none;
}
.toast {
  pointer-events: auto;
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  width: 100%;
  padding: 0.55rem 0.65rem;
  border-radius: 10px;
  border: 1px solid rgba(201, 162, 39, 0.45);
  background: linear-gradient(180deg, rgba(22, 32, 56, 0.97), rgba(12, 18, 36, 0.97));
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
}
.toast-badge {
  flex-shrink: 0;
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.05em;
}
.toast-text {
  flex: 1;
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.45;
  color: #e8e8e8;
  word-break: break-word;
}
.toast-close {
  flex-shrink: 0;
  margin: -0.15rem -0.1rem 0 0;
  padding: 0 0.25rem;
  border: none;
  background: transparent;
  color: #888;
  font-size: 1.1rem;
  line-height: 1;
  cursor: pointer;
}
.toast-close:hover {
  color: #e8c547;
}
.toast.success {
  border-color: rgba(127, 219, 202, 0.5);
}
.toast.success .toast-badge {
  color: #0d1a18;
  background: #7fdbca;
}
.toast.error {
  border-color: rgba(224, 80, 80, 0.55);
}
.toast.error .toast-badge {
  color: #fff;
  background: #b33a3a;
}
.toast.warn {
  border-color: rgba(232, 197, 71, 0.55);
}
.toast.warn .toast-badge {
  color: #1a1a1a;
  background: #e8c547;
}
.toast.info,
.toast.system {
  border-color: rgba(61, 90, 128, 0.65);
}
.toast.info .toast-badge,
.toast.system .toast-badge {
  color: #c9d4e8;
  background: #3d5a80;
}
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.28s ease,
    transform 0.28s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-12px);
}
.toast-move {
  transition: transform 0.28s ease;
}
@media (max-width: 720px) {
  .toast-stack {
    top: 3.25rem;
    width: calc(100vw - 1rem);
  }
}
</style>
