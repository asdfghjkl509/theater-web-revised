<script setup>
/* 大剧场 · 入席。沿用既有的 theater.js 三维流程（二维选座 → 确认 → 推镜入席），
 * 这里只负责新的外壳、选座图与落座后的面板。 */
import { reactive, ref, computed, nextTick, onMounted, onBeforeUnmount, shallowRef, watch } from 'vue';
import { describeSeat } from '../seats';
import { go, backTo, enterWatchRoom } from '../router';
import SectionHead from '../components/SectionHead.vue';
import TicketBar from '../components/TicketBar.vue';
import LightButton from '../components/LightButton.vue';
import GrandEntrance from '../components/GrandEntrance.vue';
import StageSnow from '../components/StageSnow.vue';
import ChapterGuide from '../components/ChapterGuide.vue';
import { rememberWatchSeat } from '../watchSeats';
import CoWatchEntry from '../components/CoWatchEntry.vue';
import GuideAudio from '../components/GuideAudio.vue';
import { entranceAsset, entranceQuote } from '../grandEntrance';

const props = defineProps({ grandEntrance: Boolean });
const showEntrance = ref(props.grandEntrance);
const replaying = ref(false);
const backPath = ['/', '/experiences'].includes(history.state?.previousPath)
  ? history.state.previousPath : '/venues';
const backLabel = backPath === '/venues' ? '返回剧场选择' : '返回剧目选择';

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
const lifetime = new AbortController();
let manifest;
let preparing;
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
const guideOpen = ref(false);
const guideTrigger = ref();
const ticketBar = ref();
const ticketHeight = ref(0);
const audioTracks = reactive({});
const moduleButtons = ref();
const moduleClose = ref();
const dockOpen = ref(false);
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
    const r = await fetch('/assets/seat_manifest.json', { signal: lifetime.signal });
    if (!r.ok) throw new Error('manifest ' + r.status);
    manifest = await r.json();
    if (!active) return;
    ui.seats = manifest.seats.map(describeSeat);
    ui.state = 'MAP';
    requestAnimationFrame(() => {
      const el = plan.value;
      if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    });
    void prepareTheater().catch(() => {});
  } catch (e) {
    if (!active) return;
    console.error(e);
    ui.error = '座位图加载失败，请重试。';
    ui.state = 'MAP';
  }
}

function prepareTheater() {
  if (!preparing) {
    ui.progress = 0;
    preparing = import('../theater').then(async ({ createTheater }) => {
      lifetime.signal.throwIfAborted();
      const instance = await createTheater(host.value, ui, {
        manifest,
        signal: lifetime.signal,
        preload: true,
      });
      if (!active) {
        instance.dispose();
        return;
      }
      theater.value = instance;
      return instance;
    }).catch(error => {
      preparing = undefined;
      throw error;
    });
  }
  return preparing;
}

