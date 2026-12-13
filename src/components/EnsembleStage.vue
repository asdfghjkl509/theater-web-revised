<script setup>
import { onMounted, onBeforeUnmount, ref, reactive, watch, computed } from 'vue';
import { createTheater } from '../theater';
import { buildSet } from '../ergouSet';
import Hls from 'hls.js/light';
import { positionAt, photos } from '../ergouScore';

const props = defineProps(['state','now','seat','manifest','volume','commentsOn','set']);
const emit = defineEmits(['loaded','retry','time']);
const host = ref();
const ui = reactive({ progress:0, reduced:matchMedia('(prefers-reduced-motion: reduce)').matches });
const error = ref('');
const loaded = ref(false);
const blocked = ref(false);
const controller = new AbortController();
const video = ref();
const stageError = ref(false);
const stageActive = computed(() => props.state.phase==='finale' || (props.state.phase==='show' && props.state.mode==='stage'));
const watching = computed(() => props.state.phase==='show' && props.state.mode==='video');
const source = '/assets/ergou/film.m3u8';
const audio = new AudioContext();
const applause = audio.createGain();
applause.gain.value = 0;
applause.connect(audio.destination);
let theater, hls, attempting = false, loadingStage = false;

// One looping crowd bed. Only its gain changes as people clap.
function prepareApplause() {
  const buffer = audio.createBuffer(1, audio.sampleRate*4, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i=0;i<130;i++) {
    const offset = Math.floor(Math.random()*data.length);
    for (let j=0;j<audio.sampleRate*.085;j++) {
      data[(offset+j)%data.length] += (Math.random()-.5)*Math.exp(-j/(audio.sampleRate*.014));
    }
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(applause);
  source.start();
}
async function unlock() {
  audio.resume();
  blocked.value = false;
  if (!video.value || !loaded.value || props.state.phase==='finale') return;
  try {
    video.value.volume = 0;
    await video.value.play();
    if (!watching.value || !props.state.playing) video.value.pause();
    video.value.volume = props.volume;
  } catch (e) { blocked.value = e.name==='NotAllowedError'; }
}
defineExpose({unlock});
function ready() {
  if (loaded.value) return;
  loaded.value = true;
  emit('loaded');
  sync();
}
function load() {
  prepareApplause();
  if (Hls.isSupported()) {
    hls = new Hls({maxBufferLength:30,backBufferLength:15});
    hls.on(Hls.Events.ERROR,(_,data) => {
      if (data.fatal) error.value = '视频加载失败，请检查网络和浏览器解码支持';
    });
    hls.loadSource(source);
    hls.attachMedia(video.value);
  } else if (video.value.canPlayType('application/vnd.apple.mpegurl')) video.value.src = source;
  else error.value = '当前浏览器不支持此视频格式';
  loadStage();
}
async function loadStage() {
  ui.hidden = !stageActive.value;
  if (ui.hidden || loadingStage) return;
  if (theater) return theater.chooseWatchSeat(props.seat);
  loadingStage = true;
  stageError.value = false;
  try {
    theater = await createTheater(host.value,ui,{
      watchRoom:true,manifest:props.manifest,signal:controller.signal,
      stageBuilder:(...args)=>buildSet(...args,()=>props,ui.reduced),
    });
    theater.chooseWatchSeat(props.seat);
  } catch {
    if (!controller.signal.aborted) stageError.value = true;
  } finally { loadingStage = false; }
}
watch(stageActive,loadStage,{flush:'post'});
function sync() {
  const {state, now} = props;
  const count = state.members.filter(m => now-m.clap < 2200).length;
  applause.gain.setTargetAtTime(props.volume*Math.min(.55,Math.sqrt(count)*.18),audio.currentTime,.12);
  const media = video.value;
  if (!media || !loaded.value) return;
  media.volume = props.volume;
  if (!media.seeking) emit('time',media.currentTime);
  if (state.phase==='countdown' && media.currentTime>.1 && !media.seeking) media.currentTime=0;
  if (!watching.value) {
    if (!media.paused) media.pause();
    return;
  }
  const target = positionAt(state,now);
  const drift = target-media.currentTime;
  if (!media.seeking && (media.ended || Math.abs(drift) > (state.playing ? .8 : .01))) media.currentTime = target;
  media.playbackRate = Math.abs(drift) > .2 ? 1+.035*Math.sign(drift) : 1;
  if (!state.playing) media.pause();
  else if (media.paused && !blocked.value && !attempting && !media.ended) {
    attempting = true;
    media.play().catch(e=>{ if (e.name!=='AbortError') blocked.value=true; }).finally(()=>attempting=false);
  }
}
const comments = computed(()=>props.state.chat.filter(m=>m.kind!=='card' && m.phase==='show' && props.now-m.at<6500).slice(-3));
watch([()=>props.now,()=>props.state.playing,watching],sync);
onMounted(load);
onBeforeUnmount(()=>{
  controller.abort();
  theater?.dispose();
  video.value?.pause();
  hls?.destroy();
  audio.close();
});
</script>
<template>
  <div class="viewport">
    <div ref="host" class="renderer" :style="{visibility:stageActive?'visible':'hidden'}"></div>
    <video ref="video" v-show="watching" playsinline preload="auto" disablepictureinpicture @loadeddata="ready" @error="error='视频无法解码，请重试'"></video>
    <div v-if="!stageActive && !watching" class="gallery">
      <img :key="state.photo" class="photo" :src="'/assets/ergou/still-'+photos[state.photo]+'.webp'" alt="寻找李二狗演出剧照">
    </div>
    <div v-if="!stageActive && (!loaded || error) && state.mode==='video'" class="loading">{{error || '正在载入演出视频'}}<button v-if="error" @click="emit('retry')">重试</button></div>
    <div v-if="stageActive && (stageError || ui.progress<100)" class="loading">{{stageError?'舞台加载失败':'布置舞台 · '+ui.progress+'%'}}<button v-if="stageError" @click="loadStage">重试</button></div>
    <strong v-if="state.phase==='countdown'" class="count">{{ Math.max(1,Math.ceil((state.startAt-now)/1000)) }}</strong>
    <div v-if="commentsOn && watching" class="barrage"><span v-for="m in comments" :key="m.id">{{m.text}}</span></div>
    <div class="views" v-if="stageActive && state.phase==='show' && ui.progress===100"><button @click="theater.chooseWatchSeat(seat)">回到座位视角</button></div>
    <button class="sound" v-if="blocked && watching" @click="unlock">开启声音</button>
    <slot />
  </div>
</template>
<style scoped>
video,.gallery{width:100%;height:100%;background:#100806}
video{display:block;object-fit:contain}
.gallery{display:flex;justify-content:center;align-items:center;overflow:hidden}
.photo{animation:appear .38s ease-out;width:auto;height:auto;max-width:100%;max-height:114%;clip-path:inset(0 0 13%);transform:translateY(6.5%)}
.barrage{pointer-events:none}
.viewport{position:relative;overflow:hidden;background:#3c241c;color:#fff4d8;aspect-ratio:16/9}
.renderer,.loading,.count{position:absolute;inset:0;display:grid;place-content:center}
.renderer{display:block;touch-action:none}
.loading,.count{background:#40231890;text-align:center}
.count{font-size:5em}
.views,.sound{position:absolute;right:10px;top:10px;bottom:auto;display:flex;gap:6px;font-size:13px}
.sound{top:12%;bottom:auto}
.views button,.sound{border:1px solid #ddaa64a6;background:#28160cbd;padding:5px 11px;color:#ffe1a3;border-radius:18px;transition:transform .32s cubic-bezier(.2,1.8,.4,1),background .3s}
@media(prefers-reduced-motion:no-preference){
  .views,.sound,.loading{animation:appear .38s ease-out}
  @keyframes appear{from{opacity:0;translate:0 -6px}}
}
.views button:hover,.sound:hover{background:#803219;transform:scale(1.05)}
.barrage{position:absolute;inset:4% 0 auto;pointer-events:none;white-space:nowrap;font-size:clamp(12px,1vw,17px);text-shadow:1px 1px 4px #000}
.barrage span{display:block;width:max-content;animation:pass 6.5s linear forwards;position:relative}
@keyframes pass{from{left:100%}to{left:0;transform:translateX(-100%)}}

</style>
