<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { chapters, characters, production } from '../impossibleTrialGuide';
import { entranceAsset } from '../grandEntrance';
import GuideAudio from './GuideAudio.vue';
import GinkgoChapterRail from './GinkgoChapterRail.vue';

const props = defineProps({ reduced: Boolean, tracks: Object, artShop: Object });
const emit = defineEmits(['close', 'choose']);
const sections = [{ id: 'intro', title: '剧目档案' }, ...(props.artShop?.chapters ?? chapters)];
const selected = ref(0);
const position = ref(0);
const flying = ref(false);
const direction = ref(1);
const slide = ref('chapter-forward');
const current = computed(() => sections[selected.value]);
const closeButton = ref();
const rail = ref();
const nodeButtons = ref([]);
let frame;

const x = (index) => (index + .5) / sections.length * 100;
const heights = [62, 39, 50, 72, 55, 37, 62, 47];
const slopes = [-12, -5, 24, 0, -28, 0, 0, -18];
function y(index) {
  if (index < 0) return heights[0] + index * slopes[0];
  if (index >= 7) return heights[7] + (index - 7) * slopes[7];
  const left = Math.floor(index);
  const t = index - left;
  const start = heights[left];
  const end = heights[left + 1];
  return start + (end - start) * t * t * (3 - 2 * t)
    + t * (1 - t) * ((1 - t) * slopes[left] - t * slopes[left + 1]);
}
const poses = [
  ['rest', -12, 1], ['tilt', -8, 1], ['flight', 14, -1], ['rest', 19, 1],
  ['tilt', 15, -1], ['flight', -10, 1], ['rest', -25, 1], ['tilt', -18, 1],
];
const pose = computed(() => poses[selected.value]);
const path = Array.from({ length: 161 }, (_, i) => {
  const index = i / 160 * sections.length - .5;
  return (i ? 'L' : 'M') + x(index) * 10 + ' ' + y(index);
}).join(' ');

function flyTo(target) {
  cancelAnimationFrame(frame);
  const start = position.value;
  if (props.reduced || start === target) {
    position.value = target;
    flying.value = false;
    return;
  }
  flying.value = true;
  direction.value = Math.sign(target - start);
  const duration = Math.min(1450, 610 + 160 * Math.abs(target - start));
  const launched = performance.now();
  function draw(now) {
    const progress = Math.min(1, (now - launched) / duration);
    const eased = progress ** 2 * (3 - 2 * progress);
    position.value = start + (target - start) * eased;
    if (progress < 1) frame = requestAnimationFrame(draw);
    else flying.value = false;
  }
  frame = requestAnimationFrame(draw);
}

async function select(index) {
  if (index < 0 || index >= sections.length || index === selected.value) return;
  slide.value = index > selected.value ? 'chapter-forward' : 'chapter-backward';
  selected.value = index;
  if (props.artShop) return;
  flyTo(index);
  await nextTick();
  const button = nodeButtons.value[index];
  const viewport = rail.value;
  const offset = button.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
  if (offset < 0 || offset + button.offsetWidth > viewport.clientWidth) {
    viewport.scrollBy({ left: offset + (button.offsetWidth - viewport.clientWidth) / 2, behavior: props.reduced ? 'instant' : 'smooth' });
  }
}

function leaveCard(card) {
  card.inert = true;
  card.querySelector('audio')?.pause();
}

onMounted(() => closeButton.value.focus({ preventScroll: true }));
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>

