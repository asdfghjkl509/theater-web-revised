<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import LightButton from '../components/LightButton.vue';
import { backTo } from '../router';

const host = ref();
const failed = ref(false);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const returnPath = history.state?.previousPath === '/experiences' ? '/experiences' : '/';
let arrival;
let disposed = false;
let leaving = false;

function returnToShows() {
  if (disposed || leaving) return;
  leaving = true;
  backTo(returnPath);
}

function handleError(error) {
  if (disposed || leaving) return;
  console.error(error);
  failed.value = true;
}

onMounted(async () => {
  try {
    const { createArrival } = await import('../arrival');
    if (disposed || leaving) return;
    arrival = createArrival(host.value, {
      reduced,
      onArrival: () => { if (!reduced) returnToShows(); },
      onError: handleError,
    });
  } catch (error) {
    handleError(error);
  }
});

onBeforeUnmount(() => {
  disposed = true;
  arrival?.dispose();
});
</script>

<template>
  <section class="opening-film" data-venue="grand" aria-label="剧场开场动画">
    <div ref="host" class="view" role="img" aria-label="大剧场入场镜头" />
    <p v-if="failed" class="status" role="status">开场动画加载失败，可以继续选择剧目。</p>
    <LightButton class="skip" variant="quiet" @click="returnToShows">
      {{ failed || reduced ? '进入剧目选择' : '跳过入场' }}
    </LightButton>
  </section>
</template>

<style scoped>
.opening-film {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #0c0b0d;
}
.view { position: absolute; inset: 0; }
.status {
  position: absolute;
  inset: auto var(--gutter) calc(max(var(--s5), env(safe-area-inset-bottom)) + 44px);
  text-align: right;
}
.skip {
  position: absolute;
  right: max(var(--gutter), env(safe-area-inset-right));
  bottom: max(var(--s5), env(safe-area-inset-bottom));
}
</style>
