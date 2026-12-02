<script setup>
/* 大剧场 · 入席。沿用既有的 theater.js 三维流程（二维选座 → 确认 → 推镜入席），
 * 这里只负责新的外壳、选座图与落座后的面板。 */
import { reactive, ref, computed, onMounted, onBeforeUnmount, shallowRef } from 'vue';
import { createTheater } from '../theater';
import { describeSeat } from '../seats';
import { go } from '../router';
import SectionHead from '../components/SectionHead.vue';
import TicketBar from '../components/TicketBar.vue';
import LightButton from '../components/LightButton.vue';

const host = ref();
const plan = ref();
const theater = shallowRef(null);
const pickedId = ref('');
const hovered = ref('');
const panel = ref('');

const ui = reactive({
  state: 'MAP_LOADING',
  progress: 0,
  error: '',
  seats: [],
  hover: '',
  selected: '',
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  lowQuality: false,
  context: { theaterId: 'main', seatId: null, cameraPresetId: 'seat-eye', roomId: null, viewMode: 'selection' },
});

const modules = [
  { title: '人物与故事', sub: '戏剧舞台沉浸馆', body: '走进辛吉路的画材店，认识三位角色，浏览座位与观演视角。', to: '/shop' },
  { title: '旋律与共鸣', sub: '音乐声场沉浸馆', body: '倾听器乐、声乐与舞台音乐。音乐作品库尚未接入，当前不会自动播放音频。' },
  { title: '精选展演', sub: '与一场好戏相遇', body: '精选展演将汇集不同门类的艺术作品。当前已完成剧场入席体验，展演内容待接入。' },
];

const settings = ref(false);
const extras = [
  { title: 'AI 艺术导赏', body: 'AI 艺术导赏尚未接入。' },
  { title: '实时共赏', body: '多人共赏尚未接入。' },
  { title: '探索艺术', to: '/shop' },
];
const picked = computed(() => ui.seats.find((s) => s.id === pickedId.value) || null);
const floors = computed(() =>
  [0, 1, 2].map((level) => ({
    level,
    name: ['主层池座', '一层楼座', '二层楼座'][level],
    seats: ui.seats.filter((s) => s.level === level),
  }))
);

// 把叠在一起的楼座向两侧展开，放进同一张俯视图里
const px = (s) => 450 + s.x * 20 + Math.sign(s.x) * ([0, 30, 110][s.level] || 0);
const py = (s) => 70 + (s.z + 12) * 12;

async function loadMap() {
  ui.error = '';
  ui.state = 'MAP_LOADING';
  try {
    const r = await fetch('/assets/seat_manifest.json');
    if (!r.ok) throw new Error('manifest ' + r.status);
    ui.seats = (await r.json()).seats.map(describeSeat);
    ui.state = 'MAP';
    requestAnimationFrame(() => {
      const el = plan.value;
      if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    });
  } catch (e) {
    console.error(e);
    ui.error = '座位图加载失败，请重试。';
    ui.state = 'MAP';
  }
}

async function enter() {
  if (!pickedId.value) return;
  ui.error = '';
  ui.state = 'LOADING';
  try {
    if (!theater.value) theater.value = await createTheater(host.value, ui);
    theater.value.reset();
    theater.value.select(pickedId.value);
  } catch (e) {
    console.error(e);
    ui.error = '三维剧场加载失败，请重试或返回座位图。';
    ui.state = 'MAP';
  }
}

function backToMap() {
  const label = ui.selected;
  theater.value?.reset();
  ui.selected = label;
  ui.state = 'MAP';
  ui.context.viewMode = 'selection';
}

onMounted(loadMap);
onBeforeUnmount(() => theater.value?.dispose());

const onMap = computed(() => ui.state === 'MAP');
</script>

