/* 极简 hash 路由 + 幕布转场。不引入 vue-router。
 *
 *   #/                  首页
 *   #/hall              大剧场 · 入席
 *   #/finding-li-ergou  寻找李二狗 · 互动导赏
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
  if (['/experiences', '/venues', '/music', '/tickets', '/about'].includes(path)) return { name: 'home', path, params: {} };
  if (seg[0] === 'finding-li-ergou' && seg[1] === 'live') return { name: 'live', path, params: { code: seg[2] } };
  if (seg[0] === 'finding-li-ergou' && seg.length === 2 && /^[1-8]$/.test(seg[1])) {
    return { name: 'ergou', path, params: { chapter: Number(seg[1]) - 1 } };
  }
  if (path === '/finding-li-ergou') return { name: 'ergou', path, params: {} };
  if (seg[0] === 'watch') return { name: 'watch', path, params: {} };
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
  if (curtain.value !== 'closing') current.value = parse(location.hash);
});

export const route = readonly(current);
export const curtainPhase = readonly(curtain);
export const curtainTiming = { close: 300, open: 460 };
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

export function backTo(path) {
  if (curtain.value === 'closing') return;
  if (history.state?.previousPath === path) history.back();
  else replace(path);
}

export function enterWatchRoom(session) {
  sessionStorage.setItem('theater-room', JSON.stringify(session));
  history.pushState({ previousPath: current.value.path }, '', '#/watch');
  current.value = parse('#/watch');
  window.scrollTo({ top: 0, behavior: 'instant' });
}

export async function go(to, { animateSeat = false, grandEntrance = false } = {}) {
  const target = to.startsWith('#') ? to : '#' + to;
  if (navigating || target === (location.hash || '#/')) return;
  const previousPath = current.value.path;
  const sameHome = current.value.name === 'home' && parse(target).name === 'home';

  if (REDUCED.matches || grandEntrance || sameHome) {
    history.pushState({ previousPath }, '', target);
    current.value = { ...parse(target), animateSeat, grandEntrance: grandEntrance && !REDUCED.matches };
    if (!sameHome) window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }

  navigating = true;

  curtain.value = 'closing';
  await wait(curtainTiming.close);
  curtain.value = 'closed';

  history.pushState({ previousPath }, '', target);
  current.value = { ...parse(target), animateSeat };
  window.scrollTo({ top: 0, behavior: 'instant' });

  // 给新页面一帧去挂载，避免掀幕时看到半成品
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  curtain.value = 'opening';
  await wait(curtainTiming.open);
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
  if (n === 'shop' && current.value.path === '/shop/admission') return [...base, { label: '入席' }];
  if (n === 'shop') return base;
  if (n === 'shop-hall') return [...base, { label: '厅内选座', to: '/shop/hall' }];
  if (n === 'shop-seat') {
    return [...base, { label: '厅内选座', to: '/shop/hall' }, { label: current.value.params.id }];
  }
  return base;
});
