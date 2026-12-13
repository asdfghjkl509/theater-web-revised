<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import MusicLibrary from '../components/MusicLibrary.vue';
import TicketWallet from '../components/TicketWallet.vue';
import { backTo, go, route } from '../router';

const shows = [
  {
    id: 'eternal-wave', title: '永不消逝的电波', genre: '舞剧',
    subtitle: '致敬革命信仰与崇高精神',
    introduction: '追随地下工作者李侠的故事，在舞蹈、灯光和电报声中感受一段无声的坚守。',
  },
  {
    id: 'the-message', title: '风声', genre: '音乐剧',
    subtitle: '在疑云与暗号之间寻找真相',
    introduction: '从封闭空间里的试探与交锋切入，留意人物如何用对白、唱段与沉默传递信息。',
  },
  {
    id: 'finding-li-ergou', title: '寻找李二狗', genre: '音乐剧',
    destination: '/finding-li-ergou',
    subtitle: '从一次寻找走进战火中的岁月',
    introduction: '跟随寻找李二狗的线索，走近战火中的普通人，体会个体选择与时代命运的交织。',
  },
  {
    id: 'metamorphosis', title: '蝶变', genre: '音乐剧',
    subtitle: '长夜终会过去，黎明将被唤起',
    introduction: '以「蝶变」为线索，从人物、舞台色彩与表演节奏中观察变化如何在舞台上发生。',
  },
  {
    id: 'peoples-glory', title: '人民的光荣', genre: '音乐剧',
    poster: '/assets/repertoire/peoples-glory.jpg',
    subtitle: '致敬每一个在长征路上的你',
    introduction: '从海报上翻越群山的队伍出发，听一听独唱与合唱如何交织，感受长征路上每一个人的脚步。',
  },
  {
    id: 'art-supply-shop', title: '辛吉路的画材店', genre: '音乐剧',
    poster: '/assets/foyer/art-supply-shop-poster.jpg',
    subtitle: '沉浸式原创音乐剧 · 小剧场', destination: '/shop',
  },
  {
    id: 'dazhuangwang', title: '大状王', genre: '粤语音乐剧',
    poster: '/assets/foyer/dazhuangwang-poster.jpg',
    subtitle: '原创粤语音乐剧 · 大剧场', destination: '/hall',
  },
];

const panelTitles = { '/venues': '戏剧舞台', '/music': '音乐声场', '/tickets': '我的票夹', '/about': '关于我们' };
const selected = ref(Math.max(0, shows.findIndex(item => item.id === history.state?.showId)));
const direction = ref(1);
const show = computed(() => shows[selected.value]);
const guide = ref(null);
const panel = computed(() => guide.value ? '《' + guide.value.title + '》' : panelTitles[route.value.path]);
const dialog = ref();
const moreShows = ref();
const showTrack = ref();
const posterFor = item => item.poster ?? '/assets/repertoire/' + item.id + '.webp';
let touchStart;

function slotFor(index) {
  const offset = (index - selected.value + shows.length) % shows.length;
  if (offset === shows.length - 1) return 'left';
  if (offset === shows.length - 2) return 'far-left';
  return ['center', 'right', 'far-right'][offset] ?? 'back';
}

function select(index) {
  if (index === selected.value) return;
  const offset = (index - selected.value + shows.length) % shows.length;
  direction.value = offset <= shows.length / 2 ? 1 : -1;
  selected.value = index;
  history.replaceState({ ...history.state, showId: shows[index].id }, '');
}

function step(offset) {
  select((selected.value + offset + shows.length) % shows.length);
}

function endSwipe(event) {
  if (!touchStart) return;
  const { clientX, clientY } = event.changedTouches[0];
  const dx = clientX - touchStart.clientX;
  const dy = clientY - touchStart.clientY;
  touchStart = undefined;
  if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx < 0 ? 1 : -1);
}

function selectMore(index) {
  moreShows.value.hidePopover();
  if (index === selected.value) revealSelected();
  else select(index);
}