<template>
  <div class="hall" :data-state="ui.state">
    <div
      ref="host"
      class="scene scene-fade"
      :class="{ hidden: ['MAP', 'MAP_LOADING', 'LOADING'].includes(ui.state) }"
      aria-label="三维剧场"
    ></div>
    <div v-if="!onMap" class="edge-vignette" aria-hidden="true"></div>

    <!-- ── 选座 ───────────────────────────────── -->
    <div v-if="onMap" class="atlas">
      <aside class="curtain-side" aria-hidden="true">
        <div class="curtain-art"></div>
        <div class="overture">
          <em class="t-latin" lang="en">Overture</em>
          <h1 class="t-d1">入席</h1>
          <p class="t-sm">选定座位，从你的视角看向舞台。</p>
        </div>
      </aside>

      <section class="picker">
        <SectionHead title="选择席位" latin="Seating plan" />

        <p v-if="ui.error" class="err t-body">
          {{ ui.error }}
          <button class="relink" @click="loadMap">重新加载</button>
        </p>

        <template v-else>
          <div class="legend">
            <span v-for="f in floors" :key="f.level" :class="'lg level-' + f.level">
              <i></i>{{ f.name }} <b class="t-num">{{ f.seats.length }}</b>
            </span>
          </div>

          <div ref="plan" class="plan-scroll">
            <svg viewBox="0 0 900 400" role="group" aria-label="全剧场俯视选座图，含主层与两层楼座">
              <path class="aisle" d="M20 82 Q450 -13 880 82 M450 49 V378" />
              <path class="stage-lip" d="M270 42 Q450 18 630 42 L630 48 Q450 24 270 48Z" />
              <text x="450" y="21" text-anchor="middle" class="stage-label">舞 台</text>

              <g v-for="s in ui.seats" :key="s.id" :transform="`translate(${px(s)},${py(s)})`">
                <g
                  class="seat-mark"
                  :class="'level-' + s.level"
                  :data-chosen="pickedId === s.id"
                  role="button"
                  tabindex="0"
                  :aria-label="s.label"
                  :aria-pressed="pickedId === s.id"
                  @click="pickedId = s.id"
                  @keydown.enter.prevent="pickedId = s.id"
                  @keydown.space.prevent="pickedId = s.id"
                  @mouseenter="hovered = s.label"
                  @mouseleave="hovered = ''"
                  @focus="hovered = s.label"
                  @blur="hovered = ''"
                >
                  <title>{{ s.label }}</title>
                  <rect x="-7.5" y="-6" width="15" height="12" rx="2" />
                  <path d="M-5 3 H5" />
                </g>
              </g>
            </svg>
          </div>

          <p class="hint t-sm" aria-live="polite">
            {{ hovered || '面向舞台：中轴 1 座，右侧双号，左侧单号。楼座向两侧展开，颜色表示楼层。' }}
          </p>
          <p class="pan t-sm">左右滑动座位图可查看两侧楼座。</p>
        </template>
      </section>
    </div>

    <!-- ── 载入 ───────────────────────────────── -->
    <div v-if="['LOADING', 'MAP_LOADING'].includes(ui.state)" class="overlay">
      <p class="t-d3 breathe">正在为您准备一席光影</p>
      <div class="bar">
        <i class="progress-line" :style="{ transform: `scaleX(${ui.progress / 100})` }"></i>
      </div>
      <small class="t-sm">{{ ui.progress }}% · 加载剧场</small>
    </div>

    <!-- ── 入席中 ─────────────────────────────── -->
    <div v-if="ui.state === 'CAMERA_TRANSITION'" class="travel">
      <span class="t-label">正在入席</span>
      <strong class="t-d3">{{ ui.selected }}</strong>
    </div>

    <!-- ── 开场 ───────────────────────────────── -->
    <div v-if="ui.state === 'LIGHT_REVEAL'" class="skip">
      <LightButton variant="quiet" @click="theater?.skip()">跳过开场</LightButton>
    </div>

    <!-- ── 落座后 ─────────────────────────────── -->
    <section v-if="ui.state === 'MODULE_READY'" class="portals">
      <button
        v-for="(m, i) in modules"
        :key="m.title"
        class="portal"
        :style="{ '--i': i }"
        @click="m.to ? go(m.to) : (panel = m.title)"
      >
        <small class="t-label">{{ m.sub }}</small>
        <strong class="t-d3">{{ m.title }}</strong>
        <span>{{ m.to ? '前往 ↗' : '了解 ↗' }}</span>
      </button>
    </section>

    <!-- ── 模块说明 ───────────────────────────── -->
    <div
      v-if="panel"
      class="modal"
      role="dialog"
      aria-modal="true"
      :aria-label="panel"
      @click.self="panel = ''"
      @keydown.esc="panel = ''"
    >
      <article>
        <button class="close" autofocus @click="panel = ''">关闭 ×</button>
        <h2 class="t-d2">{{ panel }}</h2>
        <p class="t-body">{{ [...modules, ...extras].find((m) => m.title === panel)?.body }}</p>
        <LightButton @click="panel = ''">返回剧场</LightButton>
      </article>
    </div>

    <!-- ── 票根 ───────────────────────────────── -->
    <aside v-if="settings && ui.state === 'MODULE_READY'" class="hall-settings">
      <label><input type="checkbox" v-model="ui.reduced"> 减少镜头动态</label>
      <label><input type="checkbox" v-model="ui.lowQuality" @change="theater.quality()"> 节能画质</label>
      <LightButton v-for="m in extras" :key="m.title" @click="settings = false; m.to ? go(m.to) : (panel = m.title)">{{ m.title }}</LightButton>
    </aside>
    <TicketBar
      v-if="onMap || ui.state === 'MODULE_READY'"
      :seat="picked"
      :total="ui.seats.length"
      hint="请选择一个席位"
    >
      <template v-if="onMap">
        <LightButton variant="quiet" @click="go('/')">返回首页</LightButton>
        <LightButton variant="solid" :disabled="!pickedId" @click="enter">
          确认席位 · 进入剧院
          <template #trail>↗</template>
        </LightButton>
      </template>
      <template v-else>
        <LightButton :aria-expanded="settings" @click="settings = !settings">探索与设置</LightButton><LightButton @click="settings = false; backToMap()">重新选座</LightButton>
      </template>
    </TicketBar>
  </div>
