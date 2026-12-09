<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { entranceAsset } from '../grandEntrance';

const props = defineProps({ work: Object, node: Object, control: Boolean });
const emit = defineEmits(['select']);
const open = ref(false);
const rail = ref(null);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const current = computed(() => props.work.nodes.findIndex(item => item.id === props.node.id));
const points = computed(() => {
  const heights = props.work.venue === 'grand' ? [60, 34, 47, 64, 43, 29, 55] : [51, 33, 62, 45, 57, 31];
  return props.work.nodes.map((_, index) => ({
    x: (index + .5) / props.work.nodes.length * 1000,
    y: heights[index % heights.length],
  }));
});
const wave = computed(() => points.value.reduce((path, point, index) => {
  if (!index) return 'M ' + point.x + ' ' + point.y;
  const previous = points.value[index - 1];
  const middle = (previous.x + point.x) / 2;
  return path + ` C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
}, ''));

function position(point) {
  return { left: point.x / 10 + '%', top: point.y + 'px' };
}

watch(() => props.work.id, () => { open.value = false; });
watch([current, () => props.work.id], async () => {
  await nextTick();
  const viewport = rail.value;
  const stop = viewport?.querySelector('[aria-current="step"]');
  if (!stop) return;
  const bounds = viewport.getBoundingClientRect();
  const marker = stop.getBoundingClientRect();
  if (marker.left < bounds.left || marker.right > bounds.right) {
    viewport.scrollBy({ left: marker.left - bounds.left - (bounds.width - marker.width) / 2, behavior: reduced ? 'instant' : 'smooth' });
  }
});

function select(index) {
  if (index === current.value) open.value = !open.value;
  else if (props.control) { emit('select', props.work.nodes[index].id); open.value = true; }
}
</script>

<template>
  <section class="cw-nodes">
    <div class="cw-section-title"><h2>艺术节点</h2><span>{{ control ? '选择节点，全场同步定位' : '进度由主持者控制' }}</span></div>
    <nav ref="rail" class="cw-wave-rail" aria-label="艺术节点" :data-venue="work.venue">
      <div class="cw-wave-track" :style="{ '--stop-count': work.nodes.length }">
        <svg viewBox="0 0 1000 76" preserveAspectRatio="none" aria-hidden="true">
          <path :d="wave" vector-effect="non-scaling-stroke" />
        </svg>
        <button v-for="(item, index) in work.nodes" :key="item.id" type="button" class="cw-wave-stop stage-feedback"
          :style="position(points[index])" :aria-label="item.title" :disabled="!control && index !== current"
          :aria-current="index === current ? 'step' : undefined" @click="select(index)">
          <span class="cw-wave-dot" aria-hidden="true"></span><span>{{ item.shortTitle || item.title }}</span>
        </button>
        <button class="cw-wave-marker stage-feedback" type="button" :style="position(points[current])"
          :aria-label="(work.venue === 'grand' ? '金蜻蜓' : '银杏叶') + '，查看当前情节概述'"
          :aria-expanded="open" @click="open = !open">
          <img :key="node.id" :src="work.venue === 'grand' ? entranceAsset('guide-dragonfly-flight') : '/assets/shop/guide-ginkgo.png'" alt="">
        </button>
      </div>
    </nav>
    <article v-if="open" class="cw-plot stage-enter" aria-label="情节概述"><h3>{{ node.title }}</h3><p>{{ node.plot }}</p></article>
  </section>
</template>

<style scoped>
.cw-wave-rail { overflow-x:auto; scrollbar-width:thin; }
.cw-wave-track { min-width:calc(var(--stop-count) * 78px); height:111px; position:relative; }
.cw-wave-track svg { position:absolute; inset:0; width:100%; height:76px; fill:none; stroke:var(--accent); stroke-width:1.45; stroke-dasharray:3 5; stroke-linecap:round; opacity:.72; pointer-events:none; }
.cowatch .cw-wave-stop { position:absolute; transform:translate(-50%, -6px); width:calc(100% / var(--stop-count)); min-height:38px; display:grid; justify-items:center; align-content:start; gap:5px; padding:2px 4px; border:0; background:transparent; font-size:12px; line-height:1.25; color:#f4e5d1; }
.cw-wave-dot { width:8px; height:8px; background:var(--control-surface); border:1px solid var(--control-accent); border-radius:50%; transition:background-color var(--d1), box-shadow var(--d2); }
.cw-wave-stop:is(:focus-visible, :hover:not(:disabled), [aria-current]) .cw-wave-dot { background:var(--control-accent); box-shadow:0 0 10px var(--control-accent); }
.cw-wave-stop:disabled { cursor:default; }
.cowatch .cw-wave-marker { position:absolute; width:51px; height:35px; transform:translate(-50%, -95%); display:grid; place-items:center; padding:0; border:0; background:transparent; }
.cw-wave-marker img { width:100%; height:100%; object-fit:contain; filter:drop-shadow(0 0 6px #eab34592); }
[data-venue='grand'] .cw-wave-marker { transition:left .72s var(--e-out), top .72s var(--e-out), scale var(--d2) var(--e-pop); }
[data-venue='grand'] .cw-wave-marker img { animation:cw-flutter .72s ease-out; }
[data-venue='small'] .cw-wave-marker { width:37px; height:32px; }
[data-venue='small'] .cw-wave-marker img { animation:cw-leaf-fall .72s ease-out; }
.cw-plot { margin-top:8px; padding:10px; border:1px solid var(--line); border-radius:7px; background:var(--wash); }
.cw-plot h3 { margin:0 0 4px; }
@keyframes cw-flutter { 30% { transform:translateY(-12px) rotate(-14deg) scaleY(.8); } 60% { transform:translateY(-8px) rotate(9deg); } }
@keyframes cw-leaf-fall { 0% { opacity:0; transform:translate(8px,-22px) rotate(37deg); } 55% { opacity:1; transform:translate(-6px,-7px) rotate(-28deg); } }
@media (prefers-reduced-motion:reduce) { .cw-wave-rail .cw-wave-marker { transition:none; } .cw-wave-rail .cw-wave-marker img { animation:none; } }
</style>
