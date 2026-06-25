<script setup>
defineProps({
  cellClass: { type: String, default: '' },
  detail: { type: Object, required: true },
  displayRarity: { type: String, default: '' },
})
</script>

<template>
  <div class="detail-card" :class="cellClass">
    <slot name="detail">
      <header class="detail-head">
        <h4 class="detail-name">{{ detail.name }}</h4>
        <span class="detail-rarity">{{ displayRarity }}</span>
      </header>
      <dl v-if="detail.lines?.length" class="detail-lines">
        <div v-for="(line, i) in detail.lines" :key="i" class="detail-line">
          <dt v-if="line.k">{{ line.k }}</dt>
          <dd
            :class="{
              accent: line.accent,
              gold: line.gold,
              muted: line.muted,
              warn: line.warn,
              'no-label': !line.k,
            }"
          >
            {{ line.v }}
          </dd>
        </div>
      </dl>
    </slot>
    <div v-if="$slots.actions" class="detail-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.detail-card {
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  border: 2px solid transparent;
  background: linear-gradient(160deg, #1e2438 0%, #12182a 100%);
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(255, 255, 255, 0.06);
  text-align: left;
}

.detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.detail-name {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: #f0f0f0;
  line-height: 1.3;
}

.detail-rarity {
  flex-shrink: 0;
  font-size: 0.7rem;
  padding: 0.12rem 0.4rem;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.35);
  color: #c9a227;
  font-weight: 600;
}

.detail-lines {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.2rem 0.6rem;
  margin: 0;
  font-size: 0.8rem;
}

.detail-line {
  display: contents;
}

.detail-lines dt {
  color: rgba(255, 255, 255, 0.45);
  margin: 0;
}

.detail-lines dd {
  margin: 0;
  color: rgba(255, 255, 255, 0.85);
  line-height: 1.35;
}

.detail-lines dd.accent {
  color: #7fdbca;
}

.detail-lines dd.gold {
  color: #c9a227;
  font-weight: 600;
}

.detail-lines dd.muted {
  color: #888;
  font-size: 0.75rem;
}

.detail-lines dd.warn {
  color: #f88;
}

.detail-lines dd.no-label {
  grid-column: 1 / -1;
}

.detail-actions {
  margin-top: 0.65rem;
  padding-top: 0.5rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.detail-actions :deep(button) {
  width: 100%;
  padding: 0.4rem 0.6rem;
  border: none;
  border-radius: 6px;
  background: #3d5a80;
  color: #fff;
  cursor: pointer;
  font-size: 0.85rem;
}

.detail-actions :deep(button:hover) {
  background: #4d6a90;
}

.r-normal {
  border-color: #6a6a75;
}
.r-fine {
  border-color: #5b9bd5;
}
.r-rare {
  border-color: #9b59b6;
}
.r-legend {
  border-color: #e67e22;
}
.r-myth {
  border-color: #ff6b6b;
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.45),
    0 0 12px rgba(255, 107, 107, 0.2);
}
</style>
