<script setup>
/* 小剧场 · 厅内选座与入座。
 * 交互取舍：三维里点一张椅子就直接推镜落座（一个动作完成「选座+入座」），
 * 两步式的「选座 → 确认入席」留给 #/shop 的平面座位图。 */
import { reactive, ref, computed, nextTick, onMounted, onBeforeUnmount, shallowRef, watch } from 'vue';
import { createShopHall } from '../shop3d';
import { loadSeats, seatLabel, ZONES } from '../seatData';
import { backTo, replace, enterWatchRoom } from '../router';
import SeatPlan from '../components/SeatPlan.vue';
import TicketBar from '../components/TicketBar.vue';
import LightButton from '../components/LightButton.vue';
import ChapterGuide from '../components/ChapterGuide.vue';
import { rememberWatchSeat } from '../watchSeats';
import CoWatchEntry from '../components/CoWatchEntry.vue';
import GuideAudio from '../components/GuideAudio.vue';
import * as artShopGuide from '../artShopGuide';

const props = defineProps({ initialSeat: { type: String, default: '' }, animateSeat: Boolean });

const host = ref();
const hall = shallowRef(null);
const planData = ref(null);
const planOpen = ref(false);
const settings = ref(false);
const guideOpen = ref(false);
const guideTrigger = ref();
const moduleButtons = ref();
const moduleClose = ref();
const panel = ref('');
const ticketBar = ref();
const ticketHeight = ref(0);
const audioTracks = reactive({});
const entryPath = history.state?.previousPath;
const fromPlan = !!props.initialSeat && ['/shop', '/shop/admission'].includes(entryPath);
let active = true;

const ui = reactive({
  state: 'LOADING', // LOADING | CHOOSING | TRAVELLING | SEATED
  progress: 0,
  error: '',
  hover: '',
  selected: '',
  travel: 0,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  lowQuality: false,
  seats: [],
});

const seatById = computed(() => {
  const m = new Map();
  for (const s of planData.value?.seats || []) m.set(s.id, s);
  return m;
});
const current = computed(() => seatById.value.get(ui.selected) || null);
const hovered = computed(() => seatById.value.get(ui.hover) || null);

function syncUrl(id) {
  // 用 replaceState 更新地址而不触发路由，席位视角因此可以直接分享
  const next = id ? `#/shop/seat/${encodeURIComponent(id)}` : '#/shop/hall';
  replace(next.slice(1));
}

function pickSeat(s) {
  if (ui.state === 'TRAVELLING') return;
  hall.value?.choose(s.id);
  planOpen.value = false;
}

function leaveSeat() {
  hall.value?.standUp();
  syncUrl('');
}

function openGuide() {
  planOpen.value = false;
  settings.value = false;
  guideOpen.value = true;
}

async function closeGuide() {
  guideOpen.value = false;
  await nextTick();
  guideTrigger.value?.focus();
}

async function openModule(title) {
  settings.value = false;
  panel.value = title;
  await nextTick();
  moduleClose.value?.focus();
}

async function closeModule() {
  const title = panel.value;
  panel.value = '';
  await nextTick();
  [...(moduleButtons.value?.children ?? [])].find(button => button.textContent.trim() === title)?.focus();
}

function chooseAudio(id, file) {
  const previous = audioTracks[id];
  audioTracks[id] = { url: URL.createObjectURL(file), name: file.name };
  if (previous) URL.revokeObjectURL(previous.url);
}

function backFromHall() {
  settings.value = false;
  if (fromPlan) backTo(entryPath);
  else if (ui.selected || ['TRAVELLING', 'SEATED_SWEEP', 'SEATED'].includes(ui.state)) leaveSeat();
  else backTo('/shop');
}

async function boot() {
  ui.error = '';
  ui.state = 'LOADING';
  try {
    planData.value = await loadSeats();
    if (!active) return;
    const instance = await createShopHall(host.value, ui, { playIntro: !props.initialSeat });
    if (!active) { instance.dispose(); return; }
    hall.value = instance;
    if (!hall.value) return;
    if (props.initialSeat && seatById.value.has(props.initialSeat)) {
      hall.value.choose(props.initialSeat, { instant: !props.animateSeat });
    }
  } catch (e) {
    console.error(e);
    ui.error = '厅内场景加载失败。请检查网络后重试。';
    ui.state = 'ERROR';
  }
}

