<script setup>
defineProps({
  variant: { type: String, default: 'ghost' }, // solid | ghost | quiet
  tag: { type: String, default: 'button' },
  disabled: { type: Boolean, default: false },
});
</script>

<template>
  <component
    :is="tag"
    class="btn glow-ring"
    :data-variant="variant"
    :disabled="tag === 'button' ? disabled : undefined"
    :aria-disabled="disabled || undefined"
    v-magnetic="4"
  >
    <span class="label"><slot /></span>
    <span v-if="$slots.trail" class="trail"><slot name="trail" /></span>
  </component>
</template>

<style scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 13px 24px;
  border: 1px solid var(--hair-strong);
  border-radius: 2px;
  font-size: var(--fs-sm);
  letter-spacing: 0.16em;
  color: var(--t1);
  background: color-mix(in srgb, var(--ink-800) 72%, transparent);
  transition:
    background-color var(--d2) var(--e-soft),
    border-color var(--d2) var(--e-soft),
    color var(--d2) var(--e-soft);
}

.btn:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--brass-400) 55%, transparent);
  color: var(--brass-300);
}

.btn[data-variant='solid'] {
  background: var(--brass-400);
  border-color: var(--brass-400);
  color: #22190f;
  font-weight: 600;
}

.btn[data-variant='solid']:hover:not(:disabled) {
  background: var(--brass-300);
  border-color: var(--brass-300);
  color: #22190f;
}

.btn[data-variant='quiet'] {
  background: none;
  border-color: transparent;
  padding-inline: 10px;
  color: var(--t2);
}

.btn[data-variant='quiet']:hover:not(:disabled) {
  color: var(--brass-300);
}

.btn:disabled,
.btn[aria-disabled='true'] {
  opacity: 0.38;
  cursor: default;
  pointer-events: none;
}

.trail {
  font-family: var(--font-num);
  opacity: 0.72;
}
</style>
