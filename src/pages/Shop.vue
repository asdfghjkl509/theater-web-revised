<script setup>
/* 小剧场 · 辛吉路的画材店。灯下语域：暖褐近黑的底，让米色笔刷标题与水彩人像发光。 */
import { ref, computed, onMounted } from 'vue';
import { loadSeats, ZONES } from '../seatData';
import { go, route, backTo } from '../router';

const admissionOnly = computed(() => route.value.path === '/shop/admission');
const openingPath = history.state?.previousPath === '/experiences' ? '/experiences' : '/';
import SectionHead from '../components/SectionHead.vue';
import SeatPlan from '../components/SeatPlan.vue';
import TicketBar from '../components/TicketBar.vue';
import LightButton from '../components/LightButton.vue';

const A = '/assets/art-shop/';

const cast = [
  {
    name: '卡路',
    file: 'kalu',
    role: '漫画家',
    bio: '年少成名的卡路每天都在画漫画，却渐渐忘了画画的快乐。回到辛吉留下的店里，他遇见了一个向自己讨要结局的少年。',
  },
  {
    name: '塞修',
    file: 'red-scarf',
    role: '漫画中的少年',
    bio: '塞修来自纳斯帕大陆，是辛吉和卡路笔下的主人公。他走出漫画，找到创造自己的卡路，坚持要他画完自己的故事。',
  },
  {
    name: '辛吉',
    file: 'knitwear',
    role: '画材店主人',
    bio: '在福利院长大的辛吉，曾和卡路一起画下《塞修战记》。多年以后，他把自己的画材店留给了这位童年好友。',
  },
];

const story =
  '漫画家卡路继承了童年好友辛吉的画材店。在这里，两人小时候画下的少年塞修竟从纸上走出来，要卡路给未完的漫画画一个结局。';

const active = ref('');
const current = computed(() => cast.find((p) => p.name === active.value));

const planData = ref(null);
const planError = ref('');
const chosen = ref(null);


onMounted(async () => {
  try {
    planData.value = await loadSeats();
    const previousSeat = history.state?.shopSeat;
    if (previousSeat) chosen.value = planData.value.seats.find(seat => seat.id === previousSeat) ?? null;
  } catch (e) {
    console.error(e);
    planError.value = '座位图数据加载失败。';
  }
});

function enterSeat() {
  if (!chosen.value) return;
  history.replaceState({ ...history.state, shopSeat: chosen.value.id }, '');
  go(`/shop/seat/${encodeURIComponent(chosen.value.id)}`, { animateSeat: true });
}

function scrollToPlan() {
  document.getElementById('plan')?.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  });
}

const leaves = Array.from({ length: 5 }, (_, i) => ({
  left: 8 + i * 19 + (i % 2) * 6 + '%',
  dur: 15 + i * 3.5 + 's',
  lag: -i * 4.2 + 's',
  drift: (i % 2 ? 1 : -1) * (5 + i * 2) + 'vw',
}));
</script>