</template>

<style scoped>
.hall-settings { position: absolute; z-index: 6; right: var(--gutter); top: 70px; display: grid; gap: var(--s3); background: var(--ink-950); border: 1px solid var(--hair); padding: var(--s4); }
.hall {
  position: fixed;
  inset: 0;
  background: var(--ink-950);
  overflow: hidden;
}

.scene {
  position: absolute;
  inset: 0;
}

.scene.hidden {
  visibility: hidden;
  opacity: 0;
}

.scene :deep(canvas) {
  display: block;
  touch-action: none;
}

.edge-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 46%, transparent 46%, rgb(7 8 10 / 0.7) 100%);
}

/* ── 选座版面 ───────────────────────────────── */
.atlas {
  position: absolute;
  inset: 0 0 96px;
  display: grid;
  grid-template-columns: 34% minmax(0, 1fr);
  overflow: auto;
}

.curtain-side {
  position: relative;
  border-right: 1px solid var(--hair);
  overflow: hidden;
}

.curtain-art {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(0deg, rgb(12 14 17 / 0.85), transparent 58%),
    url('/assets/velvet.webp') center / cover;
}

.overture {
  position: absolute;
  inset: auto 8% 10% 12%;
}

.overture h1 {
  margin: 14px 0 18px;
  color: var(--t1);
}

.picker {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  padding: 88px var(--gutter) var(--s7);
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: clamp(10px, 2vw, 32px);
  padding-top: var(--s5);
}

.lg {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--fs-sm);
  color: var(--t2);
}

.lg i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--seat);
}

.lg b {
  color: var(--t3);
}

.level-0 {
  --seat: var(--zone-a);
}

.level-1 {
  --seat: var(--zone-b);
}

.level-2 {
  --seat: var(--zone-c);
}

.plan-scroll {
  margin: clamp(20px, 5vh, 64px) 0 10px;
  overflow-x: auto;
}

.plan-scroll svg {
  display: block;
  width: 100%;
  max-height: 50vh;
}

.stage-lip {
  fill: var(--brass-500);
}

