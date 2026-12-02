<script setup>
// 全站统一的标题范式：中文主标 + Georgia 斜体英文副标 + 发丝线。
// 这一对是识别度所在，不要单独使用其中一半。
defineProps({
  title: { type: String, required: true },
  latin: { type: String, default: '' },
  align: { type: String, default: 'spread' }, // spread | stack | center
});
</script>

<template>
  <div class="head" :data-align="align">
    <h2 class="t-d2">{{ title }}</h2>
    <em v-if="latin" class="t-latin" lang="en">{{ latin }}</em>
    <slot />
  </div>
</template>

<style scoped>
.head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--s5);
  padding-bottom: var(--s4);
  border-bottom: 1px solid var(--hair);
}

.head[data-align='stack'] {
  flex-direction: column;
  align-items: flex-start;
  gap: var(--s2);
}

.head[data-align='center'] {
  flex-direction: column;
  align-items: center;
  gap: var(--s2);
  border-bottom: 0;
  text-align: center;
}

h2 {
  margin: 0;
}

@media (max-width: 560px) {
  .head {
    flex-direction: column;
    align-items: flex-start;
    gap: var(--s2);
  }
}
</style>
