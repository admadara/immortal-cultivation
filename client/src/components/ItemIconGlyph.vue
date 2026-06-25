<script setup>
defineProps({
  iconKind: { type: String, required: true },
})
</script>

<template>
  <svg class="glyph" viewBox="0 0 64 64" aria-hidden="true">
    <g v-if="iconKind === 'herb-金'" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M32 12v8M28 16h8" stroke-linecap="round" />
      <path d="M32 20c-8 4-14 12-14 22a14 14 0 0 0 28 0c0-10-6-18-14-22z" fill="currentColor" fill-opacity="0.15" />
      <circle cx="32" cy="38" r="6" fill="currentColor" fill-opacity="0.35" />
    </g>
    <g v-else-if="iconKind === 'herb-木'" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M32 48V28" stroke-linecap="round" />
      <path d="M32 28c-10-6-16 2-10 12 4-6 10-8 10-12" fill="currentColor" fill-opacity="0.2" />
      <path d="M32 28c10-6 16 2 10 12-4-6-10-8-10-12" fill="currentColor" fill-opacity="0.15" />
    </g>
    <g v-else-if="iconKind === 'herb-水'" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M32 14c-6 10-6 16 0 22s6 12 0 22" stroke-linecap="round" />
      <ellipse cx="32" cy="40" rx="10" ry="6" fill="currentColor" fill-opacity="0.2" />
    </g>
    <g v-else-if="iconKind === 'herb-火'" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M32 46c-8-6-4-18 0-24 4 6 8 18 0 24z" fill="currentColor" fill-opacity="0.25" />
      <path d="M32 46c-4-3-2-10 0-14 2 4 4 11 0 14z" fill="currentColor" fill-opacity="0.5" />
    </g>
    <g v-else-if="iconKind === 'herb-土'" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M20 44h24l-4-20H24z" fill="currentColor" fill-opacity="0.2" />
      <path d="M26 32h12M28 26h8" stroke-linecap="round" opacity="0.6" />
    </g>
    <g v-else-if="iconKind === 'herb-阴'" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="32" cy="34" r="14" fill="currentColor" fill-opacity="0.12" />
      <path d="M32 18a16 16 0 1 0 0 32" fill="currentColor" fill-opacity="0.35" />
    </g>
    <g v-else-if="iconKind === 'herb-阳'" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="32" cy="32" r="12" fill="currentColor" fill-opacity="0.2" />
      <circle cx="32" cy="32" r="5" fill="currentColor" fill-opacity="0.5" />
      <path d="M32 14v6M32 44v6M14 32h6M44 32h6" stroke-linecap="round" />
    </g>
    <g v-else-if="iconKind === 'herb' || iconKind.startsWith('herb-')" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M32 48V26M32 26c-8-4-12 4-6 10M32 26c8-4 12 4 6 10" stroke-linecap="round" />
      <ellipse cx="32" cy="22" rx="8" ry="5" fill="currentColor" fill-opacity="0.2" />
    </g>
    <g v-else-if="iconKind === 'cauldron'" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M18 28h28l-3-10H21z" fill="currentColor" fill-opacity="0.2" />
      <ellipse cx="32" cy="28" rx="14" ry="4" />
      <path d="M22 32v10c0 6 4 10 10 10s10-4 10-10V32" fill="currentColor" fill-opacity="0.12" />
      <path d="M26 18h12" stroke-linecap="round" opacity="0.5" />
    </g>
    <g v-else-if="iconKind === 'fire'" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M32 50c-10-8-6-26 0-34 6 8 10 26 0 34z" fill="currentColor" fill-opacity="0.3" />
      <path d="M32 50c-5-4-3-14 0-18 3 4 5 14 0 18z" fill="currentColor" fill-opacity="0.55" />
      <ellipse cx="32" cy="52" rx="12" ry="3" fill="currentColor" fill-opacity="0.15" />
    </g>
    <g v-else-if="iconKind === 'recipe'" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M22 16h20l4 6v28H18V22z" fill="currentColor" fill-opacity="0.18" />
      <path d="M22 16v6h20" />
      <path d="M26 30h12M26 36h10M26 42h8" stroke-linecap="round" opacity="0.7" />
      <circle cx="44" cy="44" r="8" fill="currentColor" fill-opacity="0.35" />
    </g>
    <g v-else-if="iconKind === 'pill'" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="32" cy="34" r="16" fill="currentColor" fill-opacity="0.25" />
      <path d="M32 18a16 16 0 0 1 0 32" fill="currentColor" fill-opacity="0.45" />
      <ellipse cx="32" cy="34" rx="16" ry="6" opacity="0.35" />
    </g>
    <g v-else-if="iconKind === 'pill-waste'" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="32" cy="34" r="14" fill="currentColor" fill-opacity="0.1" stroke-dasharray="4 3" />
      <path d="M26 28l12 12M38 28L26 40" stroke-linecap="round" />
    </g>
    <g v-else fill="none" stroke="currentColor" stroke-width="2" opacity="0.5">
      <rect x="20" y="20" width="24" height="24" rx="4" />
      <path d="M28 32h8" stroke-linecap="round" />
    </g>
  </svg>
</template>

<style scoped>
.glyph {
  width: 72%;
  height: 72%;
  display: block;
}
</style>
