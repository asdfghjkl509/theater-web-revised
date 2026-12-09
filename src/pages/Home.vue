<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { backTo, go, route } from '../router';

const shows = [
  {
    title: '《辛吉路的画材店》',
    poster: '/assets/foyer/art-supply-shop-poster.jpg',
    subtitle: '沉浸式原创音乐剧 · 戏剧舞台沉浸馆',
    destination: '/shop',
  },
  {
    title: '《大状王》',
    poster: '/assets/foyer/dazhuangwang-poster.jpg',
    subtitle: '原创粤语音乐剧 · 大剧场',
    destination: '/hall',
  },
  { title: '更多精彩剧目', subtitle: '敬请期待' },
];

const panelTitles = {
  '/venues': '戏剧舞台',
  '/music': '音乐声场',
  '/about': '关于我们',
};

const selected = ref(shows[history.state?.showIndex] ? history.state.showIndex : 0);
const direction = ref(1);
const show = computed(() => shows[selected.value]);
const panel = computed(() => panelTitles[route.value.path]);
const dialog = ref();
let touchStart;

function select(index, movement = Math.sign(index - selected.value)) {
  if (index === selected.value) return;
  direction.value = movement;
  selected.value = index;
  history.replaceState({ ...history.state, showIndex: index }, '');
}

function step(movement) {
  select((selected.value + movement + shows.length) % shows.length, movement);
}

function endSwipe(event) {
  if (!touchStart) return;
  const { clientX, clientY } = event.changedTouches[0];
  const dx = clientX - touchStart.clientX;
  const dy = clientY - touchStart.clientY;
  touchStart = undefined;
  if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
}

function startShow(destination) {
  go(destination, { grandEntrance: destination === '/hall' });
}

function closePanel() {
  backTo(history.state?.previousPath === '/' ? '/' : '/experiences');
}

async function resetOpening() {
  await go('/');
  select(0);
}

function syncPanel() {
  if (panel.value && !dialog.value.open) dialog.value.showModal();
  if (!panel.value && dialog.value.open) dialog.value.close();
}

onMounted(syncPanel);
watch(panel, syncPanel, { flush: 'post' });
</script>

<template>
  <section class="opening">
    <div class="scenery" aria-hidden="true">
      <div class="wing wing-left" />
      <div class="wing wing-right" />
      <div class="valance" />
      <div class="floor" />
      <div class="apron" />
    </div>

    <header class="opening-header">
      <nav aria-label="主导航">
        <button class="stage-button" type="button" @click="resetOpening"><span aria-hidden="true">← </span>返回开场</button>
        <button class="stage-button" type="button" @click="go('/venues')">戏剧舞台</button>
        <button class="stage-button" type="button" @click="go('/music')">音乐声场</button>
        <button class="stage-button" type="button" @click="go('/about')">关于我们</button>
      </nav>
    </header>

    <section
      class="carousel"
      aria-label="剧目轮播"
      @keydown.left.prevent="step(-1)"
      @keydown.right.prevent="step(1)"
      @touchstart.passive="touchStart = $event.touches.length === 1 ? $event.touches[0] : undefined"
      @touchend.passive="endSwipe"
      @touchcancel="touchStart = undefined"
    >
      <button type="button" class="stage-button arrow previous" aria-label="上一个剧目" @click="step(-1)">
        <span aria-hidden="true" />
      </button>
      <button type="button" class="stage-button arrow next" aria-label="下一个剧目" @click="step(1)">
        <span aria-hidden="true" />
      </button>

      <div class="slide-view" :style="{ '--slide-offset': direction * 34 + 'px' }">
        <Transition name="poster" @before-enter="slide => slide.inert = false" @before-leave="slide => slide.inert = true">
          <div :key="show.title" class="slide">
            <div class="poster-frame">
              <img v-if="show.poster" :src="show.poster" :alt="show.title + '海报'" draggable="false" />
              <div v-else class="empty-stage" aria-hidden="true" />
            </div>
            <div class="show-details">
              <h1>{{ show.title }}</h1>
              <p>{{ show.subtitle }}</p>
            </div>
            <div class="start-slot">
              <a v-if="show.destination" class="stage-button start" data-variant="solid" :href="'#' + show.destination" @click.prevent="startShow(show.destination)">
                <span>开始体验</span>
                <span class="start-arrow" aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </Transition>
      </div>

      <p class="sr-only" aria-live="polite">{{ show.title }}，{{ show.subtitle }}，第 {{ selected + 1 }} 项，共 {{ shows.length }} 项</p>
      <div class="pagination" role="group" aria-label="选择剧目">
        <button
          v-for="(item, index) in shows"
          :key="item.title"
          class="stage-feedback"
          type="button"
          :aria-label="item.title"
          :aria-current="selected === index ? 'true' : undefined"
          @click="select(index)"
        />
      </div>
    </section>

    <dialog ref="dialog" class="selection" aria-labelledby="selection-title" @click.self="closePanel" @cancel.prevent="closePanel">
      <div class="selection-content stage-enter">
        <button type="button" class="stage-button close-dialog" data-variant="quiet" @click="closePanel">返回</button>
        <h2 id="selection-title">{{ panel }}</h2>
        <div v-if="route.path === '/venues'" class="venues">
          <button class="stage-button choice" data-venue="grand" type="button" @click="startShow('/hall')">大剧场<span>《大状王》</span></button>
          <button class="stage-button choice" data-venue="small" type="button" @click="startShow('/shop/admission')">小剧场<span>《辛吉路的画材店》</span></button>
          <button class="stage-button choice" type="button" @click="startShow('/watch')">多人实时 AI 导赏<span>创建或加入共赏房间</span></button>
        </div>
        <p v-else-if="route.path === '/music'">音乐作品库筹备中。</p>
        <p v-else>幕境拾光是一项数字舞台展演项目，提供音乐剧导赏、虚拟剧场选座和实时共赏体验。</p>
      </div>
    </dialog>
  </section>
