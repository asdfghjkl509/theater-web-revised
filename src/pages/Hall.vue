<script setup>
/* 大剧场 · 入席。沿用既有的 theater.js 三维流程（二维选座 → 确认 → 推镜入席），
 * 这里只负责新的外壳、选座图与落座后的面板。 */
import { reactive, ref, computed, onMounted, onBeforeUnmount, shallowRef } from 'vue';
import { createTheater } from '../theater';
import { describeSeat } from '../seats';
import { go, backTo } from '../router';
import SectionHead from '../components/SectionHead.vue';
import TicketBar from '../components/TicketBar.vue';
import LightButton from '../components/LightButton.vue';
import GrandEntrance from '../components/GrandEntrance.vue';
import StageSnow from '../components/StageSnow.vue';
import { entranceAsset, entranceQuote } from '../grandEntrance';

const props = defineProps({ grandEntrance: Boolean });
const showEntrance = ref(props.grandEntrance);
const replaying = ref(false);

function replayEntrance() {
  replaying.value = true;
  showEntrance.value = true;
}

function closeEntrance() {
  showEntrance.value = false;
  replaying.value = false;
}
const backdrop = { '--stage-image': 'url(' + entranceAsset('stage') + ')' };

const host = ref();
const plan = ref();
const theater = shallowRef(null);
const pickedId = ref('');
const hovered = ref('');
const panel = ref('');
const initializing = ref(false);
let active = true;
let seatRequest = 0;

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
  if (!pickedId.value || initializing.value) return;
  const request = ++seatRequest;
  ui.error = '';
  ui.state = 'LOADING';
  try {
    if (!theater.value) {
      initializing.value = true;
      const instance = await createTheater(host.value, ui);
      if (!active || request !== seatRequest) {
        instance.dispose();
        if (active) ui.state = 'MAP';
        return;
      }
      theater.value = instance;
    }
    theater.value.reset();
    theater.value.select(pickedId.value);
  } catch (e) {
    if (!active || request !== seatRequest) return;
    console.error(e);
    ui.error = '三维剧场加载失败，请重试或返回座位图。';
    ui.state = 'MAP';
  } finally {
    initializing.value = false;
  }
}

function backToMap() {
  seatRequest++;
  const label = ui.selected;
  theater.value?.reset();
  ui.selected = label;
  ui.state = 'MAP';
  ui.context.viewMode = 'selection';
}

onMounted(loadMap);
onBeforeUnmount(() => { active = false; theater.value?.dispose(); });

const onMap = computed(() => ui.state === 'MAP');
</script>

<template>
  <div class="hall" :data-state="ui.state">
    <div v-if="onMap" class="map-background" :style="backdrop" aria-hidden="true">
      <StageSnow v-if="!showEntrance" />
    </div>
    <div
      ref="host"
      class="scene scene-fade"
      :class="{ hidden: ['MAP', 'MAP_LOADING', 'LOADING'].includes(ui.state) }"
      aria-label="三维剧场"
    ></div>
    <div v-if="!onMap" class="edge-vignette" aria-hidden="true"></div>

    <!-- ── 选座 ───────────────────────────────── -->
    <div v-if="onMap" class="atlas" :class="{ 'map-ready': !showEntrance }" :inert="showEntrance">
      <section class="picker">
        <SectionHead title="选择席位" latin="Seating plan" align="center" />
        <button class="replay-entrance" type="button" @click="replayEntrance">重播动画</button>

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
        <div class="map-actions">
          <p role="status">{{ picked?.label || '请选择一个席位' }}</p>
          <div class="map-buttons">
            <LightButton variant="quiet" @click="backTo('/venues')">返回剧场选择</LightButton>
            <LightButton variant="solid" :disabled="!pickedId || initializing" @click="enter">确认席位</LightButton>
          </div>
        </div>
      </section>
      <p class="map-quote">{{ entranceQuote }}</p>
    </div>

    <!-- ── 载入 ───────────────────────────────── -->
    <div v-if="['LOADING', 'MAP_LOADING'].includes(ui.state)" class="overlay">
      <p class="t-d3 breathe">正在为您准备一席光影</p>
      <div class="bar">
        <i class="progress-line" :style="{ transform: `scaleX(${ui.progress / 100})` }"></i>
      </div>
      <small class="t-sm">{{ ui.progress }}% · 加载剧场</small>
      <LightButton v-if="ui.state === 'LOADING'" @click="backToMap">返回选座</LightButton>
      <LightButton v-else @click="backTo('/venues')">返回剧场选择</LightButton>
    </div>

    <!-- ── 入席中 ─────────────────────────────── -->
    <div v-if="ui.state === 'CAMERA_TRANSITION'" class="travel">
      <span class="t-label">正在入席</span>
      <strong class="t-d3">{{ ui.selected }}</strong>
      <LightButton @click="backToMap">返回选座</LightButton>
    </div>

    <!-- ── 开场 ───────────────────────────────── -->
    <div v-if="ui.state === 'LIGHT_REVEAL'" class="skip">
      <LightButton variant="quiet" @click="theater?.skip()">跳过开场</LightButton>
    </div>

    <div v-if="ui.state === 'MODULE_READY'" class="seat-look">
      <span>拖动环看</span>
      <LightButton variant="quiet" @click="theater?.lookAtStage()">看向舞台</LightButton>
    </div>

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
        <p class="t-body">{{ extras.find((m) => m.title === panel)?.body }}</p>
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
      v-if="ui.state === 'MODULE_READY'"
      :seat="picked"
      :total="ui.seats.length"
      hint="请选择一个席位"
    >
      <LightButton :aria-expanded="settings" @click="settings = !settings">探索与设置</LightButton><LightButton @click="settings = false; backToMap()">返回选座</LightButton>
    </TicketBar>
    <Transition name="entrance">
      <GrandEntrance v-if="showEntrance" :back-label="replaying ? '返回选座' : '返回剧场选择'" @complete="closeEntrance" @back="replaying ? closeEntrance() : backTo('/venues')" />
    </Transition>
  </div>