function revealSelected() {
  const track = showTrack.value;
  const tab = track.children[selected.value];
  const trackBox = track.getBoundingClientRect();
  const tabBox = tab.getBoundingClientRect();
  track.scrollTo({
    left: track.scrollLeft + tabBox.left - trackBox.left - (track.clientWidth - tabBox.width) / 2,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
}

function scrollTabs(event) {
  if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? showTrack.value.clientWidth : 1;
  showTrack.value.scrollLeft += event.deltaY * unit;
}

function startShow(item) {
  if (item.destination) go(item.destination, { grandEntrance: item.destination === '/hall' });
  else guide.value = item;
}

function closePanel() {
  if (guide.value) guide.value = null;
  else backTo(history.state?.previousPath === '/experiences' ? '/experiences' : '/');
}

function syncPanel() {
  if (panel.value && !dialog.value.open) dialog.value.showModal();
  if (!panel.value && dialog.value.open) dialog.value.close();
}

onMounted(() => {
  syncPanel();
  revealSelected();
});
watch(panel, syncPanel, { flush: 'post' });
watch(selected, revealSelected, { flush: 'post' });
</script>

<template>
  <section class="repertoire">
    <div class="scenery" aria-hidden="true">
      <div class="drape drape-left" />
      <div class="drape drape-right" />
    </div>

    <header class="repertoire-header">
      <a class="wordmark" href="#/" @click.prevent="go('/')">山河有声</a>
      <nav class="glass" aria-label="主导航">
        <button class="nav-button" type="button" @click="go('/venues')">戏剧舞台</button>
        <button class="nav-button" type="button" @click="go('/music')">音乐声场</button>
        <button class="nav-button wallet-link" type="button" @click="go('/tickets')">票夹</button>
        <button class="nav-button" type="button" @click="go('/about')">关于我们</button>
      </nav>
    </header>

    <section
      class="showcase"
      aria-label="剧目轮播"
      @keydown.left.prevent="step(-1)"
      @keydown.right.prevent="step(1)"
      @touchstart.passive="touchStart = $event.touches.length === 1 ? $event.touches[0] : undefined"
      @touchend.passive="endSwipe"
      @touchcancel="touchStart = undefined"
    >
      <div class="posters">
        <button class="arrow previous" type="button" aria-label="上一个剧目" @click="step(-1)"><span aria-hidden="true" /></button>
        <button class="arrow next" type="button" aria-label="下一个剧目" @click="step(1)"><span aria-hidden="true" /></button>
        <button
          v-for="(item, index) in shows"
          :key="item.id"
          :data-slot="slotFor(index)"
          :inert="!['left', 'right'].includes(slotFor(index))"
          :aria-label="'选择《' + item.title + '》'"
          class="poster"
          type="button"
          @click="select(index)"
        >
          <img :src="posterFor(item)" alt="" :fetchpriority="index === 0 ? 'high' : undefined" draggable="false" />
        </button>
      </div>

      <div class="description" :style="{ '--text-shift': direction * 16 + 'px' }">
        <Transition name="caption">
          <div :key="show.id" class="caption">
            <h1>《{{ show.title }}》</h1>
            <p>{{ show.genre }}<span aria-hidden="true"> · </span>{{ show.subtitle }}</p>
          </div>
        </Transition>
      </div>
      <button class="experience" type="button" @click="startShow(show)">
        {{ show.destination && show.id !== 'finding-li-ergou' ? '开始体验' : '开启导赏' }} <span aria-hidden="true">→</span>
      </button>
      <div class="pagination" role="group" aria-label="剧目页码">
        <button
          v-for="(item, index) in shows"
          :key="item.id"
          type="button"
          :aria-label="item.title"
          :aria-current="selected === index ? 'true' : undefined"
          @click="select(index)"
        />
      </div>
      <p class="sr-only" aria-live="polite">{{ show.title }}，第 {{ selected + 1 }} 项，共 {{ shows.length }} 项</p>
    </section>

    <nav class="repertoire-tabs glass" aria-label="剧目列表">
      <div ref="showTrack" class="show-track" @wheel="scrollTabs">
        <button
          v-for="(item, index) in shows"
          :key="item.id"
          type="button"
          :aria-current="selected === index ? 'true' : undefined"
          @click="select(index)"
        >{{ item.title }}</button>
      </div>
      <button
        class="more-shows"
        type="button"
        popovertarget="more-shows"
        aria-label="更多剧目"
      >…</button>
    </nav>
    <div id="more-shows" ref="moreShows" class="shows-popover" popover role="group" aria-label="更多剧目">
      <button
        v-for="(item, index) in shows"
        :key="item.id"
        type="button"
        :aria-current="selected === index ? 'true' : undefined"
        @click="selectMore(index)"
      >{{ item.title }}</button>
    </div>

    <dialog ref="dialog" class="selection" :class="{ 'music-selection': ['/music', '/tickets'].includes(route.path) }" aria-labelledby="selection-title" @click.self="closePanel" @cancel.prevent="closePanel">
      <div class="selection-content">
        <button type="button" class="nav-button close-dialog" autofocus @click="closePanel">返回</button>
        <h2 id="selection-title">{{ panel }}</h2>
        <div v-if="guide" class="guide">
          <div :class="{ 'glory-frame': guide.id === 'peoples-glory' }"><img :src="posterFor(guide)" :alt="guide.title + '海报'" /></div>
          <div><p>{{ guide.genre }} · {{ guide.subtitle }}</p><p>{{ guide.introduction }}</p></div>
        </div>
        <div v-else-if="route.path === '/venues'" class="venues">
          <button class="nav-button" type="button" @click="go('/hall', { grandEntrance: true })">大剧场 <span>《大状王》</span></button>
          <button class="nav-button" type="button" @click="go('/shop/admission')">小剧场 <span>《辛吉路的画材店》</span></button>
          <button class="nav-button" type="button" @click="go('/watch')">多人实时 AI 导赏 <span>创建或加入共赏房间</span></button>
        </div>
        <TicketWallet v-else-if="route.path === '/tickets'" :shows="shows" />
        <MusicLibrary v-else-if="route.path === '/music'" :shows="shows" :poster-for="posterFor" />
        <p v-else>山河有声提供剧目导赏、虚拟剧场选座和实时共赏体验。</p>
      </div>
    </dialog>
  </section>
</template>

<style scoped src="./repertoire.css"></style>
