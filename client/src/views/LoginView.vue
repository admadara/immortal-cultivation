<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/user.js'
import { AUTH_ASSETS } from '../utils/authAssets.js'
import { useGameBgm } from '../composables/useGameBgm.js'
import LoginEnterTransition from '../components/LoginEnterTransition.vue'

const router = useRouter()
const user = useUserStore()
const bgm = useGameBgm()
const mode = ref('login')
const username = ref('')
const password = ref('')
const err = ref('')
const busy = ref(false)
const showEnterTransition = ref(false)
const enterUsername = ref('')
const enterIsRegister = ref(false)

async function submit() {
  if (busy.value || showEnterTransition.value) return
  err.value = ''
  busy.value = true
  try {
    if (mode.value === 'register') {
      await user.register(username.value, password.value)
      enterIsRegister.value = true
    } else {
      await user.login(username.value, password.value)
      enterIsRegister.value = false
    }
    enterUsername.value = user.user?.username ?? username.value.trim()
    showEnterTransition.value = true
  } catch (e) {
    const map = {
      USERNAME_TAKEN: '用户名已被占用',
      PASSWORD_TOO_SHORT: '密码至少 6 位',
      INVALID_CREDENTIALS: '用户名或密码错误',
      INVALID_USERNAME: '用户名需 3～32 字',
      USERNAME_PASSWORD_REQUIRED: '请填写道号与密码',
    }
    err.value = map[e.message] || e.message
    busy.value = false
  }
}

function onEnterFinished() {
  showEnterTransition.value = false
  bgm.setRoute('shop')
  router.push('/world')
}

</script>

<template>
  <div class="login-page" :class="{ 'login-page--leaving': showEnterTransition }">
    <div
      class="login-page__bg"
      :style="{ backgroundImage: `url(${AUTH_ASSETS.loginBg})` }"
    />
    <div class="login-page__veil" />

    <div class="login-wrap" :class="{ 'login-wrap--out': showEnterTransition }">
      <img class="login-emblem" :src="AUTH_ASSETS.logoEmblem" alt="" />

      <div class="login-panel">
        <img
          class="login-panel__frame"
          :src="AUTH_ASSETS.loginPanel"
          alt=""
          aria-hidden="true"
        />
        <div class="login-panel__body">
          <h1 class="login-title">修仙炼丹</h1>
          <p class="login-sub">丹炉初启 · 百宝待缘</p>

          <div class="tabs">
            <button
              type="button"
              :class="{ on: mode === 'login' }"
              :disabled="busy || showEnterTransition"
              @click="mode = 'login'"
            >
              登录
            </button>
            <button
              type="button"
              :class="{ on: mode === 'register' }"
              :disabled="busy || showEnterTransition"
              @click="mode = 'register'"
            >
              注册
            </button>
          </div>

          <label class="field">
            <span class="field-label">道号</span>
            <input
              v-model="username"
              placeholder="请输入道号"
              maxlength="32"
              autocomplete="username"
              :disabled="busy || showEnterTransition"
            />
          </label>
          <label class="field">
            <span class="field-label">密码</span>
            <input
              v-model="password"
              type="password"
              placeholder="至少 6 位"
              autocomplete="current-password"
              :disabled="busy || showEnterTransition"
              @keyup.enter="submit"
            />
          </label>

          <button type="button" class="primary" :disabled="busy || showEnterTransition" @click="submit">
            {{
              showEnterTransition
                ? '正在入府…'
                : busy
                  ? '请稍候…'
                  : mode === 'register'
                    ? '注册并进入'
                    : '登录仙府'
            }}
          </button>
          <p v-if="err" class="err">{{ err }}</p>
        </div>
      </div>
    </div>

    <LoginEnterTransition
      :show="showEnterTransition"
      :username="enterUsername"
      :is-register="enterIsRegister"
      @finished="onEnterFinished"
    />
  </div>
</template>

