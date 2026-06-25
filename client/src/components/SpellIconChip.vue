<script setup>
import { ref } from 'vue'
import { resolveSpellIcon } from '../utils/gameAssets.js'

const props = defineProps({
  spell: { type: Object, required: true },
  level: { type: Number, default: null },
  showLevel: { type: Boolean, default: false },
  size: { type: String, default: 'md' },
})

const hover = ref(false)

function lines() {
  const sp = props.spell
  const out = []
  if (sp.desc) out.push(sp.desc)
  if (sp.detail?.currentEffect) out.push(sp.detail.currentEffect)
  else if (sp.currentEffect) out.push(sp.currentEffect)
  if (sp.detail?.nextLevelEffect) out.push(`下级：${sp.detail.nextLevelEffect}`)
  else if (sp.nextLevelEffect) out.push(`下级：${sp.nextLevelEffect}`)
  const cost = sp.learnPreview ?? sp.nextUpgradeCost
  if (cost && (cost.contrib || cost.spiritStone)) {
    const p = []
    if (cost.contrib) p.push(`${cost.contrib} 贡献`)
    if (cost.spiritStone) p.push(`${cost.spiritStone} 灵石`)
    out.push(`消耗：${p.join(' · ')}`)
  }
  return out
}
</script>

<template>
  <div
    class="spell-chip"
    :class="[`spell-chip--${size}`, { passive: spell.passive }]"
    @mouseenter="hover = true"
    @mouseleave="hover = false"
  >
    <img class="spell-icon" :src="resolveSpellIcon(spell)" alt="" />
    <span class="spell-name">{{ spell.name }}</span>
    <span v-if="showLevel && level != null" class="spell-lv">Lv.{{ level }}</span>
    <div v-if="hover" class="spell-tip" role="tooltip">
      <p class="tip-title">
        {{ spell.name }}
        <span v-if="spell.passive" class="tag">被动</span>
      </p>
      <p v-for="(ln, i) in lines()" :key="i" class="tip-line">{{ ln }}</p>
    </div>
  </div>
</template>

<style scoped>
.spell-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.55rem;
  background: rgba(15, 22, 40, 0.85);
  border: 1px solid #3a5080;
  border-radius: 8px;
  cursor: default;
}
.spell-chip.passive {
  border-color: rgba(127, 219, 202, 0.45);
}
.spell-chip--sm {
  padding: 0.2rem 0.35rem;
  font-size: 0.78rem;
}
.spell-icon {
  width: 28px;
  height: 28px;
  object-fit: contain;
  flex-shrink: 0;
}
.spell-chip--sm .spell-icon {
  width: 22px;
  height: 22px;
}
.spell-name {
  color: #e8e4d8;
  white-space: nowrap;
}
.spell-lv {
  font-size: 0.75rem;
  color: #c9a227;
}
.spell-tip {
  position: absolute;
  left: 0;
  top: calc(100% + 6px);
  z-index: 200;
  min-width: 200px;
  max-width: 280px;
  padding: 0.55rem 0.7rem;
  background: rgba(12, 16, 32, 0.96);
  border: 1px solid #c9a227;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  pointer-events: none;
}
.tip-title {
  margin: 0 0 0.35rem;
  color: #f0e6c8;
  font-weight: 600;
}
.tag {
  margin-left: 0.35rem;
  font-size: 0.72rem;
  color: #7fdbca;
  font-weight: normal;
}
.tip-line {
  margin: 0.2rem 0;
  font-size: 0.8rem;
  color: #b8c4d8;
  line-height: 1.4;
}
</style>
