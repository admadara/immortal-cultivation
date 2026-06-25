<script setup>
import { computed } from 'vue'

const props = defineProps({
  show: Boolean,
  pillName: { type: String, default: '丹药' },
  rarity: { type: String, default: '平凡' },
  effectLines: { type: Array, default: () => [] },
  resultLines: { type: Array, default: () => [] },
  levelUp: Boolean,
  phase: { type: String, default: 'idle' },
})

defineEmits(['close'])

const visibleEffects = computed(() =>
  props.phase === 'result' ? props.resultLines : props.effectLines
)

const particles = Array.from({ length: 12 }, (_, i) => ({
  id: i,
  left: 10 + Math.random() * 80,
  delay: Math.random() * 0.8,
  dur: 1.2 + Math.random() * 0.8,
}))

function iconChar(t) {
  return { exp: '修', root: '根', attr: '属', herb: '材', info: '·' }[t] || '丹'
}
</script>

<template>
  <Transition name="fade">
    <div v-if="show" class="overlay" @click.self="phase === 'result' && $emit('close')">
      <div class="orb-wrap" :class="{ active: phase === 'consuming' || phase === 'result' }">
        <div class="orb-glow" />
        <div class="orb" :class="rarity">{{ pillName.charAt(0) }}</div>
        <div v-if="phase === 'consuming'" class="ring ring-1" />
        <div v-if="phase === 'consuming'" class="ring ring-2" />
      </div>

      <div
        v-for="p in particles"
        :key="p.id"
        class="particle"
        :class="phase"
        :style="{
          left: p.left + '%',
          animationDelay: p.delay + 's',
          animationDuration: p.dur + 's',
        }"
      />

      <div class="text-panel">
        <p class="title">
          {{ phase === 'result' ? '丹成入体' : phase === 'consuming' ? '炼化中…' : '' }}
        </p>
        <TransitionGroup name="line" tag="ul" class="lines">
          <li
            v-for="(line, i) in visibleEffects"
            :key="i + line.text"
            :style="{ transitionDelay: i * 0.12 + 's' }"
          >
            <span class="icon">{{ iconChar(line.icon) }}</span>
            <span>
              {{ line.text }}
              <small v-if="line.sub">{{ line.sub }}</small>
            </span>
          </li>
        </TransitionGroup>
        <p v-if="levelUp && phase === 'result'" class="level-up">境界突破！</p>
      </div>

      <button v-if="phase === 'result'" type="button" class="close-btn" @click="$emit('close')">
        继续修炼
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: radial-gradient(ellipse at center, rgba(20, 30, 60, 0.92) 0%, rgba(5, 5, 15, 0.96) 70%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem;
}
.orb-wrap {
  position: relative;
  width: 100px;
  height: 100px;
  margin-bottom: 2rem;
}
.orb-wrap.active .orb {
  animation: float 1.8s ease-in-out infinite;
}
.orb-glow {
  position: absolute;
  inset: -30px;
  background: radial-gradient(circle, rgba(201, 162, 39, 0.45) 0%, transparent 70%);
  opacity: 0;
  transition: opacity 0.5s;
}
.orb-wrap.active .orb-glow {
  opacity: 1;
  animation: pulse-glow 1.5s ease-in-out infinite;
}
.orb {
  position: relative;
  width: 72px;
  height: 72px;
  margin: 14px auto;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.75rem;
  font-weight: 700;
  color: #1a1a1a;
  background: linear-gradient(145deg, #e8d5a3, #c9a227);
  box-shadow: 0 0 24px rgba(201, 162, 39, 0.6);
}
.orb.珍品 {
  background: linear-gradient(145deg, #b8e0ff, #5b9bd5);
  box-shadow: 0 0 24px rgba(91, 155, 213, 0.6);
}
.orb.稀有 {
  background: linear-gradient(145deg, #d4b8ff, #9b59b6);
}
.orb.传说 {
  background: linear-gradient(145deg, #ffd699, #e67e22);
}
.ring {
  position: absolute;
  inset: 0;
  border: 2px solid rgba(127, 219, 202, 0.5);
  border-radius: 50%;
  animation: ring-expand 1.2s ease-out infinite;
}
.ring-2 {
  animation-delay: 0.6s;
}
.particle {
  position: absolute;
  width: 6px;
  height: 6px;
  background: #c9a227;
  border-radius: 50%;
  opacity: 0;
  bottom: 30%;
  pointer-events: none;
}
.particle.consuming,
.particle.result {
  animation: rise linear forwards;
}
.text-panel {
  text-align: center;
  max-width: 320px;
}
.title {
  color: #c9a227;
  font-size: 1.1rem;
  margin-bottom: 1rem;
  letter-spacing: 0.2em;
}
.lines {
  list-style: none;
  padding: 0;
  margin: 0;
}
.lines li {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  margin: 0.5rem 0;
  color: #e8e8e8;
  font-size: 0.95rem;
}
.lines .icon {
  flex-shrink: 0;
  width: 1.5rem;
  height: 1.5rem;
  line-height: 1.5rem;
  border-radius: 4px;
  background: #2a3f5f;
  color: #7fdbca;
  font-size: 0.75rem;
}
.lines small {
  display: block;
  color: #888;
  font-size: 0.8rem;
}
.level-up {
  margin-top: 1rem;
  font-size: 1.25rem;
  color: #ff6b6b;
  animation: level-flash 0.8s ease-in-out 3;
}
.close-btn {
  margin-top: 2rem;
  padding: 0.5rem 1.5rem;
  border: none;
  border-radius: 8px;
  background: #c9a227;
  color: #1a1a1a;
  cursor: pointer;
  font-weight: 600;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.35s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.line-enter-active {
  transition: all 0.4s ease;
}
.line-enter-from {
  opacity: 0;
  transform: translateY(12px);
}
@keyframes float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-12px);
  }
}
@keyframes pulse-glow {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.6;
  }
  50% {
    transform: scale(1.15);
    opacity: 1;
  }
}
@keyframes ring-expand {
  0% {
    transform: scale(0.8);
    opacity: 0.8;
  }
  100% {
    transform: scale(1.8);
    opacity: 0;
  }
}
@keyframes rise {
  0% {
    opacity: 0;
    transform: translateY(0) scale(1);
  }
  20% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(-120px) scale(0.3);
  }
}
@keyframes level-flash {
  0%,
  100% {
    opacity: 1;
    text-shadow: none;
  }
  50% {
    opacity: 1;
    text-shadow: 0 0 20px #ff6b6b;
  }
}
</style>
