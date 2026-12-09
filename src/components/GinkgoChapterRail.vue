<script setup>
defineProps({ sections: Array, selected: Number, reduced: Boolean });
const emit = defineEmits(['select']);
const turns = [30, 43, 25, 41, 26, 43, 30];
const poses = [
  { turn: -19, tilt: -8, pitch: 12, sway: -1 },
  { turn: 36, tilt: 25, pitch: -20, sway: 1 },
  { turn: -48, tilt: -34, pitch: 27, sway: -1 },
  { turn: 12, tilt: 54, pitch: 8, sway: 1 },
  { turn: 66, tilt: -18, pitch: -32, sway: 1 },
  { turn: -29, tilt: -49, pitch: 28, sway: -1 },
  { turn: 3, tilt: 12, pitch: -7, sway: 1 },
];
const heightAt = (index) => 8 + index * 84 / (turns.length - 1);
const wave = turns.slice(1).reduce((path, x, index) => {
  const middle = (heightAt(index) + heightAt(index + 1)) / 2;
  return `${path} C ${turns[index]} ${middle}, ${x} ${middle}, ${x} ${heightAt(index + 1)}`;
}, 'M 30 8');

</script>

<template>
  <nav class="ginkgo-rail" aria-label="画材店导赏章节" :data-reduced="reduced">
    <svg class="wave" viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true">
      <path :d="wave" vector-effect="non-scaling-stroke" />
    </svg>
    <button v-for="(chapter, index) in sections" :key="chapter.id" class="chapter-stop stage-feedback" type="button"
      :style="{ top: heightAt(index) + '%', '--stop-x': turns[index] + 'px' }"
      :aria-label="chapter.title" :title="chapter.title" :aria-current="index === selected ? 'step' : undefined"
      @click="emit('select', index)">
      <span class="dot" aria-hidden="true"></span>
      <span class="stop-label">{{ chapter.shortTitle || chapter.title }}</span>
      <span class="stop-number" aria-hidden="true">{{ index ? index : '序' }}</span>
      <span v-if="index === selected" class="leaf-anchor" aria-hidden="true" :style="{
        '--turn': poses[index].turn + 'deg', '--tilt': poses[index].tilt + 'deg',
        '--pitch': poses[index].pitch + 'deg', '--sway': poses[index].sway,
      }">
        <img class="leaf" src="/assets/shop/guide-ginkgo.png" alt="" draggable="false">
      </span>
    </button>
  </nav>
</template>

<style scoped>
.ginkgo-rail { position: relative; height: 100%; max-height: 520px; min-height: 0; }
.wave { position: absolute; inset: 0 auto 0 0; width: 64px; height: 100%; fill: none; stroke: #edc17ed9; stroke-width: 2; stroke-dasharray: 3 6; stroke-linecap: round; pointer-events: none; }
.chapter-stop { position: absolute; inset-inline: 0; transform: translateY(-50%); min-height: 40px; display: flex; align-items: center; text-align: start; color: #f3e4ca; border-radius: 6px; }
.dot { position: absolute; left: var(--stop-x); top: 50%; transform: translate(-50%, -50%); width: 8px; height: 8px; border: 1px solid #f6cf8a; border-radius: 50%; background: #573f2d; }
.stop-label { margin-left: 64px; padding: 3px 6px; border-radius: 4px; background: #1e1714e0; font-size: 13px; }
.chapter-stop:is(:hover, [aria-current]) .stop-label { color: #ffda91; }
.chapter-stop[aria-current] .dot { box-shadow: 0 0 12px 4px #ecaa5670; }
.stop-number { display: none; }
.chapter-stop[aria-current] { z-index: 1; }
.leaf-anchor { position: absolute; left: var(--stop-x); top: 50%; width: 37px; height: 46px; transform: translate(-50%, -92%); pointer-events: none; }
.leaf { display: block; width: 100%; height: 100%; object-fit: contain; transform-origin: 50% 92%; transform: perspective(120px) rotateZ(var(--turn)) rotateY(var(--tilt)) rotateX(var(--pitch)); filter: drop-shadow(0 2px 3px #120800b3); }
.ginkgo-rail[data-reduced='false'] .leaf { animation: leaf-fall .72s ease-out; }
@keyframes leaf-fall {
  0% { opacity: 0; transform: translate(calc(7px * var(--sway)), -18px) perspective(120px) rotateZ(calc(var(--turn) - 25deg)) rotateY(58deg) rotateX(24deg); }
  28% { opacity: 1; transform: translate(calc(-9px * var(--sway)), -13px) perspective(120px) rotateZ(calc(var(--turn) + 20deg)) rotateY(-26deg) rotateX(-20deg); }
  64% { transform: translate(calc(5px * var(--sway)), -5px) perspective(120px) rotateZ(calc(var(--turn) - 12deg)) rotateY(26deg) rotateX(12deg); }
  90% { transform: perspective(120px) rotateZ(calc(var(--turn) + 10deg)) rotateY(var(--tilt)) rotateX(var(--pitch)); }
  100% { transform: perspective(120px) rotateZ(var(--turn)) rotateY(var(--tilt)) rotateX(var(--pitch)); }
}
@media (max-width: 650px) {
  .stop-label { display: none; }
  .stop-number { display: block; margin-left: 53px; color: #ffdea3; font-size: 12px; text-shadow: 0 1px 4px #000, 0 1px 6px #000; }
  .leaf-anchor { width: 31px; height: 39px; }
}
@media (max-height: 480px) { .chapter-stop { min-height: 28px; } }
</style>