</template>

<style scoped>
.hall-settings { position: absolute; z-index: 6; right: var(--gutter); top: 120px; display: grid; gap: var(--s3); background: var(--ink-950); border: 1px solid var(--hair); padding: var(--s4); }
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
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(4px, 1.5vh, 14px);
  padding: clamp(48px, 8vh, 76px) var(--gutter) max(8px, env(safe-area-inset-bottom));
  opacity: 0;
}

.map-background {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.map-background::before {
  content: '';
  position: absolute;
  inset: 0;
  transform: scale(1.06);
  background: linear-gradient(#05080965, #0508099c), var(--stage-image) center / cover;
}
@media (orientation: portrait) {
  .map-background::before { inset: 7.3% 0 auto; height: 74%; mask-image: linear-gradient(transparent, #000 15%, #000 78%, transparent); }
}

.map-ready { opacity: 1; }
.replay-entrance { align-self: center; color: var(--brass-400); padding: 4px 12px; font-size: var(--fs-sm); border: 1px solid var(--hair-strong); border-radius: 4px; }
.replay-entrance:hover, .replay-entrance:focus-visible { border-color: currentColor; }
.map-ready { animation: reveal-map .7s .13s both; }
.entrance-leave-active { transition: opacity .62s ease; }
.entrance-leave-to { opacity: 0; }
@keyframes reveal-map { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .map-ready { animation: none; }
  .entrance-leave-active { transition: none; }
}

.picker {
  display: flex;
  flex-direction: column;
  justify-content: center;
  flex: 0 1 auto;
  min-height: 0;
  min-width: 0;
  width: min(100%, 1010px);
  margin-inline: auto;
  padding: clamp(8px, 1.7vh, 20px) clamp(12px, 4vw, 46px);
  border: 1px solid #f9e5b44d;
  border-radius: 18px;
  background: linear-gradient(155deg, #d2dfd224, #101a19a3 52%, #0a1113bd);
  backdrop-filter: blur(13px) saturate(.88);
  box-shadow: 0 18px 58px #02050780, inset 0 1px #fff1cc26;
}
.picker > :not(.plan-scroll) { flex-shrink: 0; }
.picker :deep(.head) { padding-bottom: 5px; gap: 0; }
.picker :deep(.head h2) { font-size: clamp(21px, 4.8vh, 40px); }

.legend {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: clamp(10px, 2vw, 32px);
  padding-top: var(--s2);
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
  flex: 1 1 42vh;
  min-height: 0;
  max-height: 42vh;
  container-type: size;
  margin: clamp(4px, 1vh, 10px) 0 4px;
  overflow-x: auto;
  overflow-y: hidden;
}

.plan-scroll svg {
  display: block;
  width: 100%;
  height: 100%;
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
  margin: 0;
  color: var(--t2);
  text-align: center;
}

.map-actions, .map-buttons { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.map-actions { justify-content: space-between; border-top: 1px solid var(--hair); margin-top: 12px; padding-top: 10px; }
.map-actions p { margin: 0; color: var(--t2); font-size: var(--fs-sm); }
.map-buttons :deep(button) { min-height: 38px; padding: 7px 11px; }

.map-quote {
  margin: 0;
  text-align: center;
  white-space: pre;
  font-family: 'Songti SC', 'Noto Serif CJK SC', SimSun, serif;
  font-size: clamp(17px, 2.7vw, 32px);
  font-weight: 600;
  letter-spacing: .125em;
  color: #ffe5ac;
  text-shadow: 0 0 16px #edaa4c75, 0 2px 5px #030805;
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
.seat-look {
  position: absolute;
  top: 72px;
  right: var(--gutter);
  display: flex;
  align-items: center;
  gap: var(--s2);
  color: var(--t2);
  font-size: var(--fs-sm);
  pointer-events: none;
}

.seat-look button {
  pointer-events: auto;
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
  .atlas { padding-inline: 12px; }
  .picker {
    padding-inline: 12px;
  }
  .plan-scroll svg {
    width: max(100%, 132cqh);
  }
  .hint { display: none; }
  .pan {
    display: block;
  }
}
@media (max-width: 520px) {
  .map-actions { justify-content: center; }
}
@media (max-height: 540px) {
  .atlas { padding-top: 44px; }
  .legend { gap: 4px 10px; padding-top: 3px; }
  .hint { display: none; }
  .map-actions { margin-top: 3px; padding-top: 3px; }
  .map-buttons :deep(button) { min-height: 30px; }
}
@media (orientation: landscape) {
  .atlas { justify-content: center; }
  .picker { position: relative; width: min(94%, 940px); }
  .picker :deep(.head) { order: 2; padding-bottom: 2px; transform: translateY(-3.5vh); }
  .picker :deep(.head h2) { font-size: clamp(20px, 3.8vh, 33px); }
  .picker :deep(.head em) { display: none; }
  .replay-entrance { position: absolute; top: 9px; right: 12px; }
  .legend { padding-top: 3px; }
  .plan-scroll svg { height: 73%; }
  .hint, .pan { order: 3; }
  .map-actions { order: 4; }
}
@media (orientation: landscape) and (max-height: 540px) {
  .replay-entrance { position: static; order: 3; }
  .plan-scroll svg { height: 100%; }
  .picker :deep(.head) { transform: none; }
}
</style>