onMounted(boot);
watch(() => props.initialSeat, (id) => {
  if (!hall.value || id === ui.selected) return;
  if (seatById.value.has(id)) hall.value.choose(id, { instant: !props.animateSeat });
  else hall.value.standUp();
});
watch(() => ui.state, (state) => {
  if (state === 'SEATED') rememberWatchSeat('small', ui.selected);
  if (state === 'SEATED_SWEEP' || state === 'SEATED') syncUrl(ui.selected);
  if (state !== 'SEATED') {
    guideOpen.value = false;
    panel.value = '';
  }
});
watch(ticketBar, (ticket, _, onCleanup) => {
  if (!ticket) return;
  const measure = () => { ticketHeight.value = ticket.$el.offsetHeight; };
  const observer = new ResizeObserver(measure);
  measure();
  observer.observe(ticket.$el);
  onCleanup(() => observer.disconnect());
}, { flush: 'post' });
onBeforeUnmount(() => {
  active = false;
  hall.value?.dispose();
  Object.values(audioTracks).forEach(({ url }) => URL.revokeObjectURL(url));
});
</script>

<template>
  <div class="hall-page" :style="{ '--hall-ticket-height': ticketHeight + 'px' }">
    <div ref="host" class="canvas-host" :data-state="ui.state"></div>
    <div class="edge-vignette" aria-hidden="true"></div>

    <!-- 载入 -->
    <transition name="fade">
      <div v-if="ui.state === 'LOADING'" class="overlay center">
        <p class="t-d3 breathe">正在点亮厅内</p>
        <div class="bar">
          <i class="progress-line" :style="{ transform: `scaleX(${ui.progress / 100})` }"></i>
        </div>
        <small class="t-sm">{{ ui.progress }}% · 实景场景</small>
      </div>
    </transition>

    <!-- 出错 -->
    <div v-if="ui.state === 'ERROR'" class="overlay center">
      <h2 class="t-d2">厅内暂未就绪</h2>
      <p class="t-body">{{ ui.error }}</p>
      <div class="row">
        <LightButton variant="solid" @click="boot">重新加载</LightButton>
        <LightButton @click="backFromHall">返回上一步</LightButton>
      </div>
    </div>

    <LightButton v-if="ui.state === 'INTRO'" class="intro-skip" @click="hall?.skipIntro()">跳过开场</LightButton>
    <LightButton v-if="['LOADING', 'INTRO', 'TRAVELLING', 'SEATED_SWEEP'].includes(ui.state)" class="step-back" variant="quiet" @click="backFromHall">返回上一步</LightButton>

    <!-- 悬停提示 -->
    <transition name="fade">
      <div v-if="ui.state === 'CHOOSING' && hovered" class="hover-tag">
        <span class="t-label">{{ ZONES[hovered.zone]?.note }}</span>
        <strong>{{ seatLabel(hovered) }}</strong>
        <em class="t-sm">点击入座</em>
      </div>
    </transition>

    <!-- 选座提示 -->
    <div v-if="ui.state === 'CHOOSING'" class="guide">
      <p class="t-label">拖动环视 · 滚轮远近 · 点击座位入座</p>
    </div>

    <!-- 入座中 -->
    <transition name="fade">
      <div v-if="ui.state === 'TRAVELLING'" class="travel">
        <span class="t-label">正在入席</span>
        <strong class="t-d3">{{ seatLabel(current) }}</strong>
      </div>
    </transition>

    <LightButton v-if="ui.state === 'SEATED_SWEEP'" class="intro-skip" @click="hall?.finishSeatedSweep()">跳过环视</LightButton>

    <nav v-if="ui.state === 'SEATED' && !guideOpen && !panel && !planOpen" ref="moduleButtons"
      class="hall-modules" aria-label="落座功能">
      <button ref="guideTrigger" type="button" @click="openGuide">故事梗概</button>
      <button type="button" @click="panel = '多人实时 AI 导赏'">多人实时 AI 导赏</button>
      <button type="button" @click="openModule('一起听')">一起听</button>
    </nav>

    <CoWatchEntry v-if="panel === '多人实时 AI 导赏'" venue="small"
      @close="closeModule" @joined="enterWatchRoom" />

    <div v-if="panel === '一起听'" class="module-overlay" role="dialog" aria-modal="true" :aria-label="panel"
      @click.self="closeModule" @keydown.esc.stop="closeModule">
      <article class="module-panel">
        <button ref="moduleClose" class="module-close" type="button" @click="closeModule">关闭 ×</button>
        <h2 class="t-d2">{{ panel }}</h2>
        <GuideAudio v-if="panel === '一起听'" chapter="listen" :tracks="audioTracks" @choose="chooseAudio" />
      </article>
    </div>

    <!-- 平面图抽屉：三维里不好精确点选时用它定位 -->
    <aside v-if="!guideOpen && !panel && (ui.state === 'CHOOSING' || ui.state === 'SEATED')" class="plan-drawer" :data-open="planOpen">
      <button class="plan-toggle" :aria-expanded="planOpen" @click="planOpen = !planOpen">
        <span>{{ planOpen ? '收起平面图' : '平面图选座' }}</span>
      </button>
      <div v-if="planData" class="plan-body" :inert="!planOpen">
        <SeatPlan
          :data="planData"
          :selected="ui.selected"
          @select="pickSeat"
          @hover="(id) => (ui.hover = id)"
        />
        <div class="legend">
          <span v-for="(z, k) in ZONES" :key="k" :class="'lg lg-' + k">
            <i></i>{{ z.name }} · {{ z.note }}
          </span>
        </div>
      </div>
    </aside>

    <aside v-if="settings" class="hall-settings">
      <label><input type="checkbox" v-model="ui.reduced"> 减少镜头动态</label>
      <label><input type="checkbox" v-model="ui.lowQuality" @change="hall?.setQuality(ui.lowQuality)"> 节能画质</label>
    </aside>
    <TicketBar
      v-if="!guideOpen && !panel && (ui.state === 'CHOOSING' || ui.state === 'SEATED')"
      ref="ticketBar"
      :seat="current"
      :total="ui.seats.length"
      hint="点击任意座位即可入座"
    >
      <template v-if="ui.state === 'SEATED'">
        <LightButton @click="hall?.lookAtStage()">看向舞台</LightButton>
        <LightButton @click="backFromHall">返回选座</LightButton>
      </template>
      <LightButton v-else variant="quiet" @click="backFromHall">返回上一步</LightButton>
      <LightButton variant="quiet" :aria-expanded="settings" @click="settings = !settings">设置</LightButton>
    </TicketBar>
    <Transition :css="!ui.reduced" name="fade">
      <ChapterGuide v-if="ui.state === 'SEATED' && guideOpen" :art-shop="artShopGuide" :reduced="ui.reduced"
        :tracks="audioTracks" @choose="chooseAudio" @close="closeGuide" />
    </Transition>
  </div>
