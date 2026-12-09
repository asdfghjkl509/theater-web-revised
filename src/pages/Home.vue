<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { go, replace, backTo, route } from '../router';
import LightButton from '../components/LightButton.vue';

const host = ref();
const dialog = ref();
const finished = computed(() => route.value.name === 'home' && route.value.path !== '/');
const failed = ref(false);
const panel = computed(() => ['/venues', '/music'].includes(route.value.path) ? route.value.path.slice(1) : '');
let arrival, disposed = false;

async function startArrival() {
  try {
    const { createArrival } = await import('../arrival');
    if (disposed) return;
    arrival = createArrival(host.value, {
      reduced: finished.value || matchMedia('(prefers-reduced-motion: reduce)').matches,
      onArrival: () => { if (!finished.value) replace('/experiences'); },
      onError: handleError,
    });
  } catch (error) {
    handleError(error);
  }
}
function handleError(error) {
  if (disposed) return;
  console.error(error);
  failed.value = true;
  if (!finished.value) replace('/experiences');
}
function skip() {
  if (!finished.value) replace('/experiences');
  arrival?.skip();
}
function openPanel(name) {
  go('/' + name);
}
function enter(path) {
  go(path, { grandEntrance: path === '/hall' });
}

function syncPanel() {
  if (panel.value && !dialog.value.open) dialog.value.showModal();
  if (!panel.value && dialog.value.open) dialog.value.close();
}

onMounted(startArrival);
onMounted(syncPanel);
watch(panel, syncPanel, { flush: 'post' });
onBeforeUnmount(() => { disposed = true; arrival?.dispose(); });
</script>

<template>
  <section class="arrival" :data-phase="finished ? 'seated' : 'flight'">
    <div ref="host" class="view" aria-label="大剧场入场镜头" />
    <div class="dim" aria-hidden="true" />
    <p v-if="failed" class="status">剧场镜头加载失败，仍可选择下方功能。</p>
    <LightButton v-if="!finished" class="skip-arrival" variant="quiet" @click="skip">跳过入场</LightButton>
    <LightButton v-else class="back-opening" variant="quiet" @click="backTo('/')">返回开场</LightButton>

    <nav v-if="finished" class="choices" aria-label="沉浸体验">
      <button class="choice" type="button" @click="go('/shop')">
        <strong>戏剧舞台沉浸馆</strong>
        <span>辛吉路的画材店</span>
      </button>
      <button class="choice" type="button" @click="openPanel('music')">
        <strong>音乐声场沉浸馆</strong>
        <span>浏览音乐体验</span>
      </button>
      <button class="choice" type="button" @click="openPanel('venues')">
        <strong>与一场好戏相遇</strong>
        <span>选择剧场并入席</span>
      </button>
    </nav>

    <dialog ref="dialog" class="selection" aria-labelledby="selection-title" @click.self="backTo('/experiences')" @cancel.prevent="backTo('/experiences')">
      <div class="selection-content">
        <button type="button" class="close-dialog" @click="backTo('/experiences')">返回</button>
        <h1 id="selection-title">{{ panel === 'venues' ? '与一场好戏相遇' : '音乐声场沉浸馆' }}</h1>
        <div v-if="panel === 'venues'" class="venues">
          <button class="choice" type="button" @click="enter('/hall')"><strong>大剧场</strong><span>选择我的席位 ↗</span></button>
          <button class="choice" type="button" @click="enter('/shop/admission')"><strong>小剧场</strong><span>选择我的席位 ↗</span></button>
          <button class="choice" type="button" @click="enter('/watch')"><strong>多人实时 AI 导赏</strong><span>创建或加入共赏房间 ↗</span></button>
        </div>
        <p v-else>音乐作品库筹备中。</p>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.arrival { position: fixed; inset: 0; overflow: hidden; background: #0c0b0d; }
.view, .dim { position: absolute; inset: 0; }
.view :deep(canvas) { display: block; }
.dim { pointer-events: none; opacity: 0; background: linear-gradient(180deg, #0b0a0c38, #0b0a0c9c 62%, #0b0a0ce6); transition: opacity .85s ease; }
[data-phase='seated'] .dim { opacity: 1; }
.skip-arrival { position: absolute; right: var(--gutter); bottom: var(--s7); }
.back-opening { position: absolute; right: var(--gutter); top: 64px; }
.status { position: absolute; top: 72px; left: var(--gutter); color: var(--t2); }
.choices { position: absolute; inset: auto var(--gutter) clamp(34px, 13vh, 140px); display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(12px, 2vw, 28px); max-width: 1080px; margin-inline: auto; }
.choice { display: grid; text-align: left; gap: 8px; padding: clamp(18px, 3vw, 33px); border: 1px solid #be9d6d61; background: #171418e0; color: var(--t1); transition: background .2s ease, border-color .2s ease; }
.choice:hover, .choice:focus-visible { background: #2b2325; border-color: var(--brass-400); }
.choice strong { font-family: var(--font-display, serif); font-size: clamp(18px, 2.25vw, 32px); font-weight: 500; }
.choice span { color: var(--brass-400); font-size: var(--fs-sm); }
.choices .choice { animation: arrive .8s both; }
.choices .choice:nth-child(2) { animation-delay: .1s; }
.choices .choice:nth-child(3) { animation-delay: .2s; }
@keyframes arrive { from { transform: translateY(22px); opacity: 0; } }
.selection { width: min(610px, calc(100vw - 32px)); margin: auto; padding: 0; color: var(--t1); border: 1px solid #be9d6d61; background: #151216; }
.selection::backdrop { background: #09080abc; backdrop-filter: blur(7px); }
.selection-content { position: relative; padding: clamp(22px, 4vw, 44px); }
.selection h1 { font-size: clamp(24px, 4vw, 34px); font-weight: 500; margin: 0 30px 24px 0; }
.close-dialog { position: absolute; right: 14px; top: 9px; min-width: 35px; font-size: 25px; }
.venues { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 620px) {
  .choices { grid-template-columns: 1fr; inset-block-end: max(24px, env(safe-area-inset-bottom)); gap: 8px; }
  .choices .choice { grid-template-columns: 1fr auto; align-items: center; padding-block: 14px; }
}
@media (prefers-reduced-motion: reduce) { .choices .choice { animation: none; } .dim { transition: none; } }
</style>
