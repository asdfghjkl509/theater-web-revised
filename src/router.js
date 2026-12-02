/* 极简 hash 路由 + 幕布转场。不引入 vue-router。
 *
 *   #/                  首页
 *   #/hall              大剧场 · 入席
 *   #/shop              小剧场 · 辛吉路的画材店
 *   #/shop/hall         小剧场 · 厅内选座（三维）
 *   #/shop/seat/:id     小剧场 · 落座视角（可分享）
 */
import { ref, computed, readonly } from 'vue';

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');

function parse(hash) {
  const path = (hash || '').replace(/^#/, '') || '/';
  const seg = path.split('/').filter(Boolean);

  if (seg.length === 0) return { name: 'home', path, params: {} };
  if (seg[0] === 'hall') return { name: 'hall', path, params: {} };
  if (seg[0] === 'shop') {
    if (seg[1] === 'hall') return { name: 'shop-hall', path, params: {} };
    if (seg[1] === 'seat' && seg[2]) {
      return { name: 'shop-seat', path, params: { id: decodeURIComponent(seg[2]) } };
    }
    return { name: 'shop', path, params: {} };
  }
  return { name: 'home', path: '/', params: {} };
}

const current = ref(parse(location.hash));
const curtain = ref('idle'); // idle | closing | closed | opening

window.addEventListener('hashchange', () => {
  // 幕布转场期间由 go() 自己推进，别重复触发
  if (curtain.value === 'idle') current.value = parse(location.hash);
});

export const route = readonly(current);
export const curtainPhase = readonly(curtain);
export const isShop = computed(() => current.value.name.startsWith('shop'));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let navigating = false;

/** 带幕布转场的导航。减少动态时退化为直接切换。 */
export function replace(to) {
  const target = '#' + to;
  if (location.hash === target) return;
  history.replaceState(history.state, '', target);
  current.value = parse(target);
}

export async function go(to, { animateSeat = false } = {}) {
  const target = to.startsWith('#') ? to : '#' + to;
  if (target === (location.hash || '#/')) return;

  if (REDUCED.matches) {
    history.pushState(null, '', target);
    current.value = { ...parse(target), animateSeat };
    return;
  }

  if (navigating) return;
  navigating = true;

  curtain.value = 'closing';
  await wait(420);
  curtain.value = 'closed';

  history.pushState(null, '', target);
  current.value = { ...parse(target), animateSeat };
  window.scrollTo({ top: 0, behavior: 'instant' });

  // 给新页面一帧去挂载，避免掀幕时看到半成品
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  curtain.value = 'opening';
  await wait(720);
  curtain.value = 'idle';
  navigating = false;
  if (location.hash !== '#' + current.value.path) current.value = parse(location.hash);
}

/** 面包屑：不含系统名，只有层级。 */
export const crumbs = computed(() => {
  const n = current.value.name;
  if (n === 'home') return [];
  if (n === 'hall') return [{ label: '大剧场', to: '/hall' }];
  const base = [{ label: '小剧场', to: '/shop' }];
  if (n === 'shop') return base;
  if (n === 'shop-hall') return [...base, { label: '厅内选座', to: '/shop/hall' }];
  if (n === 'shop-seat') {
    return [...base, { label: '厅内选座', to: '/shop/hall' }, { label: current.value.params.id }];
  }
  return base;
});