<style scoped>
.login-page {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  transition: opacity 0.5s ease;
}
.login-page--leaving {
  opacity: 0.3;
}
.login-page__bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center 40%;
  transition: transform 2.8s ease, filter 2.8s ease;
}
.login-page--leaving .login-page__bg {
  transform: scale(1.08);
  filter: brightness(0.5) blur(2px);
}
.login-page__veil {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    ellipse at 50% 40%,
    rgba(12, 18, 36, 0.2) 0%,
    rgba(8, 12, 24, 0.75) 100%
  );
}
.login-wrap {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  margin: auto;
  padding: clamp(0.75rem, 3vh, 1.5rem) clamp(0.75rem, 4vw, 1.5rem);
  width: min(100%, 520px);
  max-height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  transition:
    opacity 0.45s ease,
    transform 0.55s ease;
}
.login-wrap--out {
  opacity: 0;
  transform: scale(0.92) translateY(16px);
  pointer-events: none;
}
.login-emblem {
  width: clamp(64px, 18vw, 96px);
  height: clamp(64px, 18vw, 96px);
  margin-bottom: clamp(-1rem, -4vw, -1.75rem);
  flex-shrink: 0;
  z-index: 2;
  filter: drop-shadow(0 6px 16px rgba(0, 0, 0, 0.45));
}
.login-panel {
  position: relative;
  width: min(100%, 440px);
  flex-shrink: 0;
}
.login-panel__frame {
  display: block;
  width: 100%;
  height: auto;
  pointer-events: none;
  user-select: none;
}
.login-panel__body {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 18% 11% 12%;
  box-sizing: border-box;
  overflow: hidden;
}
.login-title {
  margin: 0 0 0.2rem;
  text-align: center;
  color: #f0e6c8;
  font-size: clamp(1.25rem, 4.5vw, 1.65rem);
  font-weight: 600;
  letter-spacing: 0.12em;
}
.login-sub {
  margin: 0 0 clamp(0.65rem, 2vh, 1.25rem);
  text-align: center;
  color: #7fdbca;
  font-size: clamp(0.72rem, 2.5vw, 0.82rem);
  letter-spacing: 0.08em;
}
.tabs {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
  justify-content: center;
}
.tabs button {
  flex: 1;
  max-width: 120px;
  padding: 0.45rem 0.75rem;
  border: 1px solid rgba(201, 162, 39, 0.35);
  background: rgba(15, 22, 40, 0.6);
  color: #9aa8c4;
  border-radius: 8px;
  cursor: pointer;
  font-size: 0.9rem;
  transition:
    background 0.2s,
    color 0.2s,
    border-color 0.2s;
}
.tabs button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.tabs button.on {
  background: rgba(201, 162, 39, 0.2);
  color: #f0e6c8;
  border-color: #c9a227;
}
.field {
  display: block;
  margin-bottom: 0.75rem;
}
.field-label {
  display: block;
  margin-bottom: 0.25rem;
  font-size: 0.75rem;
  color: #c9a227;
  letter-spacing: 0.1em;
}
.field input {
  width: 100%;
  padding: 0.6rem 0.75rem;
  border-radius: 8px;
  border: 1px solid rgba(61, 90, 128, 0.8);
  background: rgba(10, 14, 28, 0.75);
  color: #eee;
  box-sizing: border-box;
  font-size: 0.95rem;
}
.field input:disabled {
  opacity: 0.6;
}
.field input:focus {
  outline: none;
  border-color: #c9a227;
  box-shadow: 0 0 0 2px rgba(201, 162, 39, 0.2);
}
.primary {
  width: 100%;
  padding: 0.7rem;
  margin-top: 0.35rem;
  border: none;
  border-radius: 8px;
  background: linear-gradient(180deg, #d4b04a, #9a7a28);
  color: #1a1408;
  font-weight: 700;
  font-size: 1rem;
  letter-spacing: 0.15em;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(201, 162, 39, 0.3);
}
.primary:disabled {
  opacity: 0.65;
  cursor: wait;
}
.primary:hover:not(:disabled) {
  filter: brightness(1.08);
}
.err {
  margin: 0.65rem 0 0;
  text-align: center;
  color: #ff8a8a;
  font-size: 0.85rem;
}

@media (max-height: 560px) {
  .login-wrap {
    padding-top: 0.5rem;
    padding-bottom: 0.5rem;
  }
  .tabs {
    margin-bottom: 0.65rem;
  }
  .field {
    margin-bottom: 0.5rem;
  }
}
</style>
