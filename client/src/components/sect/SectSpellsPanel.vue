<script setup>
import SpellIconChip from '../SpellIconChip.vue'

const props = defineProps({
  spellCatalog: { type: Array, default: () => [] },
  learned: { type: Array, default: () => [] },
  maxLevel: { type: Number, default: 10 },
})

const emit = defineEmits(['learn', 'upgrade'])

function learnedRow(spellId) {
  return props.learned.find((s) => s.spellId === spellId)
}

function costLabel(cost) {
  if (!cost) return '—'
  const parts = []
  if (cost.contrib) parts.push(`${cost.contrib} 贡献`)
  if (cost.spiritStone) parts.push(`${cost.spiritStone} 灵石`)
  return parts.join(' · ') || '免费'
}

function catalogEntry(sp) {
  const row = learnedRow(sp.id)
  return {
    ...sp,
    detail: row
      ? {
          currentEffect: row.currentEffect ?? sp.detail?.currentEffect,
          nextLevelEffect: row.nextLevelEffect ?? sp.detail?.nextLevelEffect,
          desc: sp.desc,
        }
      : sp.learnDetail ?? sp.detail,
    learnPreview: sp.learnPreview,
    nextUpgradeCost: row?.nextUpgradeCost,
  }
}
</script>

<template>
  <div class="sect-panel">
    <p class="hint">
      术法仅消耗<strong>宗门贡献</strong>（及少量灵石）· 最高 Lv.{{ maxLevel }} · 悬停图标查看详情与下级效果
    </p>
    <div class="spell-grid">
      <div v-for="sp in spellCatalog" :key="sp.id" class="spell-card">
        <SpellIconChip
          :spell="catalogEntry(sp)"
          :level="learnedRow(sp.id)?.level"
          :show-level="!!learnedRow(sp.id)"
        />
        <div class="spell-actions">
          <button
            v-if="!learnedRow(sp.id)"
            type="button"
            class="btn learn"
            @click="emit('learn', sp.id)"
          >
            学习 {{ costLabel(sp.learnPreview) }}
          </button>
          <button
            v-else-if="learnedRow(sp.id).level < (sp.maxLevel ?? maxLevel)"
            type="button"
            class="btn upgrade"
            @click="emit('upgrade', sp.id)"
          >
            升级 Lv.{{ learnedRow(sp.id).nextLevel }}
            {{ costLabel(learnedRow(sp.id).nextUpgradeCost) }}
          </button>
          <span v-else class="owned">已满级</span>
        </div>
        <p class="desc">{{ sp.desc }}</p>
        <p v-if="sp.learnDetail?.currentEffect && !learnedRow(sp.id)" class="preview muted">
          {{ sp.learnDetail.currentEffect }}
        </p>
        <p v-if="learnedRow(sp.id)?.currentEffect" class="preview">
          {{ learnedRow(sp.id).currentEffect }}
        </p>
        <p v-if="learnedRow(sp.id)?.nextLevelEffect" class="preview next">
          下级：{{ learnedRow(sp.id).nextLevelEffect }}
        </p>
      </div>
    </div>
    <p v-if="!spellCatalog.length" class="muted">暂无术法目录</p>
  </div>
</template>

<style scoped>
.hint {
  font-size: 0.82rem;
  color: #888;
  margin: 0 0 0.75rem;
  line-height: 1.45;
}
.spell-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 0.75rem;
}
.spell-card {
  padding: 0.65rem;
  background: rgba(15, 22, 40, 0.6);
  border: 1px solid #2a3f5f;
  border-radius: 10px;
}
.spell-actions {
  margin-top: 0.5rem;
}
.btn {
  padding: 0.35rem 0.65rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.82rem;
}
.btn.learn {
  background: #3d5a80;
  color: #fff;
}
.btn.upgrade {
  background: #c9a227;
  color: #1a1a1a;
}
.owned {
  font-size: 0.82rem;
  color: #7fdbca;
}
.desc {
  margin: 0.4rem 0 0;
  font-size: 0.8rem;
  color: #aaa;
  line-height: 1.4;
}
.preview {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  color: #9fd;
}
.preview.next {
  color: #c9a227;
}
.muted {
  color: #666;
}
</style>
