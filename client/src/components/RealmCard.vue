<script setup>
import { ref, computed, watch } from 'vue'
import { resolveRealmBanner } from '../utils/gameAssets.js'
const props = defineProps({
  realm: { type: Object, required: true },
  exploring: { type: Boolean, default: false },
})

const emit = defineEmits(['explore'])

const bannerUrl = computed(() => resolveRealmBanner(props.realm.id))
const bannerOk = ref(!!bannerUrl.value)

watch(bannerUrl, (u) => {
  bannerOk.value = !!u
})

function onBannerError() {
  bannerOk.value = false
}
</script>

<template>
  <article class="realm-card" :class="{ locked: !realm.canEnter, 'has-banner': bannerOk }">
    <div
      v-if="bannerOk"
      class="realm-banner"
      :style="{ backgroundImage: `url(${bannerUrl})` }"
      aria-hidden="true"
    >
      <img :src="bannerUrl" alt="" class="banner-probe" @error="onBannerError" />
    </div>
    <div class="realm-overlay" />
    <div class="realm-body">
      <header>
        <h3>{{ realm.name }}</h3>
        <span class="cost">{{ realm.staminaCost }} 体力</span>
      </header>
      <p v-if="realm.desc" class="desc">{{ realm.desc }}</p>
      <p class="meta">
        需 {{ realm.minPlayerRealm }} · 灵石 {{ realm.spiritStoneRange.min }}～{{
          realm.spiritStoneRange.max
        }}
      </p>
      <p class="meta">
        材料池 {{ realm.lootPoolSize }} 种 · 掉落 {{ realm.lootRolls.min }}～{{ realm.lootRolls.max }} 件
      </p>
      <button
        type="button"
        :disabled="!realm.canEnter || exploring"
        @click="emit('explore', realm.id)"
      >
        {{ exploring ? '进入中…' : realm.canEnter ? '探索' : '境界不足' }}
      </button>
    </div>
  </article>
</template>

<style scoped>
.realm-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 220px;
  background: #16213e;
  border-radius: 10px;
  border: 1px solid #2a3f5f;
  overflow: hidden;
}
.realm-card.locked {
  opacity: 0.65;
}
.realm-banner {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center 30%;
  filter: saturate(1.05);
}
.banner-probe {
  position: absolute;
  width: 0;
  height: 0;
  opacity: 0;
  pointer-events: none;
}
.realm-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(15, 15, 26, 0.35) 0%,
    rgba(22, 33, 62, 0.88) 55%,
    rgba(22, 33, 62, 0.96) 100%
  );
  pointer-events: none;
}
.realm-body {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 1rem;
  min-height: 220px;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 0.5rem;
}
header h3 {
  margin: 0;
  font-size: 1.05rem;
  color: #f0e6c8;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
}
.cost {
  font-size: 0.8rem;
  color: #7fdbca;
  white-space: nowrap;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}
.desc {
  font-size: 0.85rem;
  color: #bbb;
  margin: 0 0 0.5rem;
  line-height: 1.4;
}
.meta {
  font-size: 0.8rem;
  color: #888;
  margin: 0.2rem 0;
}
.realm-body button {
  margin-top: auto;
  width: 100%;
  min-height: 2.25rem;
  padding: 0.45rem;
  border: none;
  border-radius: 6px;
  background: #3d5a80;
  color: #fff;
  cursor: pointer;
}
.realm-body button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.realm-card.has-banner header h3 {
  color: #ffe8a8;
}
</style>