</template>

<style scoped>
.hall-page {
  --hall-glass: linear-gradient(150deg, #c7af862b, #211b17b8 54%, #120f0fe0);
  --hall-glass-border: #f9e5b45c;
  --hall-glass-filter: blur(13px) saturate(.9);
  --hall-glass-shadow: 0 18px 58px #100b0780, inset 0 1px #fff1cc26;
  position: fixed;
  inset: 0;
  background: var(--ink-950);
  overflow: hidden;
}

.intro-skip { position: absolute; right: var(--gutter); bottom: var(--s6); }
.step-back { position: absolute; left: var(--gutter); bottom: var(--s6); z-index: 2; }

.canvas-host {
  position: absolute;
  inset: 0;
}

.canvas-host :deep(canvas) {
  display: block;
  touch-action: none;
  cursor: grab;
}

.edge-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 50% 46%, transparent 48%, rgb(5 6 10 / 0.68) 100%),
    linear-gradient(rgb(5 6 10 / 0.5), transparent 16%, transparent 70%, rgb(5 6 10 / 0.6));
}

.overlay {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: var(--s4);
  text-align: center;
  padding: var(--gutter);
  background: var(--ink-950);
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

.hover-tag {
  position: absolute;
  left: 50%;
  top: 92px;
  transform: translateX(-50%);
  display: grid;
  justify-items: center;
  gap: 4px;
  padding: 12px 22px;
  pointer-events: none;
  background: color-mix(in srgb, var(--ink-900) 82%, transparent);
  backdrop-filter: blur(10px);
  border: 1px solid var(--hair);
  border-radius: 2px;
}

.hover-tag strong {
  font-family: var(--font-display);
  font-size: 19px;
  letter-spacing: 0.12em;
  color: var(--t1);
}

.hover-tag em {
  font-style: normal;
  color: var(--brass-400);
}

.guide {
  position: absolute;
  left: 50%;
  bottom: 108px;
  transform: translateX(-50%);
  pointer-events: none;
  text-align: center;
}

.travel,
.seated {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  display: grid;
  justify-items: center;
  gap: var(--s2);
  text-align: center;
  pointer-events: none;
}

.travel {
  top: 44%;
}

.seated {
  bottom: 104px;
  gap: var(--s4);
}

.seated .row {
  pointer-events: all;
}

.seated-info { display: grid; gap: var(--s2); padding: var(--s3); background: color-mix(in srgb, var(--ink-950) 80%, transparent); }
.hall-settings { position: absolute; z-index: 6; right: var(--gutter); top: 70px; display: grid; gap: var(--s3); background: var(--ink-950); border: 1px solid var(--hair); padding: var(--s4); }
.seated-info em {
  font-style: normal;
  color: var(--t3);
}

.hall-modules { position: absolute; z-index: 4; inset: auto 0 calc(var(--hall-ticket-height) + clamp(18px, 8.5vh, 72px)); margin-inline: auto; width: min(660px, calc(100% - 2 * var(--gutter))); display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(6px, 2vw, 16px); }
.hall-modules button { min-height: 64px; padding: 8px 4px; border: 1px solid #e8c88b73; border-radius: 11px; background: linear-gradient(150deg, #4e363ac7, #141215d9); backdrop-filter: blur(14px); box-shadow: 0 8px 28px #0008, inset 0 1px #ffe7b331; color: #ffe6bc; font: 600 clamp(12px, 2.2vw, 19px) var(--font-display); }
.hall-modules button:is(:hover, :focus-visible) { border-color: var(--brass-400); background: #573e37e8; }
.module-overlay { position: absolute; inset: 0; z-index: var(--z-modal); display: grid; place-items: center; background: var(--veil); backdrop-filter: blur(10px); padding: var(--gutter); }
.module-panel { position: relative; display: grid; gap: var(--s5); width: min(600px, 100%); padding: 48px clamp(16px, 4vw, 30px) 24px; border: 1px solid var(--hall-glass-border); border-radius: 18px; background: var(--hall-glass); box-shadow: var(--hall-glass-shadow); }
.module-close { position: absolute; top: 12px; right: 14px; padding: 6px 10px; font-size: var(--fs-sm); color: var(--t2); }

/* ── 平面图抽屉 ───────────────────────────── */
.plan-drawer {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  z-index: 5;
}

.plan-toggle {
  writing-mode: vertical-rl;
  padding: 18px 10px;
  font-size: var(--fs-sm);
  letter-spacing: 0.2em;
  color: var(--t2);
  background: color-mix(in srgb, var(--ink-900) 86%, transparent);
  backdrop-filter: blur(10px);
  border: 1px solid var(--hair);
  border-right: 0;
  border-radius: 3px 0 0 3px;
  transition: color var(--d2) var(--e-soft);
}

.plan-toggle:hover {
  color: var(--brass-300);
}

.plan-body {
  width: 0;
  overflow: hidden;
  background: color-mix(in srgb, var(--ink-900) 92%, transparent);
  backdrop-filter: blur(16px);
  border-left: 1px solid var(--hair);
  transition: width var(--d3) var(--e-io);
}

.plan-drawer[data-open='true'] .plan-body {
  width: min(460px, 46vw);
  padding: var(--s5);
}

.legend {
  display: grid;
  gap: 6px;
  margin-top: var(--s4);
}

.lg {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--t2);
}

.lg i {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex: none;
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

/* ── 过渡 ─────────────────────────────────── */
.fade-enter-active,
.fade-leave-active {
  transition: opacity var(--d3) var(--e-soft);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.rise-enter-active {
  transition:
    opacity var(--d3) var(--e-out),
    transform var(--d3) var(--e-out);
}

.rise-enter-from {
  opacity: 0;
  transform: translate(-50%, 14px);
}

.rise-leave-active {
  transition: opacity var(--d2) var(--e-soft);
}

.rise-leave-to {
  opacity: 0;
}

@media (max-width: 760px) {
  .plan-drawer[data-open='true'] .plan-body {
    width: min(360px, 78vw);
    padding: var(--s4);
  }
  .guide {
    bottom: 128px;
    font-size: 10px;
  }
  .seated {
    bottom: 154px;
  }
  .hover-tag {
    top: 76px;
    padding: 9px 16px;
  }
}
</style>