<template>
  <div class="lamp grain shop" data-venue="small" :class="{ admission: admissionOnly }">
    <LightButton v-if="!admissionOnly" class="shop-back" variant="quiet" @click="backTo(openingPath)">返回剧目选择</LightButton>
    <template v-if="!admissionOnly">
    <!-- 银杏飘落 -->
    <svg
      v-for="(l, i) in leaves"
      :key="i"
      class="ginkgo"
      :style="{ left: l.left, '--dur': l.dur, '--lag': l.lag, '--drift': l.drift }"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        d="M12 22c-4 0-8-2.4-8-7 0-4 3-8.2 8-13 5 4.8 8 9 8 13 0 4.6-4 7-8 7z"
        fill="currentColor"
        opacity=".8"
      />
    </svg>

    <!-- ── 序 ─────────────────────────────────── -->
    <header class="hero" v-spotlight>
      <div class="wrap">
        <img class="title" :src="A + 'title.png'" alt="辛吉路的画材店" v-reveal />
        <p class="kind t-label" v-reveal="1">小剧场 · 音乐剧</p>
        <blockquote class="opening" v-reveal.group>
          <span>就算世界是牢笼</span>
          <span>至少我还有权利做梦</span>
        </blockquote>
        <div class="hero-acts" v-reveal="3">
          <LightButton variant="solid" @click="go('/shop/hall')">
            进入厅内选座
            <template #trail>↗</template>
          </LightButton>
          <!-- 不能用 href="#plan"：这是 hash 路由的站点，会被当成换路由 -->
          <LightButton @click="scrollToPlan">看座位图</LightButton>
        </div>
      </div>
      <div class="hero-glow" aria-hidden="true"></div>
    </header>

    <!-- ── 故事 ───────────────────────────────── -->
    <section class="wrap section story">
      <SectionHead title="故事" latin="Synopsis" />
      <p class="story-text t-body" v-reveal>{{ story }}</p>
    </section>

    <!-- ── 今日卡司 ────────────────────────────── -->
    <section class="wrap section cast-sec">
      <SectionHead title="今日卡司" latin="Today's cast" />
      <img class="cast-sign" :src="A + 'cast-sign.webp'" alt="" v-reveal />

      <div class="portraits" v-reveal.group>
        <button
          v-for="(p, i) in cast"
          :key="p.file"
          class="portrait stage-feedback"
          :style="{ '--lag': i * 0.14 + 's' }"
          :aria-label="p.name + '，查看人物简介'"
          :aria-expanded="active === p.name"
          @mouseenter="active = p.name"
          @mouseleave="active === p.name && (active = '')"
          @focus="active = p.name"
          @blur="active = ''"
          @click="active = active === p.name ? '' : p.name"
        >
          <span class="frame">
            <img :src="A + p.file + '.webp'" alt="" />
            <i class="shutter shutter-l" aria-hidden="true"></i>
            <i class="shutter shutter-r" aria-hidden="true"></i>
          </span>
          <span class="nameplate">{{ p.name }}</span>
        </button>
      </div>

      <div class="bio" aria-live="polite">
        <p v-if="current" class="bio-text">
          <b>{{ current.role }} · {{ current.name }}</b>
          {{ current.bio }}
        </p>
        <p v-else class="t-sm bio-hint">移到或点按人物，阅读角色简介。</p>
      </div>
    </section>

    </template>

    <!-- ── 座位图 ─────────────────────────────── -->
    <section id="plan" class="wrap section plan-sec">
      <LightButton v-if="admissionOnly" variant="quiet" @click="backTo('/venues')">返回剧场选择</LightButton>
      <SectionHead :title="admissionOnly ? '小剧场 · 入席' : '剧场座位图'" latin="Seating plan">
        <span class="t-sm count" v-if="planData">全场 {{ planData.seats.length }} 席</span>
      </SectionHead>

      <p v-if="planError" class="err t-body">{{ planError }}</p>

      <template v-else-if="planData">
        <div class="legend" v-reveal.group>
          <span v-for="(z, k) in ZONES" :key="k" :class="'lg lg-' + k">
            <i></i><b>{{ z.name }}</b
            >{{ z.note }}
          </span>
        </div>

        <div class="plan-hold" v-reveal>
          <SeatPlan :data="planData" :selected="chosen?.id || ''" @select="(s) => (chosen = s)" />
        </div>

        <p class="plan-note t-sm">
          平面图按实景场景的真实米制位置绘制，图上的每一张椅子都对应厅内的同一张。
        </p>
      </template>

      <p v-else class="t-sm breathe">正在载入座位图…</p>
    </section>

    <footer class="wrap foot">
      <hr class="hair" />
      <p class="t-sm">
        本页内容为剧目与席位信息。购票、演出排期等服务尚未接入。
      </p>
    </footer>

    <TicketBar
      v-if="chosen"
      :seat="chosen"
      :total="planData?.seats.length || 0"
      hint="在座位图上选择一个席位"
    >
      <LightButton variant="quiet" @click="chosen = null">取消</LightButton>
      <LightButton variant="solid" @click="enterSeat">
        入席 · 看这个视角
        <template #trail>↗</template>
      </LightButton>
    </TicketBar>
  </div>
</template>

<style scoped>
.shop-back { position: fixed; right: var(--gutter); top: 64px; z-index: var(--z-rail); }
.shop {
  min-height: 100dvh;
  padding-bottom: 120px;
  position: relative;
  overflow-x: clip;
}

.admission { padding-top: 64px; }

/* ── 序 ───────────────────────────────────── */
.hero {
  position: relative;
  display: grid;
  align-content: center;
  min-height: min(86dvh, 760px);
  padding-top: 64px;
  text-align: center;
  isolation: isolate;
}

.hero-glow {
  position: absolute;
  inset: 0;
  z-index: -2;
  pointer-events: none;
  background:
    radial-gradient(60% 46% at 50% 26%, rgb(255 168 104 / 0.13), transparent 70%),
    radial-gradient(40% 34% at 82% 78%, rgb(91 138 166 / 0.1), transparent 70%);
}

.title {
  width: min(560px, 76vw);
  margin: 0 auto;
  filter: drop-shadow(0 10px 34px rgb(0 0 0 / 0.6));
}

.kind {
  margin-top: var(--s5);
  color: var(--brass-500);
}

.opening {
  margin: var(--s6) 0 var(--s7);
  font: 400 clamp(17px, 2vw, 25px) / 1.85 var(--font-display);
  letter-spacing: 0.12em;
  color: #e4c8a0;
}

.opening span {
  display: block;
}

.hero-acts {
  display: flex;
  gap: var(--s3);
  justify-content: center;
  flex-wrap: wrap;
}

/* ── 故事 ─────────────────────────────────── */
.story-text {
  margin-top: var(--s6);
  max-width: 46em;
  font-size: clamp(15px, 1.5vw, 18px);
  color: var(--t2);
}

/* ── 卡司 ─────────────────────────────────── */
.cast-sign {
  display: block;
  width: clamp(100px, 11vw, 140px);
  margin: var(--s6) auto var(--s5);
  filter: drop-shadow(0 6px 16px rgb(0 0 0 / 0.55));
}