<template>
  <section class="chapter-guide" :class="{ 'art-shop-guide': artShop }" aria-labelledby="chapter-guide-title" :data-reduced="reduced" @keydown.esc.stop="emit('close')">
    <header class="guide-header">
      <h2 id="chapter-guide-title">故事梗概 <span>／ {{ artShop ? '辛吉路的画材店' : '大状王' }}</span></h2>
      <button ref="closeButton" class="guide-close" type="button" @click="emit('close')">返回剧场</button>
    </header>

    <nav v-if="!artShop" ref="rail" class="chapter-rail" aria-label="分节导赏章节">
      <div class="flight-track">
        <svg class="wave" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          <path :d="path" vector-effect="non-scaling-stroke" />
        </svg>
        <button v-for="(chapter, index) in sections" :key="chapter.id" :ref="el => nodeButtons[index] = el"
          class="chapter-node" type="button" :aria-current="index === selected ? 'step' : undefined"
          :style="{ left: x(index) + '%', '--node-y': y(index) + 'px' }" @click="select(index)">
          <span class="node-dot" aria-hidden="true"></span>
          <span class="node-title">{{ chapter.title }}</span>
        </button>
        <div class="dragonfly" :class="{ flying }" :style="{ left: x(position) + '%', top: y(position) + 'px', '--direction': direction }" aria-hidden="true">
          <img class="rest" :src="entranceAsset('guide-dragonfly-' + pose[0])" :style="{ rotate: pose[1] + 'deg', scale: pose[2] + ' 1' }" alt="">
          <img class="flight" :src="entranceAsset('guide-dragonfly-flight')" alt="">
        </div>
      </div>
    </nav>

    <div class="reading-layout">
      <GinkgoChapterRail v-if="artShop" :sections="sections" :selected="selected" :reduced="reduced" @select="select" />
      <button class="step-arrow previous" type="button" :disabled="selected === 0" aria-label="上一节" @click="select(selected - 1)">‹</button>
      <div class="card-stage">
        <Transition :name="slide" :css="!reduced" @before-enter="card => card.inert = false" @before-leave="leaveCard">
          <article :key="current.id" class="guide-card" aria-label="章节详情">
            <div class="reading" tabindex="0">
              <h3 aria-live="polite">{{ current.title }}</h3>
              <template v-if="current.id === 'intro'">
                <p v-if="artShop" class="songs">原创小剧场音乐剧</p>
                <p v-else class="songs" lang="en">The Impossible Trial – a musical</p>
                <p v-if="!artShop">一桩冤案让广东恶状王方唐镜与索命鬼阿细走上同一条路。作品从清代公堂传奇出发，追问生死、善恶和人能如何面对自己的过错。</p>
                <dl>
                  <div v-for="[label, content] in (artShop?.production ?? production)" :key="label"><dt>{{ label }}</dt><dd>{{ content }}</dd></div>
                </dl>
                <h4>核心人物</h4>
                <dl>
                  <div v-for="[name, description] in (artShop?.characters ?? characters)" :key="name"><dt>{{ name }}</dt><dd>{{ description }}</dd></div>
                </dl>
                <p class="subtitle">后续章节含剧情剧透。</p>
                <p v-if="artShop" class="subtitle">{{ artShop.songNote }}</p>
              </template>
              <template v-else>
                <p v-if="current.songs" class="songs">{{ artShop ? '代表曲 ' + current.songs : current.songs }}</p>
                <p class="subtitle">{{ artShop ? '第 ' + selected + ' 场' : current.act + ' ／ ' + current.function }}</p>
                <h4>{{ artShop ? '剧情内容' : '剧情' }}</h4>
                <p>{{ current.plot }}</p>
                <h4>导赏看点</h4>
                <p>{{ current.insight }}</p>
                <template v-if="current.question">
                  <h4>观后讨论</h4>
                  <p>{{ current.question }}</p>
                </template>
              </template>
            </div>
            <footer v-if="tracks && (!artShop || current.id !== 'intro')" class="guide-footer">
              <GuideAudio :chapter="current.id" :tracks="tracks" :title="artShop ? current.songs : undefined"
                @choose="(id, file) => emit('choose', id, file)" />
            </footer>
          </article>
        </Transition>
      </div>
      <button class="step-arrow next" type="button" :disabled="selected === sections.length - 1" aria-label="下一节" @click="select(selected + 1)">›</button>
    </div>
  </section>
</template>

