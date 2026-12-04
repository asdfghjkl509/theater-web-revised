<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { animateGrandEntrance, entranceAsset, entranceQuote } from '../grandEntrance';

const emit = defineEmits(['complete', 'back']);
defineProps({ backLabel: { type: String, default: '返回剧场选择' } });
const dialog = ref();
const canvas = ref();
const quote = ref();
const stage = ref();
const settled = ref(false);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let stop;
let completed = false;

function complete() {
  if (completed) return;
  completed = true;
  stop?.();
  dialog.value.close();
  dialog.value.inert = true;
  dialog.value.show();
  emit('complete');
}

function motionChanged(event) {
  if (event.matches) complete();
}

function lightStage(spotlight, stageLight, titleLight) {
  const style = dialog.value.style;
  style.setProperty('--spotlight', spotlight);
  style.setProperty('--stage-light', stageLight);
  style.setProperty('--title-light', titleLight);
}

onMounted(() => {
  dialog.value.showModal();
  reducedMotion.addEventListener('change', motionChanged);
  try {
    stop = animateGrandEntrance(canvas.value, quote.value, stage.value, {
      onLighting: lightStage,
      onSettled: () => { settled.value = true; },
      onDone: complete,
    });
  } catch {
    complete();
  }
});

onBeforeUnmount(() => {
  reducedMotion.removeEventListener('change', motionChanged);
  stop?.();
});
</script>

<template>
  <dialog ref="dialog" class="grand-entrance" aria-label="大剧场入场" @cancel.prevent="emit('back')">
    <img ref="stage" class="stage" :src="entranceAsset('stage')" alt="" />
    <img class="stage spotlight" :src="entranceAsset('stage')" alt="" />
    <div class="shade" aria-hidden="true" />
    <img class="calligraphy" :src="entranceAsset('calligraphy')" alt="大状王" />
    <canvas ref="canvas" aria-hidden="true" />
    <p ref="quote" class="quote" :class="{ settled }">{{ entranceQuote }}</p>
    <button class="skip" type="button" @click="complete">跳过动画</button>
    <button class="skip back" type="button" @click="emit('back')">{{ backLabel }}</button>
  </dialog>
</template>

<style scoped>
.grand-entrance {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: hidden;
  z-index: calc(var(--z-curtain) - 1);
  background: #030705;
  color: #f4dbab;
}
.grand-entrance::backdrop { background: #030805; }
.stage, .shade, canvas { position: absolute; pointer-events: none; }
.stage {
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scale(1.06);
  opacity: calc(var(--stage-light, 0) * .76);
  mask-image: linear-gradient(#000 72%, #000b 87%, transparent);
}
.stage.spotlight {
  opacity: calc(var(--spotlight, 0) * (1 - var(--stage-light, 0) * .77));
  mask-image: radial-gradient(ellipse 16% 47% at 50% 47%, #000 34%, #000d 53%, transparent 100%);
}
.shade { inset: 0; background: radial-gradient(ellipse at 53% 60%, transparent 13%, #0307059c 88%); }
.calligraphy {
  position: absolute;
  top: max(clamp(20px, 5vh, 52px), env(safe-area-inset-top));
  left: max(clamp(20px, 4vw, 64px), env(safe-area-inset-left));
  width: auto;
  height: clamp(104px, 32%, 300px);
  max-width: 17vw;
  object-fit: contain;
  object-position: left center;
  filter: drop-shadow(0 7px 26px #020704a0);
  opacity: var(--title-light, 0);
}
canvas { inset: 0; width: 100%; height: 100%; }
.quote {
  position: absolute;
  bottom: 14%;
  left: 50%;
  margin: 0;
  transform: translateX(-50%);
  white-space: pre;
  font-family: 'Songti SC', 'Noto Serif CJK SC', SimSun, serif;
  font-size: clamp(16px, 3.55vw, 52px);
  font-weight: 600;
  letter-spacing: .125em;
  line-height: 1.4;
  color: #ffe5ac;
  opacity: var(--quote-opacity, 0);
  text-shadow: 0 0 18px #edaa4c9c, 0 2px 5px #030805;
}
.quote.settled { opacity: 1; }
.skip {
  position: absolute;
  right: max(18px, env(safe-area-inset-right));
  bottom: max(16px, env(safe-area-inset-bottom));
  padding: 10px 17px;
  border: 1px solid #d7b87865;
  border-radius: 3px;
  background: #0b1510;
  color: #e9d6af;
  font-size: .875rem;
}
.skip:hover, .skip:focus-visible { border-color: #e9d6af; }
.back { right: auto; left: max(18px, env(safe-area-inset-left)); }
@media (orientation: portrait) {
  .stage {
    top: 7.3%;
    height: 74%;
    mask-image: linear-gradient(transparent, #000 15%, #000 78%, transparent);
  }
  .stage.spotlight {
    mask-image: radial-gradient(ellipse 40% 49% at 50% 48%, #000 29%, #000d 52%, transparent 100%);
  }
  .calligraphy { height: clamp(94px, 20%, 184px); }
  .quote {
    bottom: max(12%, calc(env(safe-area-inset-bottom) + 60px));
    font-size: clamp(15px, 5vw, 34px);
  }
}
</style>
