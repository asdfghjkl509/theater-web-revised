/* 三个指令，承载设计契约里的「落光 / 磁吸 / 追光」。
 * 全部共用一个 IntersectionObserver 和一条 rAF，不给每个元素开监听。 */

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
        // 动画跑完摘掉 will-change，别让合成层常驻
        const total = 900 + (Number(el.style.getPropertyValue('--i')) || 0) * 60;
        setTimeout(() => {
          if (el.isConnected) el.dataset.reveal = 'done';
        }, total + 80);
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

/* ── v-magnetic：主按钮向指针方向轻微位移 ─────────
 *   v-magnetic        默认 5px
 *   v-magnetic="8"    自定义幅度
 */
export const magnetic = {
  mounted(el, binding) {
    if (REDUCED.matches || matchMedia('(pointer: coarse)').matches) return;
    const strength = Number(binding.value) || 5;
    let frame = 0;

    const move = (e) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        const clamp = (v) => Math.max(-1, Math.min(1, v));
        el.style.transform = `translate3d(${clamp(dx) * strength}px, ${clamp(dy) * strength}px, 0)`;
      });
    };
    const leave = () => {
      cancelAnimationFrame(frame);
      el.style.transform = '';
    };

    el.classList.add('magnetic');
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el._magnetic = { move, leave };
  },
  unmounted(el) {
    if (!el._magnetic) return;
    el.removeEventListener('pointermove', el._magnetic.move);
    el.removeEventListener('pointerleave', el._magnetic.leave);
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
  app.directive('magnetic', magnetic);
  app.directive('spotlight', spotlight);
}
