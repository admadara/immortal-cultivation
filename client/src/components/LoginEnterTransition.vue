<script setup>
import { ref, watch, onUnmounted } from 'vue'
import { AUTH_ASSETS } from '../utils/authAssets.js'

const props = defineProps({
  show: { type: Boolean, default: false },
  username: { type: String, default: '' },
  isRegister: { type: Boolean, default: false },
})

const emit = defineEmits(['finished'])

/** seal → mist → done */
const phase = ref('seal')
let timers = []

function clearTimers() {
  timers.forEach(clearTimeout)
  timers = []
}

function schedule(fn, ms) {
  timers.push(setTimeout(fn, ms))
}

function startSequence() {
  clearTimers()
  phase.value = 'seal'
  schedule(() => {
    phase.value = 'mist'
  }, 1100)
  schedule(() => {
    phase.value = 'open'
  }, 2100)
  schedule(() => {
    phase.value = 'done'
    emit('finished')
  }, 2800)
}

watch(
  () => props.show,
  (v) => {
    if (v) startSequence()
    else {
      clearTimers()
      phase.value = 'seal'
    }
  },
  { immediate: true }
)

onUnmounted(clearTimers)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="show && phase !== 'done'"
      class="enter"
      :class="[`enter--${phase}`]"
      aria-live="polite"
      aria-busy="true"
    >
      <div class="enter__bg" />
      <div class="enter__mist enter__mist--1" />
      <div class="enter__mist enter__mist--2" />
      <div class="enter__ring" />
      <div class="enter__core">
        <img class="enter__emblem" :src="AUTH_ASSETS.logoEmblem" alt="" />
        <p v-if="phase === 'seal'" class="enter__line enter__line--1">
          {{ isRegister ? '道籍登记' : '鉴纹成功' }}
        </p>
        <p v-if="phase === 'seal'" class="enter__line enter__line--2">
          {{ username ? `欢迎，${username}` : '仙府大门已启' }}
        </p>
        <p v-if="phase === 'mist' || phase === 'open'" class="enter__line enter__line--3">
          云雾开路 · 前往百宝阁
        </p>
      </div>
      <div class="enter__shutter enter__shutter--top" />
      <div class="enter__shutter enter__shutter--bottom" />
    </div>
  </Teleport>
</template>

<style scoped>
.enter {
  position: fixed;
  inset: 0;
  z-index: 2500;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  pointer-events: none;
}
.enter__bg {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 45%, #1a2848 0%, #080c18 70%);
  animation: enter-bg-pulse 2.8s ease forwards;
}
.enter__mist {
  position: absolute;
  left: -20%;
  width: 140%;
  height: 40%;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(127, 219, 202, 0.15),
    rgba(240, 230, 200, 0.35),
    rgba(127, 219, 202, 0.15),
    transparent
  );
  opacity: 0;
  filter: blur(12px);
}
.enter__mist--1 {
  top: 30%;
  animation: mist-sweep 1.4s ease 1s forwards;
}
.enter__mist--2 {
  top: 48%;
  animation: mist-sweep 1.2s ease 1.15s forwards;
}
.enter--mist .enter__mist--1,
.enter--open .enter__mist--1,
.enter--mist .enter__mist--2,
.enter--open .enter__mist--2 {
  opacity: 1;
}
.enter__ring {
  position: absolute;
  width: min(420px, 80vw);
  height: min(420px, 80vw);
  border-radius: 50%;
  border: 2px solid rgba(201, 162, 39, 0.5);
  box-shadow:
    0 0 60px rgba(201, 162, 39, 0.25),
    inset 0 0 40px rgba(127, 219, 202, 0.08);
  animation: ring-expand 2.2s ease forwards;
}
.enter__core {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 1rem;
}
.enter__emblem {
  width: min(120px, 24vw);
  height: auto;
  margin-bottom: 1rem;
  filter: drop-shadow(0 0 24px rgba(201, 162, 39, 0.55));
  animation: emblem-seal 1.1s ease forwards;
}
.enter__line {
  margin: 0.2rem 0;
  color: #f0e6c8;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.6);
}
.enter__line--1 {
  font-size: clamp(1.4rem, 4vw, 2rem);
  font-weight: 700;
  letter-spacing: 0.35em;
  text-indent: 0.35em;
  animation: line-in 0.6s ease 0.15s both;
}
.enter__line--2 {
  font-size: 1rem;
  color: #7fdbca;
  letter-spacing: 0.12em;
  animation: line-in 0.6s ease 0.35s both;
}
.enter__line--3 {
  font-size: 1.05rem;
  letter-spacing: 0.2em;
  text-indent: 0.2em;
  animation: line-in 0.5s ease both;
}
.enter__shutter {
  position: absolute;
  left: 0;
  width: 100%;
  height: 50%;
  background: linear-gradient(180deg, #0a0e18, #12182c);
  z-index: 3;
  opacity: 0;
}
.enter__shutter--top {
  top: 0;
  transform: translateY(-100%);
}
.enter__shutter--bottom {
  bottom: 0;
  transform: translateY(100%);
}
.enter--open .enter__shutter--top {
  animation: shutter-close-top 0.7s ease forwards;
}
.enter--open .enter__shutter--bottom {
  animation: shutter-close-bottom 0.7s ease forwards;
}

@keyframes enter-bg-pulse {
  0% {
    opacity: 0.6;
  }
  30% {
    opacity: 1;
  }
  100% {
    opacity: 1;
  }
}
@keyframes emblem-seal {
  0% {
    transform: scale(0.6) rotate(-12deg);
    opacity: 0;
  }
  55% {
    transform: scale(1.08) rotate(4deg);
    opacity: 1;
  }
  100% {
    transform: scale(1) rotate(0);
    opacity: 1;
  }
}
@keyframes ring-expand {
  0% {
    transform: scale(0.3);
    opacity: 0;
  }
  40% {
    opacity: 1;
  }
  100% {
    transform: scale(1.35);
    opacity: 0;
  }
}
@keyframes line-in {
  0% {
    opacity: 0;
    transform: translateY(10px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes mist-sweep {
  0% {
    opacity: 0;
    transform: translateX(-30%);
  }
  30% {
    opacity: 1;
  }
  100% {
    opacity: 0.6;
    transform: translateX(30%);
  }
}
@keyframes shutter-close-top {
  0% {
    opacity: 0;
    transform: translateY(-100%);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes shutter-close-bottom {
  0% {
    opacity: 0;
    transform: translateY(100%);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
