<script setup>
import { computed, ref, watch, defineAsyncComponent, h } from 'vue';
import { route } from './router';
import AppRail from './components/AppRail.vue';
import CurtainWipe from './components/CurtainWipe.vue';
import Home from './pages/Home.vue';
import Shop from './pages/Shop.vue';

// 入席页面独立加载，首页镜头由 Home 按需初始化。
const RenderError = {
  render: () => h('section', { role: 'alert', style: 'padding: 100px var(--gutter)' }, [
    h('p', '剧场页面加载失败。'),
    h('button', { type: 'button', onClick: () => location.reload() }, '刷新页面'),
  ]),
};
const Hall = defineAsyncComponent({ loader: () => import('./pages/Hall.vue'), errorComponent: RenderError });
const ShopHall = defineAsyncComponent({ loader: () => import('./pages/ShopHall.vue'), errorComponent: RenderError });

const CoWatch = defineAsyncComponent(() => import('./pages/CoWatch.vue'));

const page = computed(() => {
  switch (route.value.name) {
    case 'watch':
      return CoWatch;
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
const openingRun = ref(0);
watch(() => route.value.path, (path) => { if (path === '/') openingRun.value++; });

const TITLES = {
  home: '入席',
  watch: '多人实时 AI 导赏',
  hall: '大剧场 · 选座',
  shop: '辛吉路的画材店 · 小剧场',
  'shop-hall': '厅内选座 · 小剧场',
  'shop-seat': '落座视角 · 小剧场',
};

watch(
  () => route.value,
  ({ name: n, params, path }) => {
    if (path === '/shop/admission') { document.title = '小剧场 · 入席'; return; }
    document.title = n === 'shop-seat' ? params.id + ' · ' + TITLES[n] : TITLES[n] || TITLES.home;
  },
  { immediate: true }
);
</script>

<template>
  <AppRail v-if="route.name !== 'watch'" />
  <main>
    <component :is="page" :key="route.name === 'home' ? openingRun : undefined" :initial-seat="initialSeat" :animate-seat="route.animateSeat" v-bind="route.name === 'hall' ? { grandEntrance: route.grandEntrance } : {}" />
  </main>
  <CurtainWipe />
</template>
