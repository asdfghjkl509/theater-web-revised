<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';

const props = defineProps({ chapter: { type: String, required: true }, tracks: { type: Object, required: true }, title: String });
const emit = defineEmits(['choose']);
const audio = ref();
const playing = ref(false);
const elapsed = ref(0);
const duration = ref(0);
const error = ref('');
const track = computed(() => props.tracks[props.chapter]);
const trackLabel = computed(() => props.title
  ? props.title + (track.value ? '' : ' · 待导入')
  : track.value?.name || '请选择本地音频');

function choose(event) {
  const file = event.target.files[0];
  if (!file) return;
  audio.value?.pause();
  playing.value = false;
  duration.value = 0;
  elapsed.value = 0;
  error.value = '';
  emit('choose', props.chapter, file);
  event.target.value = '';
}

async function toggle() {
  const player = audio.value;
  if (!player.paused) {
    player.pause();
    return;
  }
  try {
    await player.play();
  } catch (failure) {
    if (failure.name !== 'AbortError') error.value = '音频无法播放，请选择其他文件。';
  }
}

function updateTime(event) {
  const player = event.target;
  duration.value = Number.isFinite(player.duration) ? player.duration : 0;
  elapsed.value = player.currentTime;
}

function formatTime(seconds) {
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}

onBeforeUnmount(() => audio.value?.pause());
</script>

<template>
  <section class="guide-audio" aria-label="音乐播放器">
    <audio v-if="track" :key="track.url" ref="audio" :src="track.url" preload="metadata"
      @loadedmetadata="updateTime" @durationchange="updateTime" @timeupdate="updateTime"
      @play="playing = true" @pause="playing = false" @ended="playing = false"
      @error="error = '音频无法读取，请选择其他文件。'"></audio>
    <button class="play" type="button" :disabled="!track || !!error" :aria-label="playing ? '暂停音乐' : '播放音乐'" @click="toggle">
      <span aria-hidden="true">{{ playing ? 'Ⅱ' : '▶' }}</span>
    </button>
    <div class="track">
      <p role="status" :title="track?.name || trackLabel">{{ error || trackLabel }}</p>
      <div class="seek">
        <span>{{ formatTime(elapsed) }}</span>
        <input type="range" min="0" :max="duration" step="0.1" :value="elapsed" :disabled="!duration || !!error"
          aria-label="音乐播放进度" @input="audio.currentTime = Number($event.target.value)">
        <span>{{ formatTime(duration) }}</span>
      </div>
    </div>
    <label class="file-button">
      {{ track ? '更换音频' : '选择音频' }}
      <input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac" aria-label="选择本地音频" @change="choose">
    </label>
  </section>
</template>

<style scoped>
.guide-audio { display: flex; gap: 12px; align-items: center; min-width: 0; }
.play { width: 40px; height: 40px; flex: none; border: 1px solid #e4b97588; border-radius: 50%; color: #ffe0a2; background: #ad784332; }
.play:disabled { opacity: .48; cursor: default; }
.track { min-width: 0; flex: 1; }
.track p { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
.seek { display: flex; align-items: center; gap: 7px; font-variant-numeric: tabular-nums; font-size: 11px; color: var(--t2); }
.seek input { flex: 1; min-width: 0; accent-color: var(--brass-400); }
.file-button { position: relative; flex: none; padding: 7px 9px; border: 1px solid var(--hair-strong); border-radius: 5px; font-size: 12px; cursor: pointer; }
.file-button:focus-within, .file-button:hover { border-color: var(--brass-400); }
.file-button input { position: absolute; inset: 0; opacity: 0; width: 100%; cursor: pointer; }
@media (max-width: 500px) { .guide-audio { gap: 7px; } .play { width: 34px; height: 34px; } }
</style>