.stage-label {
  fill: var(--t2);
  font-size: 13px;
  letter-spacing: 4px;
  font-family: var(--font-display);
}

.aisle {
  fill: none;
  stroke: var(--hair-strong);
  stroke-width: 0.85;
  stroke-dasharray: 2 6;
}

.seat-mark rect {
  fill: var(--seat);
  stroke: #171d1e;
  stroke-width: 1.5;
}

.seat-mark path {
  stroke: rgb(25 23 25 / 0.4);
  stroke-width: 1.3;
}

.seat-mark:focus-visible rect {
  stroke: #fff;
  stroke-width: 2;
}

.seat-mark[data-chosen='true'] rect {
  fill: #fff;
  stroke: var(--brass-400);
  stroke-width: 2.5;
}

.hint,
.pan {
  color: var(--t3);
}

.pan {
  display: none;
}

.err {
  margin-top: var(--s5);
  color: #d99a8e;
}

.relink {
  margin-left: 10px;
  color: var(--brass-400);
  text-decoration: underline;
  text-underline-offset: 4px;
}

/* ── 覆盖层 ─────────────────────────────────── */
.overlay {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: var(--s4);
  background: var(--ink-950);
  text-align: center;
  padding: var(--gutter);
}

.bar {
  width: min(280px, 60vw);
  height: 1px;
  background: var(--hair-strong);
  overflow: hidden;
}

.bar i {
  display: block;
  height: 100%;
  background: var(--brass-400);
}

.travel {
  position: absolute;
  left: 50%;
  top: 44%;
  transform: translateX(-50%);
  display: grid;
  justify-items: center;
  gap: var(--s2);
  text-align: center;
}

.skip {
  position: absolute;
  right: var(--gutter);
  top: 80px;
}

/* ── 落座后的入口 ───────────────────────────── */
.portals {
  position: absolute;
  inset: auto 8% 128px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: var(--s4);
}

.portal {
  display: grid;
  gap: 10px;
  text-align: left;
  padding: var(--s5);
  background: color-mix(in srgb, var(--ink-850) 72%, transparent);
  backdrop-filter: blur(14px);
  border-top: 1px solid var(--hair-strong);
  animation: arrive var(--d4) var(--e-out) both;
  animation-delay: calc(var(--i) * 0.11s);
  transition: transform var(--d2) var(--e-soft), background-color var(--d2) var(--e-soft);
}

.portal:hover {
  transform: translateY(-4px);
  background: color-mix(in srgb, var(--ink-800) 86%, transparent);
}

.portal span {
  font-size: var(--fs-sm);
  color: var(--brass-400);
  letter-spacing: 0.14em;
}

@keyframes arrive {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
}

/* ── 模块弹层 ───────────────────────────────── */
.modal {
  position: absolute;
  inset: 0;
  z-index: var(--z-modal);
  display: grid;
  place-items: center;
  background: var(--veil);
  backdrop-filter: blur(10px);
  padding: var(--s5);
}

article {
  position: relative;
  display: grid;
  gap: var(--s5);
  justify-items: start;
  width: min(600px, 100%);
  padding: var(--s8) var(--s7) var(--s7);
  background: var(--ink-850);
  border: 1px solid var(--hair-strong);
}

.close {
  position: absolute;
  right: 14px;
  top: 14px;
  padding: 7px 11px;
  font-size: var(--fs-sm);
  color: var(--t2);
}

/* ── 响应式 ─────────────────────────────────── */
@media (max-width: 860px) {
  .atlas {
    grid-template-columns: 1fr;
  }
  .curtain-side {
    height: clamp(160px, 24vh, 240px);
    border-right: 0;
    border-bottom: 1px solid var(--hair);
  }
  .overture {
    inset: auto 6% 12% 6%;
  }
  .picker {
    padding: var(--s6) var(--s4) var(--s7);
  }
  .plan-scroll svg {
    min-width: 660px;
    max-height: none;
  }
  .pan {
    display: block;
  }
  .portals {
    inset: auto 4% 132px;
    grid-template-columns: 1fr;
    gap: var(--s2);
  }
  .portal {
    padding: var(--s4);
  }
}
</style>