async function enter() {
  if (!pickedId.value || ui.state !== 'MAP') return;
  const request = ++seatRequest;
  const seatId = pickedId.value;
  ui.error = '';
  ui.state = 'LOADING';
  try {
    const instance = await prepareTheater();
    if (!active || request !== seatRequest) return;
    instance.reset();
    instance.select(seatId);
  } catch (e) {
    if (!active || request !== seatRequest) return;
    console.error(e);
    ui.error = '三维剧场加载失败，请重试或返回座位图。';
    ui.state = 'MAP';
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
onBeforeUnmount(() => {
  active = false;
  lifetime.abort();
  theater.value?.dispose();
  Object.values(audioTracks).forEach((track) => URL.revokeObjectURL(track.url));
});

const onMap = computed(() => ui.state === 'MAP');

watch(() => ui.state, (state) => {
  if (state === 'MODULE_READY') rememberWatchSeat('grand', ui.context.seatId);
  if (state !== 'MODULE_READY') {
    guideOpen.value = false;
    panel.value = '';
  }
});

function chooseAudio(id, file) {
  const previous = audioTracks[id];
  audioTracks[id] = { url: URL.createObjectURL(file), name: file.name };
  if (previous) URL.revokeObjectURL(previous.url);
}

watch(ticketBar, (ticket, _, onCleanup) => {
  if (!ticket) return;
  const measure = () => { ticketHeight.value = ticket.$el.offsetHeight; };
  const observer = new ResizeObserver(measure);
  measure();
  observer.observe(ticket.$el);
  onCleanup(() => observer.disconnect());
}, { flush: 'post' });

async function closeGuide() {
  dockOpen.value = false;
  guideOpen.value = false;
  await nextTick();
  guideTrigger.value?.focus();
}

function openGuide() {
  settings.value = false;
  dockOpen.value = false;
  guideOpen.value = true;
}

async function openModule(title) {
  panel.value = title;
  await nextTick();
  moduleClose.value?.focus();
}

async function closeModule() {
  const title = panel.value;
  panel.value = '';
  await nextTick();
  [...(moduleButtons.value?.children || [])].find((button) => button.textContent.trim() === title)?.focus();
}

function toggleSettings() {
  settings.value = !settings.value;
  if (settings.value) guideOpen.value = false;
}
</script>

<template>
  <div class="hall" data-venue="grand" :data-state="ui.state" :style="{ '--hall-ticket-height': ticketHeight + 'px' }">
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
        <button class="stage-button replay-entrance" type="button" @click="replayEntrance">重播动画</button>

        <p v-if="ui.error" class="err t-body">
          {{ ui.error }}
          <button class="stage-button relink" type="button" @click="loadMap">重新加载</button>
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
            <LightButton variant="quiet" @click="backTo(backPath)">{{ backLabel }}</LightButton>
            <LightButton variant="solid" :disabled="!pickedId" @click="enter">确认席位</LightButton>
          </div>
        </div>
      </section>
      <p class="map-quote">{{ entranceQuote }}</p>
    </div>

    <!-- ── 载入 ───────────────────────────────── -->
    <div v-if="['LOADING', 'MAP_LOADING'].includes(ui.state)" class="overlay">
      <p class="t-d3 breathe">正在为您准备一席光影</p>
      <div v-if="ui.state === 'LOADING'" class="bar">
        <i class="progress-line" :style="{ transform: `scaleX(${ui.progress / 100})` }"></i>
      </div>
      <small class="t-sm">{{ ui.state === 'MAP_LOADING' ? '加载座位图' : ui.progress + '% · 加载剧场' }}</small>
      <LightButton v-if="ui.state === 'LOADING'" @click="backToMap">返回选座</LightButton>
      <LightButton v-else @click="backTo(backPath)">{{ backLabel }}</LightButton>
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

    <div v-if="ui.state === 'MODULE_READY' && !guideOpen" class="seat-look">
      <span>拖动环看</span>
      <LightButton variant="quiet" @click="theater?.lookAtStage()">看向舞台</LightButton>
    </div>
    <nav v-if="ui.state === 'MODULE_READY' && !guideOpen && !panel" ref="moduleButtons" class="hall-modules"
      aria-label="落座功能" :data-reduced="ui.reduced">
      <button class="stage-button" type="button" @click="go('/finding-li-ergou/live')">寻找李二狗 · 多人共赏</button>
      <button ref="guideTrigger" class="stage-button" type="button" @click="openGuide">故事梗概</button>
      <button class="stage-button" type="button" @click="panel = '多人实时 AI 导赏'">多人实时 AI 导赏</button>
      <button class="stage-button" type="button" @click="openModule('一起听')">一起听</button>
    </nav>
    <Transition name="guide">
      <ChapterGuide v-if="ui.state === 'MODULE_READY' && guideOpen" :reduced="ui.reduced" :tracks="audioTracks"
        @choose="chooseAudio" @close="closeGuide" />
    </Transition>

    <CoWatchEntry v-if="panel === '多人实时 AI 导赏'" venue="grand"
      @close="closeModule" @joined="enterWatchRoom" />

    <!-- ── 模块说明 ───────────────────────────── -->
    <div
      v-if="panel === '一起听'"
      class="modal"
      role="dialog"
      :aria-label="panel"
      @click.self="closeModule"
      @keydown.esc="closeModule"
    >
      <article class="stage-enter">
        <button ref="moduleClose" type="button" class="stage-button close" data-variant="quiet" @click="closeModule">关闭 ×</button>
        <h2 class="t-d2">{{ panel }}</h2>
        <GuideAudio v-if="panel === '一起听'" class="listen-player" chapter="listen" :tracks="audioTracks" @choose="chooseAudio" />
      </article>
    </div>

    <!-- ── 票根 ───────────────────────────────── -->
    <aside v-if="settings && ui.state === 'MODULE_READY'" class="hall-settings stage-enter">
      <label><input type="checkbox" v-model="ui.reduced"> 减少镜头动态</label>
      <label><input type="checkbox" v-model="ui.lowQuality" @change="theater.quality()"> 节能画质</label>
      <LightButton @click="settings = false; go('/shop')">探索艺术</LightButton>
    </aside>
    <TicketBar
      v-if="ui.state === 'MODULE_READY' && !guideOpen"
      ref="ticketBar"
      class="hall-ticket"
      :seat="picked"
      :total="ui.seats.length"
      hint="请选择一个席位"
    >
      <LightButton :aria-expanded="settings" @click="toggleSettings">探索与设置</LightButton><LightButton @click="settings = false; backToMap()">返回选座</LightButton>
    </TicketBar>
    <div v-if="ui.state === 'MODULE_READY' && guideOpen" class="guide-dock" :data-open="dockOpen" :data-reduced="ui.reduced">
      <button class="dock-handle stage-feedback" type="button" :aria-expanded="dockOpen" aria-controls="guide-seat-actions" @click="dockOpen = !dockOpen">
        <span class="dock-grip" aria-hidden="true"></span>
        <span class="dock-label">{{ dockOpen ? '收起席位操作' : '显示席位与返回操作' }}</span>
      </button>
      <div id="guide-seat-actions" class="dock-content">
        <p>席位 · {{ picked?.label }}</p>
        <LightButton variant="quiet" @click="backToMap">返回选座</LightButton>
      </div>
    </div>
    <Transition name="entrance">
      <GrandEntrance v-if="showEntrance" :back-label="replaying ? '返回选座' : backLabel" @complete="closeEntrance" @back="replaying ? closeEntrance() : backTo(backPath)" />
    </Transition>
  </div>
</template>

<style scoped>
.hall-settings { position: absolute; z-index: 6; right: var(--gutter); top: 120px; display: grid; gap: var(--s3); background: var(--ink-950); border: 1px solid var(--hair); padding: var(--s4); }
.hall {
  --hall-glass: linear-gradient(155deg, #d2dfd224, #101a19a3 52%, #0a1113bd);
  --hall-glass-border: #f9e5b44d;
  --hall-glass-filter: blur(13px) saturate(.88);
  --hall-glass-shadow: 0 18px 58px #02050780, inset 0 1px #fff1cc26;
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
.replay-entrance { align-self: center; padding: 4px 12px; font-size: var(--fs-sm); }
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
  border: 1px solid var(--hall-glass-border);
  border-radius: 18px;
  background: var(--hall-glass);
  backdrop-filter: var(--hall-glass-filter);
  box-shadow: var(--hall-glass-shadow);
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
  padding: 5px 12px;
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
.hall-modules { position: absolute; z-index: 4; inset: auto 0 calc(var(--hall-ticket-height) + clamp(18px, 8.5vh, 72px)); margin-inline: auto; width: min(660px, calc(100% - 2 * var(--gutter))); display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(6px, 2vw, 16px); }
.hall-modules:not([data-reduced='true']) { animation: reveal-map .45s both; }
.hall-modules button { min-height: 64px; padding: 8px 4px; font: 600 clamp(12px, 2.2vw, 19px) var(--font-display); }
.listen-player { width: 100%; }
.guide-dock { position: absolute; z-index: 7; inset: auto 0 0; height: 30px; pointer-events: none; }
.dock-handle { display: block; position: relative; width: 100%; height: 100%; pointer-events: auto; }
.dock-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.dock-grip { display: none; width: 38px; height: 3px; border-radius: 4px; background: #e1c28f9e; margin-inline: auto; }
.dock-content {
  position: absolute;
  inset: auto 0 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: min(540px, calc(100% - 24px));
  margin-inline: auto;
  padding: 3px 10px 3px 15px;
  border: 1px solid var(--hall-glass-border);
  border-radius: 12px;
  background: linear-gradient(#101a1980, #101a1980), var(--hall-glass);
  backdrop-filter: var(--hall-glass-filter);
  box-shadow: var(--hall-glass-shadow);
  opacity: 0;
  visibility: hidden;
  transform: translateY(9px);
  font-size: 13px;
}
.dock-content :deep(button) { white-space: nowrap; padding-block: 8px; }
.guide-dock:not([data-reduced='true']) .dock-content { transition: opacity .2s, transform .2s, visibility .2s; }
.guide-dock[data-open='true'] .dock-content,
.guide-dock:has(:focus-visible) .dock-content { opacity: 1; visibility: visible; transform: none; pointer-events: auto; }
@media (hover: hover) {
  .guide-dock:hover .dock-content { opacity: 1; visibility: visible; transform: none; pointer-events: auto; }
}
@media (hover: none) {
  .dock-grip { display: block; }
}
.guide-enter-active:not([data-reduced='true']) { transition: opacity .35s ease, transform .35s ease; }
.guide-enter-from:not([data-reduced='true']) { opacity: 0; transform: translateY(10px); }
@media (orientation: landscape) and (max-height: 540px) {
  .seat-look { top: 42px; }
  .seat-look :deep(button) { min-height: 30px; padding-block: 4px; }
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
  .hall-ticket :deep(.acts) { flex: 0 0 auto; gap: 6px; }
  .hall-ticket :deep(.acts button) { padding: 8px; white-space: nowrap; }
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
