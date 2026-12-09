/* 滚动入场共用一个 IntersectionObserver，追光通过 rAF 更新。 */

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');

/* ── v-reveal：滚动入场（落光）──────────────────
 *   v-reveal              元素自己入场
 *   v-reveal.group        直接子元素依次入场，自动写 --i
 *   v-reveal="3"          手动指定序号
 *   v-reveal.left/.right  横向落光
 */
let io = null;

function observer() {
  if (io) return io;
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        el.dataset.reveal = 'in';
        io.unobserve(el);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.06 }
  );
  return io;
}

function arm(el, index, mods) {
  el.dataset.reveal = 'pending';
  if (index != null) el.style.setProperty('--i', index);
  if (mods.left) el.classList.add('from-left');
  if (mods.right) el.classList.add('from-right');
  observer().observe(el);
}

export const reveal = {
  mounted(el, binding) {
    if (REDUCED.matches) return;
    const mods = binding.modifiers || {};
    if (mods.group) {
      [...el.children].forEach((child, i) => arm(child, i, mods));
    } else {
      arm(el, binding.value ?? 0, mods);
    }
  },
  unmounted(el) {
    if (!io) return;
    io.unobserve(el);
    [...el.children].forEach((c) => io.unobserve(c));
  },
};

/* ── v-spotlight：跟随指针的追光，写 --mx/--my ───── */
export const spotlight = {
  mounted(el) {
    if (REDUCED.matches || matchMedia('(pointer: coarse)').matches) return;
    let frame = 0;
    const move = (e) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
        el.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
      });
    };
    el.classList.add('spotlight');
    el.addEventListener('pointermove', move);
    el._spot = move;
  },
  unmounted(el) {
    if (el._spot) el.removeEventListener('pointermove', el._spot);
  },
};

export function install(app) {
  app.directive('reveal', reveal);
  app.directive('spotlight', spotlight);
}