</template>

<style scoped>
.opening {
  --header-height: clamp(54px, 9.7svh, 104px);
  --poster-width: min(33.5svh, 23vw, 350px);
  --poster-height: calc(var(--poster-width) * 1.41);
  --stage-top: clamp(22px, 6.55svh, 76px);
  --gold-edge: rgb(240 211 164 / 0.55);
  position: relative;
  isolation: isolate;
  min-height: 100svh;
  overflow: hidden;
  background: #141312;
}

.scenery { position: absolute; inset: 0; z-index: -1; background: linear-gradient(#201e1b, #101011 84%); }
.wing {
  position: absolute;
  inset: 0 auto 20% 0;
  width: 17%;
  background: linear-gradient(125deg, #4f453b 8%, #211916 8.5%, #322824 24%, #a79b89 24.5%, #62584b 78%);
  clip-path: polygon(0 0, 100% 0, 15% 100%, 0 100%);
  opacity: .8;
}
.wing-right { inset-inline: auto 0; transform: scaleX(-1); }
.valance {
  position: absolute;
  inset: var(--header-height) 12.8% auto;
  height: 10.4%;
  background: linear-gradient(#191613, #211c18 57%, #171513 59%, #1d1b18 82%, #0b0908 83%);
  clip-path: polygon(3% 0, 97% 0, 100% 83%, 98.6% 100%, 1.4% 100%, 0 83%);
}
.floor {
  position: absolute;
  inset: 76% 0 0;
  background:
    radial-gradient(ellipse 38% 24% at 50% 7%, #ab6f3b70, transparent),
    linear-gradient(#170e09ca, #100c0bd9 32%, #0a0808ed),
    url('/assets/shop/stage-oak.webp') center 42% / 480px auto;
}
.apron {
  position: absolute;
  inset: 83% -26% -20%;
  transform: perspective(340px) rotateX(38deg);
  transform-origin: top center;
  background: linear-gradient(#110b08bb, #060504df),
    repeating-linear-gradient(90deg, #261a15 0 1px, #473027 1px 3.7%, #080606 3.7% 4%);
  box-shadow: 0 -2px 18px #0008;
}

.opening-header {
  min-height: var(--header-height);
  display: flex;
  justify-content: flex-end;
  align-items: center;
  padding: 8px var(--gutter);
  border-bottom: 1px solid var(--hair-strong);
  background: linear-gradient(#2a241ced, #11100fe8);
}
.opening-header nav { display: flex; justify-content: flex-end; align-items: center; flex-wrap: wrap; gap: clamp(6px, 1vw, 16px); }
.opening-header button { min-height: 36px; padding-inline: clamp(9px, 1.2vw, 20px); font-size: clamp(12px, 1.1vw, 18px); white-space: nowrap; }

.carousel {
  position: relative;
  display: grid;
  justify-items: center;
  padding: var(--stage-top) 12px 8px;
  text-align: center;
  touch-action: pan-y pinch-zoom;
}
.slide-view { display: grid; width: 100%; }
.slide { grid-area: 1 / 1; display: grid; justify-items: center; }
.poster-enter-active { transition: opacity var(--d2) var(--e-out), transform var(--d2) var(--e-out); }
.poster-leave-active { pointer-events: none; transition: opacity var(--d1) ease, transform var(--d1) ease; }
.poster-enter-from { opacity: 0; transform: translateX(var(--slide-offset)) scale(.985); }
.poster-leave-to { opacity: 0; transform: translateX(calc(-1 * var(--slide-offset))) scale(.985); }
.poster-frame {
  display: grid;
  width: var(--poster-width);
  height: var(--poster-height);
  padding: clamp(6px, .64vw, 14px);
  border: 1px solid var(--gold-edge);
  border-radius: clamp(12px, 1vw, 23px);
  background: linear-gradient(143deg, #454035, #1b1815 57%, #3d3020);
  box-shadow: 0 0 32px #c28c3a2b, inset 0 0 0 1px #e6c48c36, 0 12px 26px #0008;
}
.poster-frame img, .empty-stage {
  width: 100%;
  height: 100%;
  min-height: 0;
  border: 1px solid #f5e1bf35;
  border-radius: clamp(6px, .6vw, 14px);
  object-fit: contain;
  background: #151311;
}
.empty-stage {
  background:
    radial-gradient(ellipse 45% 7% at 50% 79%, #f4ce9266, transparent),
    radial-gradient(ellipse 58% 93% at 50% -20%, #c9aa6c5e, transparent),
    repeating-linear-gradient(92deg, #1c1513 0, #2f231e 5%, #191412 13%);
}
.show-details { min-height: clamp(90px, 13svh, 175px); padding-top: clamp(16px, 3.4svh, 42px); }
.show-details h1 {
  font-size: clamp(26px, 3.1vw, 58px);
  font-weight: 700;
  color: #f5e9d3;
  text-shadow: 0 2px 12px #000c;
}
.show-details p { margin-top: 3px; font-size: clamp(13px, 1.25vw, 21px); color: #d0c6b7; }
.start-slot { min-height: clamp(46px, 8svh, 84px); margin-top: clamp(12px, 2.1svh, 30px); }
.start {
  min-height: clamp(46px, 8svh, 84px);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: clamp(12px, 1.3vw, 24px);
  padding: 7px clamp(20px, 3.2vw, 54px);
  font-size: clamp(15px, 1.45vw, 26px);
  line-height: 1.35;
}
.start-arrow { display: grid; place-items: center; width: 1.65em; height: 1.65em; border: 1px solid currentColor; border-radius: 50%; }
.arrow {
  position: absolute;
  z-index: 1;
  top: calc(var(--stage-top) + var(--poster-height) / 2);
  transform: translateY(-50%);
  width: clamp(38px, 4vw, 62px);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
}
.previous { left: max(12px, calc(50% - var(--poster-width) / 2 - clamp(62px, 9vw, 162px))); }
.next { right: max(12px, calc(50% - var(--poster-width) / 2 - clamp(62px, 9vw, 162px))); }
.arrow span { width: 9px; height: 9px; border-top: 1.5px solid; border-right: 1.5px solid; transform: translateX(-2px) rotate(45deg); }
.previous span { transform: translateX(2px) rotate(-135deg); }
.pagination { display: flex; margin-top: clamp(8px, 1.6svh, 22px); }
.pagination button { display: grid; place-items: center; width: 29px; height: 29px; border-radius: 50%; }
.pagination button::before { content: ''; width: 9px; height: 9px; border: 1px solid #f4eadb8c; border-radius: 50%; transition: background-color var(--d1), box-shadow var(--d2), scale var(--d2) var(--e-pop); }
.pagination button[aria-current]::before { background: var(--brass-300); border-color: var(--brass-300); box-shadow: 0 0 10px #e6c48c5c; }

.selection { width: min(610px, calc(100% - 32px)); margin: auto; padding: 0; color: var(--t1); border: 1px solid var(--gold-edge); border-radius: 16px; background: #1b1613; }
.selection::backdrop { background: #09080ac2; backdrop-filter: blur(7px); }
.selection-content { position: relative; padding: clamp(20px, 4vw, 40px); }
.selection h2 { font-size: clamp(22px, 4vw, 34px); margin: 0 55px 18px 0; }
.close-dialog { position: absolute; right: 18px; top: 14px; padding: 5px 12px; }
.venues { display: grid; gap: 8px; }
.choice { display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: 8px; text-align: left; padding: 10px 14px; }
.choice span { color: var(--t2); }

@media (max-width: 640px) {
  .opening { --poster-width: min(60vw, 34svh, 255px); }
  .opening-header { padding-inline: 12px; }
  .wing { width: 22%; }
  .show-details { min-height: 105px; }
}
@media (max-height: 660px) {
  .opening { --poster-width: min(60vw, 30svh, 255px); --stage-top: clamp(12px, 4svh, 26px); }
  .show-details { min-height: 88px; padding-top: 12px; }
  .start-slot { margin-top: 10px; }
  .pagination { margin-top: 6px; }
}
</style>
