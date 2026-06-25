<script setup>
import { computed } from 'vue'

const props = defineProps({
  show: Boolean,
  title: { type: String, default: '确认' },
  message: { type: String, default: '' },
  confirmText: { type: String, default: '确定' },
  cancelText: { type: String, default: '取消' },
})

const emit = defineEmits(['confirm', 'cancel'])

const lines = computed(() =>
  props.message ? props.message.split('\n').filter(Boolean) : []
)
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="show" class="backdrop" role="presentation" @click.self="emit('cancel')">
        <div class="dialog" role="alertdialog" :aria-label="title">
          <h3 class="title">{{ title }}</h3>
          <p v-for="(ln, i) in lines" :key="i" class="msg">{{ ln }}</p>
          <p v-if="!lines.length && message" class="msg">{{ message }}</p>
          <div class="actions">
            <button type="button" class="btn cancel" @click="emit('cancel')">{{ cancelText }}</button>
            <button type="button" class="btn ok" @click="emit('confirm')">{{ confirmText }}</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 12000;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.dialog {
  width: min(100%, 380px);
  padding: 1.15rem 1.25rem 1rem;
  background: linear-gradient(165deg, #1a2238, #12182a);
  border: 1px solid rgba(201, 162, 39, 0.45);
  border-radius: 12px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45);
}
.title {
  margin: 0 0 0.65rem;
  color: #f0e6c8;
  font-size: 1.05rem;
  text-align: center;
  letter-spacing: 0.08em;
}
.msg {
  margin: 0 0 0.45rem;
  color: #c8d0e0;
  font-size: 0.92rem;
  line-height: 1.55;
  text-align: center;
}
.actions {
  display: flex;
  gap: 0.65rem;
  margin-top: 1rem;
}
.btn {
  flex: 1;
  padding: 0.55rem 0.75rem;
  border-radius: 8px;
  font-size: 0.92rem;
  cursor: pointer;
  border: 1px solid transparent;
}
.cancel {
  background: rgba(42, 63, 95, 0.5);
  border-color: #3d5a80;
  color: #aaa;
}
.cancel:hover {
  color: #eee;
  border-color: #5a7aa8;
}
.ok {
  background: linear-gradient(180deg, #d4b04a, #9a7a28);
  color: #1a1408;
  font-weight: 600;
}
.ok:hover {
  filter: brightness(1.06);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