<style scoped>
.chapter-guide { position: absolute; z-index: 6; inset: 66px 0 max(40px, env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 4px; width: min(1060px, calc(100% - 2 * var(--gutter))); margin: 0 auto; color: var(--t1); }
.guide-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.guide-header h2 { font: 600 clamp(17px, 2.7vw, 23px) var(--font-display); text-shadow: 0 2px 7px #000; }
.guide-header h2 span { color: var(--brass-400); font-size: .78em; }
.guide-close { padding: 7px 12px; border: 1px solid var(--hair-strong); border-radius: 6px; background: #191718de; font-size: 13px; }
.guide-close:hover, .step-arrow:hover:not(:disabled) { border-color: var(--brass-400); }
.chapter-rail { flex: none; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; scrollbar-color: #b88c54a0 transparent; }
.flight-track { position: relative; min-width: 660px; height: 110px; }
.wave { position: absolute; inset: 0; width: 100%; height: 100px; fill: none; stroke: #edc17ec2; stroke-width: 2.3; stroke-dasharray: .1 7; stroke-linecap: round; filter: drop-shadow(0 0 4px #f6b75860); }
.chapter-node { position: absolute; inset-block: calc(var(--node-y) - 11px) auto; width: 12.5%; transform: translateX(-50%); text-align: center; color: #f3e4ca; }
.node-dot { display: block; width: 9px; height: 9px; margin: 7px auto 7px; border: 1px solid #f6cf8a; border-radius: 50%; background: #573f2d; }
.node-title { display: inline-block; padding: 2px 4px; border-radius: 3px; background: #110e10d9; font-size: 13px; white-space: nowrap; }
.chapter-node:hover .node-dot, .chapter-node[aria-current] .node-dot { background: #ffda91; box-shadow: 0 0 10px #fcb853; }
.chapter-node[aria-current] .node-title { color: #ffda91; }
.dragonfly { position: absolute; width: 49px; height: 30px; transform: translate(-50%, -100%); pointer-events: none; filter: drop-shadow(0 0 7px #eab34592); }
.dragonfly img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
.dragonfly .flight { opacity: 0; }
.dragonfly.flying .rest { opacity: 0; }
.dragonfly.flying .flight { opacity: 1; scale: calc(-1 * var(--direction)) 1; animation: flutter .15s ease-in-out infinite alternate; }
@keyframes flutter { from { transform: scaleY(.66); } to { transform: scaleY(1); } }
.reading-layout { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: clamp(6px, 2vw, 24px); align-items: center; max-width: 940px; width: 100%; margin-inline: auto; min-height: 0; flex: 1; }
.card-stage { position: relative; min-height: 0; height: 100%; max-height: 520px; }
.guide-card { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--hall-glass-border); border-radius: 18px; background: var(--hall-glass); backdrop-filter: var(--hall-glass-filter); box-shadow: var(--hall-glass-shadow); }
.reading { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: clamp(14px, 3vw, 30px); background: #08121146; font-size: 15px; line-height: 1.75; overflow-wrap: anywhere; scrollbar-width: thin; scrollbar-color: #b88c5490 transparent; }
.chapter-forward-enter-active, .chapter-forward-leave-active,
.chapter-backward-enter-active, .chapter-backward-leave-active { transition: transform .36s cubic-bezier(.22, .61, .36, 1), opacity .32s ease; }
.chapter-forward-enter-from, .chapter-backward-leave-to { opacity: 0; transform: translateX(clamp(22px, 6vw, 64px)) scale(.975); }
.chapter-backward-enter-from, .chapter-forward-leave-to { opacity: 0; transform: translateX(clamp(-64px, -6vw, -22px)) scale(.975); }
.reading h3 { font: 600 clamp(24px, 4vw, 35px) var(--font-display); }
.reading h4 { margin: 12px 0 2px; color: var(--brass-400); }
.reading .songs { color: #f4c783; margin: 3px 0; }
.reading .subtitle { color: var(--t2); font-size: 13px; margin-bottom: 10px; }
.reading dl { margin: 8px 0; }
.reading dl div { display: grid; grid-template-columns: minmax(90px, 24%) 1fr; gap: 6px; padding: 6px 0; border-top: 1px solid var(--hair); }
.reading dd { margin: 0; color: var(--t2); }
.guide-footer { padding: 12px clamp(12px, 3vw, 30px); border-top: 1px solid var(--hair-strong); background: #101a19a3; }
.step-arrow { position: relative; z-index: 1; width: clamp(28px, 5vw, 52px); aspect-ratio: 1; border-radius: 50%; border: 1px solid #d9ac676e; background: #241b1cdb; color: #ffdc9d; font-size: clamp(21px, 4vw, 34px); line-height: 1; }
.step-arrow:disabled { opacity: .38; cursor: default; }
.art-shop-guide { gap: clamp(8px, 2vh, 20px); inset-block: max(62px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-bottom)); pointer-events: none; }
.art-shop-guide .guide-header, .art-shop-guide .guide-card, .art-shop-guide .step-arrow, .art-shop-guide .ginkgo-rail { pointer-events: auto; }
.art-shop-guide .guide-close { flex-shrink: 0; }
.art-shop-guide .reading-layout { grid-template-columns: 184px auto minmax(0, 1fr) auto; max-width: none; }
.art-shop-guide .guide-footer { background: #211914db; }
.art-shop-guide .card-stage { clip-path: inset(-18px -4px -25px round 16px); }
@media (max-width: 650px) {
  .art-shop-guide .reading-layout { grid-template-columns: 64px 1fr 1fr; grid-template-rows: minmax(0, 1fr) auto; gap: 8px; max-height: 564px; margin-block: auto; }
  .art-shop-guide .card-stage { grid-area: 1 / 2 / 2 / 4; }
  .art-shop-guide .ginkgo-rail { grid-area: 1 / 1; }
  .art-shop-guide .previous { grid-area: 2 / 2; justify-self: end; }
  .art-shop-guide .next { grid-area: 2 / 3; }
  .art-shop-guide .step-arrow { width: 36px; }
}
@media (max-width: 560px) { .chapter-guide { width: calc(100% - 24px); } .reading { font-size: 14px; } .reading dl div { grid-template-columns: 1fr; gap: 0; } }
@media (orientation: landscape) and (max-height: 540px) { .chapter-guide { top: 45px; } .guide-footer { padding-block: 6px; } .reading { padding-block: 9px; } }
</style>
