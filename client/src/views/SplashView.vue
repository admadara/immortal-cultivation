<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { getToken } from '../api/client.js'
import { AUTH_ASSETS } from '../utils/authAssets.js'
import { useGameBgm } from '../composables/useGameBgm.js'

const router = useRouter()
const bgm = useGameBgm()
const leaving = ref(false)

function continueGame() {
  if (leaving.value) return
  leaving.value = true
  bgm.unlockAndPlay('login')
  const target = getToken() ? '/world' : '/login'
  setTimeout(() => {
    router.push(target)
  }, 480)
}
</script>

<template>
  <div class="splash" :class="{ 'splash--out': leaving }">
    <div
      class="splash__bg"
      :style="{ backgroundImage: `url(${AUTH_ASSETS.splashBg})` }"
    />
    <div class="splash__veil" />

    <div class="splash__content">
      <img class="splash__emblem" :src="AUTH_ASSETS.logoEmblem" alt="" />
      <img class="splash__card" :src="AUTH_ASSETS.splashCard" alt="修仙炼丹" />

      <p class="splash__hint">天地灵气汇聚，仙府已候多时</p>
      <p class="splash__audio-note">点击进入后将开启背景音乐</p>

      <button type="button" class="splash__cta" @click="continueGame">
        踏入仙途
      </button>
    </div>
  </div>
</template>

<style scoped>
.splash {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  transition: opacity 0.5s ease;
}
.splash--out {
  opacity: 0;
  pointer-events: none;
}
.splash__bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center 35%;
  transform: scale(1.02);
  animation: splash-pan 24s ease-in-out infinite alternate;
}
.splash__veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(8, 12, 24, 0.35) 0%,
    rgba(8, 12, 24, 0.55) 45%,
    rgba(8, 12, 24, 0.75) 100%
  );
}
.splash__content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1.5rem;
  max-width: 92vw;
}
.splash__emblem {
  width: min(140px, 28vw);
  height: auto;
  margin-bottom: -2.5rem;
  filter: drop-shadow(0 8px 24px rgba(0, 0, 0, 0.5));
  animation: emblem-float 4s ease-in-out infinite;
}
.splash__card {
  width: min(520px, 92vw);
  height: auto;
  margin-bottom: 1.25rem;
}
.splash__hint {
  margin: 0 0 0.35rem;
  font-size: 1rem;
  color: #d8e8f0;
  letter-spacing: 0.2em;
  text-indent: 0.2em;
}
.splash__audio-note {
  margin: 0 0 1.25rem;
  font-size: 0.78rem;
  color: #7fdbca;
  opacity: 0.85;
}
.splash__cta {
  padding: 0.75rem 2.8rem;
  border: 2px solid #c9a227;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(201, 162, 39, 0.35), rgba(139, 105, 20, 0.5));
  color: #f0e6c8;
  font-size: 1.1rem;
  font-weight: 600;
  letter-spacing: 0.35em;
  text-indent: 0.35em;
  cursor: pointer;
  box-shadow: 0 0 28px rgba(201, 162, 39, 0.25);
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease,
    background 0.2s ease;
}
.splash__cta:hover {
  transform: translateY(-2px);
  box-shadow: 0 0 36px rgba(201, 162, 39, 0.45);
  background: linear-gradient(180deg, rgba(201, 162, 39, 0.5), rgba(139, 105, 20, 0.65));
}
@keyframes splash-pan {
  0% {
    transform: scale(1.03) translateX(0);
  }
  100% {
    transform: scale(1.06) translateX(-1.5%);
  }
}
@keyframes emblem-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-8px);
  }
}
</style>
