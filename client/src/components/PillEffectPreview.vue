<script setup>
import ItemIcon from './ItemIcon.vue'

defineProps({
  show: Boolean,
  loading: Boolean,
  preview: { type: Object, default: null },
  error: { type: String, default: '' },
})

defineEmits(['close', 'confirm'])
</script>

<template>
  <Transition name="fade">
    <div v-if="show" class="backdrop" @click.self="$emit('close')">
      <div class="panel" role="dialog" aria-labelledby="preview-title">
        <header>
          <h3 id="preview-title">丹药效果预览</h3>
          <button type="button" class="x" aria-label="关闭" @click="$emit('close')">×</button>
        </header>

        <p v-if="loading" class="muted">正在推演药效…</p>
        <p v-else-if="error" class="err">{{ error }}</p>

        <template v-else-if="preview">
          <div class="pill-head">
            <ItemIcon :item="preview.item" :rarity="preview.item.rarity" size="md" />
            <span class="name">{{ preview.item.name }}</span>
            <span class="tag" :class="preview.item.rarity">{{ preview.item.rarity }}</span>
            <span v-if="preview.item.isWaste" class="waste">废丹</span>
          </div>
          <p class="realm-hint">
            境界要求：{{ preview.pill.minRealm || '无' }}
            <span class="sep">·</span>
            当前：{{ preview.cultivationSnapshot.realmName }} 第
            {{ preview.cultivationSnapshot.layer }} 层
          </p>

          <ul v-if="preview.effects.length" class="effects">
            <li v-for="(e, i) in preview.effects" :key="i">
              {{ e.text }}
              <small v-if="e.sub">{{ e.sub }}</small>
            </li>
          </ul>
          <p v-else class="muted">无可用效果</p>

          <ul v-if="preview.craftBonusLines?.length" class="craft-bonus">
            <li v-for="(line, i) in preview.craftBonusLines" :key="'cb' + i">
              {{ line.text }}
              <small v-if="line.sub">{{ line.sub }}</small>
            </li>
          </ul>

          <ul v-if="preview.warnings.length" class="warnings">
            <li v-for="(w, i) in preview.warnings" :key="i">{{ w }}</li>
          </ul>

          <footer>
            <button type="button" class="ghost" @click="$emit('close')">取消</button>
            <button
              type="button"
              class="primary"
              :disabled="!preview.canConsume"
              @click="$emit('confirm')"
            >
              确认服用
            </button>
          </footer>
        </template>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}
.panel {
  width: 100%;
  max-width: 400px;
  background: #16213e;
  border: 1px solid #2a3f5f;
  border-radius: 12px;
  padding: 1.25rem;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}
header h3 {
  margin: 0;
  font-size: 1rem;
  color: #c9a227;
}
.x {
  background: none;
  border: none;
  color: #888;
  font-size: 1.5rem;
  line-height: 1;
  cursor: pointer;
}
.pill-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 0.35rem;
}
.name {
  font-size: 1.1rem;
  color: #e8e8e8;
}
.tag {
  font-size: 0.75rem;
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
  background: #2a3f5f;
  color: #aaa;
}
.tag.珍品 {
  color: #5b9bd5;
}
.tag.稀有 {
  color: #9b59b6;
}
.tag.传说 {
  color: #e67e22;
}
.waste {
  font-size: 0.75rem;
  color: #888;
}
.realm-hint {
  font-size: 0.85rem;
  color: #888;
  margin: 0 0 1rem;
}
.sep {
  margin: 0 0.25rem;
}
.effects {
  list-style: none;
  padding: 0;
  margin: 0 0 1rem;
}
.effects li {
  padding: 0.4rem 0;
  border-bottom: 1px solid #2a3f5f;
  color: #e8e8e8;
  font-size: 0.9rem;
}
.effects small {
  display: block;
  color: #666;
  font-size: 0.8rem;
}
.craft-bonus {
  list-style: none;
  padding: 0.5rem 0.75rem;
  margin: 0 0 1rem;
  background: rgba(127, 219, 202, 0.08);
  border-radius: 6px;
  border-left: 3px solid #7fdbca;
}
.craft-bonus li {
  color: #9fd;
  font-size: 0.85rem;
  padding: 0.25rem 0;
}
.craft-bonus small {
  display: block;
  color: #6a9;
  font-size: 0.75rem;
}
.warnings {
  list-style: none;
  padding: 0.5rem 0.75rem;
  margin: 0 0 1rem;
  background: rgba(255, 107, 107, 0.1);
  border-radius: 6px;
}
.warnings li {
  color: #f88;
  font-size: 0.85rem;
}
footer {
  display: flex;
  gap: 0.75rem;
  justify-content: flex-end;
}
.ghost,
.primary {
  padding: 0.45rem 1rem;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
}
.ghost {
  background: transparent;
  color: #aaa;
  border: 1px solid #2a3f5f;
}
.primary {
  background: #c9a227;
  color: #1a1a1a;
  font-weight: 600;
}
.primary:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.muted {
  color: #666;
}
.err {
  color: #f66;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
