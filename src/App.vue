<script setup>
import { computed, watch, defineAsyncComponent, h } from 'vue';
import { route } from './router';
import AppRail from './components/AppRail.vue';
import CurtainWipe from './components/CurtainWipe.vue';
import Home from './pages/Home.vue';
import Shop from './pages/Shop.vue';

// 入席页面独立加载。
const RenderError = {
  render: () => h('section', { role: 'alert', style: 'padding: 100px var(--gutter)' }, [
    h('p', '剧场页面加载失败。'),
    h('button', { type: 'button', class: 'stage-button', style: 'padding: 6px 14px', onClick: () => location.reload() }, '刷新页面'),
  ]),
};
const Hall = defineAsyncComponent({ loader: () => import('./pages/Hall.vue'), errorComponent: RenderError });
const ShopHall = defineAsyncComponent({ loader: () => import('./pages/ShopHall.vue'), errorComponent: RenderError });

const Live = defineAsyncComponent(() => import('./pages/ErgouLive.vue'));
const CoWatch = defineAsyncComponent(() => import('./pages/CoWatch.vue'));
const ErgouIntro = defineAsyncComponent({ loader: () => import('./pages/ErgouIntro.vue'), errorComponent: RenderError });
const FindingLiErgou = defineAsyncComponent({ loader: () => import('./pages/FindingLiErgou.vue'), errorComponent: RenderError });

const page = computed(() => {
  switch (route.value.name) {
    case 'live': return Live;
    case 'watch':
      return CoWatch;
    case 'ergou':
      return route.value.params.chapter == null ? ErgouIntro : FindingLiErgou;
    case 'hall':
      return Hall;
    case 'shop':
      return Shop;
    case 'shop-hall':
    case 'shop-seat':
      return ShopHall;
    default:
      return Home;
  }
});

// 三维厅内是固定满屏的，#/shop/hall 与 #/shop/seat/:id 共用同一个组件实例，
// 只在首次进入时把席位带进去，避免换座时整个场景重建。
const initialSeat = computed(() => route.value.name === 'shop-seat' ? route.value.params.id : '');

const TITLES = {
  live: '寻找李二狗 · 多人共赏',
  watch: '多人实时 AI 导赏',
  ergou: '寻找李二狗 · 互动导赏',
  hall: '大剧场 · 选座',
  shop: '辛吉路的画材店 · 小剧场',
  'shop-hall': '厅内选座 · 小剧场',
  'shop-seat': '落座视角 · 小剧场',
};

watch(
  () => route.value,
  ({ name: n, params, path }) => {
    if (n === 'home') { document.title = '山河有声'; return; }
    const title = path === '/shop/admission' ? '小剧场 · 入席'
      : n === 'shop-seat' ? params.id + ' · ' + TITLES[n] : TITLES[n];
    document.title = title + ' | 山河有声';
  },
  { immediate: true }
);
</script>

<template>
  <AppRail v-if="!['live', 'watch', 'home', 'ergou'].includes(route.name)" />
  <main>
    <component :is="page" :key="route.params.chapter" :initial-seat="initialSeat" :animate-seat="route.animateSeat" v-bind="route.name === 'hall' ? { grandEntrance: route.grandEntrance } : {}" />
  </main>
  <CurtainWipe />
</template>
