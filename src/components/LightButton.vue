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
    class="btn stage-button"
    :data-variant="variant"
    :disabled="tag === 'button' ? disabled : undefined"
    :type="tag === 'button' ? 'button' : undefined"
    :aria-disabled="disabled || undefined"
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
  font-size: var(--fs-sm);
  letter-spacing: 0.08em;
}

.btn[data-variant='quiet'] {
  padding: 7px 14px;
}

.trail {
  font-family: var(--font-num);
  opacity: 0.72;
}
</style>