.portraits {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: clamp(10px, 3vw, 44px);
  max-width: 880px;
  margin: 0 auto;
}

.portrait {
  display: grid;
  gap: 10px;
  justify-items: center;
}

/* 画框：百叶窗在这上面开合 */
.frame {
  position: relative;
  display: block;
  width: 100%;
  overflow: hidden;
  border: clamp(3px, 0.55vw, 8px) ridge #7d6247;
  background: #d9bd97;
  box-shadow: 0 14px 30px rgb(0 0 0 / 0.5);
  perspective: 900px;
}

.frame img {
  width: 100%;
  aspect-ratio: 512 / 929;
  object-fit: cover;
  transition: transform var(--d4) var(--e-soft), filter var(--d3) var(--e-soft);
}

.portrait:hover .frame img,
.portrait:focus-visible .frame img {
  transform: scale(1.035);
  filter: brightness(1.06);
}

.shutter {
  position: absolute;
  inset-block: 0;
  width: 50.5%;
  background: #426579 url('/assets/art-shop/shutter.webp') center / 100% 100%;
  border: 1px solid #314b55;
  box-sizing: border-box;
  transform: rotateY(0);
  will-change: transform;
}

/* 默认是开着的：万一 IntersectionObserver 没跑，人像也不会被窗板挡住。
   动画只负责「从关到开」这一下，fill-mode both 让延迟期间保持关闭态。 */
.shutter-l {
  left: 0;
  transform-origin: left center;
  transform: rotateY(-112deg);
}

.shutter-r {
  right: 0;
  transform-origin: right center;
  transform: rotateY(112deg);
}

/* 滚动进入视野时才开窗 */
[data-reveal='in'] .shutter-l {
  animation: open-l 1.15s cubic-bezier(0.3, 0.06, 0.2, 1) both;
  animation-delay: calc(var(--lag, 0s) + 0.25s);
}

[data-reveal='in'] .shutter-r {
  animation: open-r 1.15s cubic-bezier(0.3, 0.06, 0.2, 1) both;
  animation-delay: calc(var(--lag, 0s) + 0.25s);
}

@keyframes open-l {
  from {
    transform: rotateY(0);
  }
  to {
    transform: rotateY(-112deg);
  }
}

@keyframes open-r {
  from {
    transform: rotateY(0);
  }
  to {
    transform: rotateY(112deg);
  }
}

.nameplate {
  padding: 4px 14px;
  font: 600 clamp(14px, 1.6vw, 20px) var(--font-display);
  letter-spacing: 0.16em;
  color: #263643;
  background: #f4e0b8;
  transform: rotate(-3deg);
  box-shadow: 0 3px 7px rgb(0 0 0 / 0.45);
}

.bio {
  min-height: 86px;
  margin-top: var(--s6);
  text-align: center;
}

.bio-text {
  max-width: 44em;
  margin: 0 auto;
  font-size: var(--fs-body);
  line-height: var(--lh-body);
  color: var(--t2);
  animation: unveil var(--d2) var(--e-out);
}

.bio-text b {
  color: var(--brass-400);
  margin-right: 10px;
}

.bio-hint {
  color: var(--t3);
}

@keyframes unveil {
  from {
    opacity: 0;
    transform: translateY(5px);
  }
}

/* ── 座位图 ───────────────────────────────── */
.count {
  color: var(--t3);
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s5);
  margin: var(--s5) 0 var(--s6);
}

.lg {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-size: var(--fs-sm);
  color: var(--t3);
}

.lg b {
  color: var(--t1);
  font-weight: 400;
  font-family: var(--font-display);
  letter-spacing: 0.08em;
  margin-right: 4px;
}

.lg i {
  width: 9px;
  height: 9px;
  border-radius: 2px;
}

.lg-A i {
  background: var(--zone-a);
}

.lg-B i {
  background: var(--zone-b);
}

.lg-C i {
  background: var(--zone-c);
}

.plan-hold {
  padding: clamp(14px, 3vw, 34px);
  background: radial-gradient(ellipse at 50% 42%, #1d1710, #110d09);
  border: 1px solid var(--hair);
}

.plan-note {
  margin-top: var(--s4);
  color: var(--t3);
}

.err {
  margin-top: var(--s5);
  color: #d99a8e;
}

/* ── 页脚 ─────────────────────────────────── */
.foot {
  padding-top: var(--s7);
}

.foot p {
  margin-top: var(--s5);
  color: var(--t3);
}

/*@media (max-width: 720px) {
  .portraits {
    gap: 8px;
  }
  .nameplate {
    padding: 3px 8px;
    letter-spacing: 0.08em;
  }
  .bio {
    min-height: 110px;
  }
  .hero {
    min-height: 72dvh;
  }
}

/* 减少动态时窗板直接保持开启态，不播开合 */
@media (prefers-reduced-motion: reduce) {
  [data-reveal] .shutter-l,
  [data-reveal] .shutter-r {
    animation: none;
  }
}
</style>

